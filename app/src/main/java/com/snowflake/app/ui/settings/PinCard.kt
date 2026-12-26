package com.snowflake.app.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.PinLock
import com.snowflake.app.ui.components.SnowCard

@Composable
fun PinCard(lock: PinLock?, onSet: (String, String, String) -> Unit, onRemove: () -> Unit) {
    var setting by remember { mutableStateOf(false) }
    var removing by remember { mutableStateOf(false) }

    SnowCard {
        Text("Пароль на вход", style = MaterialTheme.typography.titleLarge)
        Text(if (lock == null) "Выключен" else "Включён, 4 цифры")
        OutlinedButton(onClick = { if (lock == null) setting = true else removing = true }) {
            Text(if (lock == null) "Включить" else "Выключить или сменить")
        }
    }

    if (setting) {
        var pin by remember { mutableStateOf("") }
        var repeat by remember { mutableStateOf("") }
        var question by remember { mutableStateOf("") }
        var answer by remember { mutableStateOf("") }
        val valid = pin.length == PinLock.LENGTH && pin == repeat && question.isNotBlank() && answer.isNotBlank()
        AlertDialog(
            onDismissRequest = { setting = false },
            title = { Text("Новый пароль") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PinField("Пароль, 4 цифры", pin) { pin = it }
                    PinField("Повтори пароль", repeat) { repeat = it }
                    OutlinedTextField(
                        value = question,
                        onValueChange = { question = it.take(100) },
                        label = { Text("Секретный вопрос") },
                    )
                    OutlinedTextField(
                        value = answer,
                        onValueChange = { answer = it.take(100) },
                        label = { Text("Ответ на него") },
                        singleLine = true,
                    )
                }
            },
            confirmButton = {
                TextButton(enabled = valid, onClick = {
                    onSet(pin, question, answer)
                    setting = false
                }) { Text("Сохранить") }
            },
            dismissButton = { TextButton(onClick = { setting = false }) { Text("Отмена") } },
        )
    }

    if (removing && lock != null) {
        var pin by remember { mutableStateOf("") }
        var wrong by remember { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { removing = false },
            title = { Text("Выключить пароль") },
            text = {
                Column {
                    PinField("Текущий пароль", pin) {
                        pin = it
                        wrong = false
                    }
                    if (wrong) Text("Неверный пароль")
                }
            },
            confirmButton = {
                TextButton(enabled = pin.length == PinLock.LENGTH, onClick = {
                    if (lock.matchesPin(pin)) {
                        onRemove()
                        removing = false
                    } else {
                        wrong = true
                        pin = ""
                    }
                }) { Text("Выключить") }
            },
            dismissButton = { TextButton(onClick = { removing = false }) { Text("Отмена") } },
        )
    }
}

@Composable
private fun PinField(label: String, value: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = { text -> onChange(text.filter { it in '0'..'9' }.take(PinLock.LENGTH)) },
        label = { Text(label) },
        singleLine = true,
        visualTransformation = PasswordVisualTransformation(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        modifier = Modifier.fillMaxWidth(),
    )
}
