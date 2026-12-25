package com.snowflake.app.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.settings by preferencesDataStore("settings")

class SettingsRepository(private val context: Context) {
    private val savePercentKey = intPreferencesKey("save_percent")

    val savePercent: Flow<Int> = context.settings.data.map { it[savePercentKey] ?: 10 }

    suspend fun setSavePercent(value: Int) {
        context.settings.edit { it[savePercentKey] = value }
    }
}
