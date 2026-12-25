package com.snowflake.app

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.io.File

/** Сохраняет текст последнего сбоя на телефоне и показывает его при следующем запуске. Никуда не отправляет. */
object CrashReport {
    private fun file(context: Context) = File(context.filesDir, "last_crash.txt")

    fun install(context: Context) {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            runCatching {
                val version = context.packageManager.getPackageInfo(context.packageName, 0).versionName
                val header = "Snowflake $version, Android ${Build.VERSION.RELEASE}, ${Build.MODEL}"
                file(context).writeText(header + "\n\n" + error.stackTraceToString().take(6000))
            }
            previous?.uncaughtException(thread, error)
        }
    }

    /** true, если показан отчёт и обычный интерфейс запускать не нужно. */
    fun show(activity: Activity): Boolean {
        val report = file(activity).takeIf { it.exists() }?.readText() ?: return false
        val layout = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            fitsSystemWindows = true
            setPadding(32, 96, 32, 32)
        }
        fun button(title: String, action: () -> Unit) = layout.addView(
            Button(activity).apply {
                text = title
                setOnClickListener { action() }
            },
        )
        layout.addView(
            TextView(activity).apply { text = "Прошлый запуск завершился ошибкой. Данные на месте." },
        )
        button("Скопировать ошибку") {
            activity.getSystemService(ClipboardManager::class.java)
                .setPrimaryClip(ClipData.newPlainText("Snowflake", report))
        }
        button("Открыть приложение") {
            file(activity).delete()
            activity.recreate()
        }
        layout.addView(ScrollView(activity).apply { addView(TextView(activity).apply { text = report }) })
        activity.setContentView(layout)
        return true
    }
}
