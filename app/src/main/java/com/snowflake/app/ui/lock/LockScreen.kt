package com.snowflake.app.ui.lock

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.PinLock
import com.snowflake.app.ui.components.Snowflake
import com.snowflake.app.ui.components.WinterBackground
import kotlinx.coroutines.delay

private const val MAX_TRIES = 5
private const val PAUSE_SECONDS = 30

@Composable
fun LockScreen(lock: PinLock, night: Boolean, onUnlock: () -> Unit, onForgot: () -> Unit) {
    var entered by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("Введи пароль") }
    var tries by rememberSaveable { mutableIntStateOf(0) }
    var pause by rememberSaveable { mutableIntStateOf(0) }
    var recover by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(pause) {
        if (pause > 0) {
            delay(1_000)
            pause--
        }
    }

    fun press(digit: String) {
        if (pause > 0 || entered.length >= PinLock.LENGTH) return
        entered += digit
        if (entered.length < PinLock.LENGTH) return
        if (lock.matchesPin(entered)) {
            onUnlock()
        } else {
            entered = ""
            message = "Неверный пароль"
            if (++tries >= MAX_TRIES) {
                tries = 0
                pause = PAUSE_SECONDS
            }
        }
    }

    Surface(Modifier.fillMaxSize()) {
        WinterBackground(night)
        Column(
            Modifier.systemBarsPadding().verticalScroll(rememberScrollState()).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Snowflake(Modifier.size(72.dp))
            Text(if (pause > 0) "Подожди $pause с" else message)
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                repeat(PinLock.LENGTH) { i ->
                    val color = MaterialTheme.colorScheme.onSurface
                    val dot = Modifier.size(16.dp).border(1.dp, color, CircleShape)
                    Box(if (i < entered.length) dot.background(color, CircleShape) else dot)
                }
            }
            listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf("", "0", "⌫"))
                .forEach { row ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        row.forEach { key ->
                            TextButton(
                                onClick = { if (key == "⌫") entered = entered.dropLast(1) else press(key) },
                                enabled = key.isNotEmpty(),
                                modifier = Modifier.size(72.dp),
                            ) { Text(key, style = MaterialTheme.typography.titleLarge) }
                        }
                    }
                }
            TextButton(onClick = { recover = true }, enabled = pause == 0) { Text("Забыл пароль") }
        }
    }

    if (recover) {
        var answer by remember { mutableStateOf("") }
        var wrong by remember { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { recover = false },
            title = { Text(lock.question) },
            text = {
                OutlinedTextField(
                    value = answer,
                    onValueChange = {
                        answer = it
                        wrong = false
                    },
                    label = { Text("Ответ") },
                    isError = wrong,
                    supportingText = { if (wrong) Text("Не подходит") },
                    singleLine = true,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    if (lock.matchesAnswer(answer)) {
                        onForgot()
                    } else {
                        wrong = true
                        if (++tries >= MAX_TRIES) {
                            tries = 0
                            pause = PAUSE_SECONDS
                            recover = false
                        }
                    }
                }) { Text("Сбросить пароль") }
            },
            dismissButton = { TextButton(onClick = { recover = false }) { Text("Отмена") } },
        )
    }
}
