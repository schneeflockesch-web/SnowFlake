package com.snowflake.app.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.snowflake.app.MainActivity
import com.snowflake.app.R
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.Settings
import com.snowflake.app.domain.Achievements
import com.snowflake.app.domain.Motivation
import com.snowflake.app.domain.WorkCalculator
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.flow.first

private const val WORK_NAME = "daily_reminder"
private const val CHANNEL = "reminders"

object Reminders {
    /** replace = true после смены настроек, false при обычном запуске. */
    fun schedule(context: Context, settings: Settings, replace: Boolean) {
        val manager = WorkManager.getInstance(context)
        if (!settings.reminders) {
            manager.cancelUniqueWork(WORK_NAME)
            return
        }
        val delay = Motivation.delayUntil(LocalDateTime.now(), settings.hour, settings.minute)
        val request = PeriodicWorkRequestBuilder<ReminderWorker>(24, TimeUnit.HOURS)
            .setInitialDelay(delay.toMillis(), TimeUnit.MILLISECONDS)
            .build()
        val policy = if (replace) ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE else ExistingPeriodicWorkPolicy.KEEP
        manager.enqueueUniquePeriodicWork(WORK_NAME, policy, request)
    }
}

class ReminderWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val context = applicationContext
        val locator = (context as SnowflakeApplication).locator
        val settings = locator.settings.values.first()
        val allowed = Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        if (!settings.reminders || !allowed) return Result.success()

        val today = LocalDate.now()
        val days = locator.work.days.first()
        val operations = locator.operations.operations.first()
        val done = days.firstOrNull { it.date == today }?.orders ?: 0
        val goal = WorkCalculator.dayGoals(days, today).orders
        val saved = operations.filter { it.type == OperationType.SAVING && it.date == today }.sumOf { it.amount }
        val met = Achievements.summary(days, locator.work.monthGoals.first(), operations, today).todayMet

        var text = Motivation.reminderText(done, goal)
        if (settings.motivation) {
            text += "\n" + Motivation.phrase(Motivation.mood(done, saved, met), today)
        }

        context.getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, "Напоминания", NotificationManager.IMPORTANCE_DEFAULT),
        )
        val open = PendingIntent.getActivity(
            context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_snowflake)
            .setContentTitle("Snowflake ❄️")
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(context).notify(1, notification)
        return Result.success()
    }
}
