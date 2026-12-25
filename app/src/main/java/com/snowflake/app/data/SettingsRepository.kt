package com.snowflake.app.data

import android.content.Context
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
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
