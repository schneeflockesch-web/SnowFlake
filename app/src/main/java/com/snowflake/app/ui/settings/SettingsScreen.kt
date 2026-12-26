package com.snowflake.app.ui.settings

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimeInput
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.snowflake.app.data.Settings
import com.snowflake.app.ui.components.SnowCard
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    settings: Settings,
    onChange: (Settings) -> Unit,
    onReset: () -> Unit,
    lockCard: @Composable () -> Unit,
) {
    val context = LocalContext.current
    var pickTime by rememberSaveable { mutableStateOf(false) }
    var confirmReset by rememberSaveable { mutableStateOf(false) }
    var denied by rememberSaveable { mutableStateOf(false) }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        denied = !granted
        if (granted) onChange(settings.copy(reminders = true))
    }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        SnowCard {
            Toggle("Напоминать каждый день", settings.reminders) { on ->
                val needsPermission = on && Build.VERSION.SDK_INT >= 33 &&
                    ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
                    PackageManager.PERMISSION_GRANTED
                if (needsPermission) {
                    permission.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    onChange(settings.copy(reminders = on))
                }
            }
            if (denied) {
                Text("Разреши уведомления для Snowflake в настройках телефона.", style = MaterialTheme.typography.bodySmall)
            }
            OutlinedButton(onClick = { pickTime = true }, enabled = settings.reminders) {
                Text("Время: " + String.format(Locale.ROOT, "%02d:%02d", settings.hour, settings.minute))
            }
        }
        SnowCard {
            Toggle("Падающий снег", settings.snow) { onChange(settings.copy(snow = it)) }
            Toggle("Мотивирующие фразы", settings.motivation) { onChange(settings.copy(motivation = it)) }
            Text("Стиль", Modifier.padding(top = 8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = settings.darkTheme,
                    onClick = { onChange(settings.copy(darkTheme = true)) },
                    label = { Text("Зимняя ночь") },
                )
                FilterChip(
                    selected = !settings.darkTheme,
                    onClick = { onChange(settings.copy(darkTheme = false)) },
                    label = { Text("Сумерки") },
                )
            }
        }
        lockCard()
        OutlinedButton(onClick = { confirmReset = true }, modifier = Modifier.fillMaxWidth()) { Text("Сбросить данные") }
    }

    if (pickTime) {
        val time = rememberTimePickerState(settings.hour, settings.minute, is24Hour = true)
        AlertDialog(
            onDismissRequest = { pickTime = false },
            title = { Text("Время напоминания") },
            text = { TimeInput(state = time) },
            confirmButton = {
                TextButton(onClick = {
                    onChange(settings.copy(hour = time.hour, minute = time.minute))
                    pickTime = false
                }) { Text("Сохранить") }
            },
            dismissButton = { TextButton(onClick = { pickTime = false }) { Text("Отмена") } },
        )
    }
    if (confirmReset) {
        AlertDialog(
            onDismissRequest = { confirmReset = false },
            title = { Text("Удалить все данные?") },
            text = { Text("Операции, заказы, налоги, цели, копилка, достижения и список «Фрод» будут удалены без возможности восстановления.") },
            confirmButton = {
                TextButton(onClick = {
                    onReset()
                    confirmReset = false
                }) { Text("Удалить") }
            },
            dismissButton = { TextButton(onClick = { confirmReset = false }) { Text("Отмена") } },
        )
    }
}

@Composable
private fun Toggle(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
