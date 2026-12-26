package com.snowflake.app.data

import android.content.Context
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.snowflake.app.domain.PinLock
import com.snowflake.app.domain.SavingsGoal
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.settings by preferencesDataStore("settings")

data class Settings(
    val reminders: Boolean = false,
    val hour: Int = 19,
    val minute: Int = 0,
    val snow: Boolean = true,
    val motivation: Boolean = true,
    val darkTheme: Boolean = true,
)

class SettingsRepository(private val context: Context) {
    private val savePercentKey = intPreferencesKey("save_percent")
    private val remindersKey = booleanPreferencesKey("reminders")
    private val hourKey = intPreferencesKey("reminder_hour")
    private val minuteKey = intPreferencesKey("reminder_minute")
    private val snowKey = booleanPreferencesKey("snow")
    private val motivationKey = booleanPreferencesKey("motivation")
    private val darkKey = booleanPreferencesKey("dark_theme")

    private val goalName = stringPreferencesKey("goal_name")
    private val goalTarget = longPreferencesKey("goal_target")
    private val goalDeadline = longPreferencesKey("goal_deadline")
    private val pinSalt = stringPreferencesKey("pin_salt")
    private val pinHash = stringPreferencesKey("pin_hash")
    private val pinQuestion = stringPreferencesKey("pin_question")
    private val pinAnswer = stringPreferencesKey("pin_answer")

    val goal: Flow<SavingsGoal?> = context.settings.data.map {
        val target = it[goalTarget] ?: return@map null
        SavingsGoal(it[goalName].orEmpty(), target, it[goalDeadline]?.let(LocalDate::ofEpochDay))
    }

    val pin: Flow<PinLock?> = context.settings.data.map {
        PinLock(
            salt = it[pinSalt] ?: return@map null,
            pinHash = it[pinHash] ?: return@map null,
            question = it[pinQuestion].orEmpty(),
            answerHash = it[pinAnswer].orEmpty(),
        )
    }

    suspend fun setGoal(goal: SavingsGoal?) = change {
        if (goal == null) {
            it.remove(goalName)
            it.remove(goalTarget)
            it.remove(goalDeadline)
        } else {
            it[goalName] = goal.name
            it[goalTarget] = goal.target
            val deadline = goal.deadline
            if (deadline == null) it.remove(goalDeadline) else it[goalDeadline] = deadline.toEpochDay()
        }
    }

    suspend fun setPin(lock: PinLock?) = change {
        if (lock == null) {
            it.remove(pinSalt)
            it.remove(pinHash)
            it.remove(pinQuestion)
            it.remove(pinAnswer)
        } else {
            it[pinSalt] = lock.salt
            it[pinHash] = lock.pinHash
            it[pinQuestion] = lock.question
            it[pinAnswer] = lock.answerHash
        }
    }

    val savePercent: Flow<Int> = context.settings.data.map { it[savePercentKey] ?: 10 }

    val values: Flow<Settings> = context.settings.data.map {
        Settings(
            reminders = it[remindersKey] ?: false,
            hour = it[hourKey] ?: 19,
            minute = it[minuteKey] ?: 0,
            snow = it[snowKey] ?: true,
            motivation = it[motivationKey] ?: true,
            darkTheme = it[darkKey] ?: true,
        )
    }

    suspend fun setSavePercent(value: Int) = change { it[savePercentKey] = value }

    suspend fun save(settings: Settings) = change {
        it[remindersKey] = settings.reminders
        it[hourKey] = settings.hour
        it[minuteKey] = settings.minute
        it[snowKey] = settings.snow
        it[motivationKey] = settings.motivation
        it[darkKey] = settings.darkTheme
    }

    private suspend fun change(block: (MutablePreferences) -> Unit) {
        context.settings.edit { block(it) }
    }
}
