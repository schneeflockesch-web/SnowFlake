package com.snowflake.app.ui.savings

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.SavingsGoal
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.rubles
import java.time.LocalDate

private const val DAY_MILLIS = 86_400_000L
private const val NO_DATE = -1L

@Composable
fun GoalCard(goal: SavingsGoal?, saved: Long, onSave: (SavingsGoal?) -> Unit) {
    var editing by rememberSaveable { mutableStateOf(false) }

    SnowCard {
        Text("Копилка цели", style = MaterialTheme.typography.titleLarge)
        if (goal == null) {
            Text("Задай, на что копишь, и банка начнёт наполняться снегом.")
        } else {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Jar(goal.fraction(saved))
                Spacer(Modifier.width(16.dp))
                Column {
                    Text(goal.name, style = MaterialTheme.typography.titleMedium)
                    Text("${rubles(saved)} из ${rubles(goal.target)}")
                    Text("${(goal.fraction(saved) * 100).toInt()}%", style = MaterialTheme.typography.titleLarge)
                    Text(
                        if (goal.remaining(saved) == 0L) "Цель достигнута ❄️" else "Осталось ${rubles(goal.remaining(saved))}",
                    )
                    goal.deadline?.let { Text("Срок: ${dateText(it)}", style = MaterialTheme.typography.bodySmall) }
                    goal.perDay(saved, LocalDate.now())?.let { Text("По ${rubles(it)} в день") }
                }
            }
        }
        TextButton(onClick = { editing = true }) { Text(if (goal == null) "Задать цель" else "Изменить цель") }
    }

    if (editing) GoalDialog(goal, onSave = { onSave(it); editing = false }, onDismiss = { editing = false })
}

@Composable
private fun Jar(fraction: Float) {
    val level by animateFloatAsState(fraction, tween(900), label = "jar")
    val color = MaterialTheme.colorScheme.onSurface
    Canvas(Modifier.size(90.dp, 130.dp)) {
        val top = size.height * 0.14f
        val body = RoundRect(0f, top, size.width, size.height, CornerRadius(20.dp.toPx()))
        val glass = Path().apply { addRoundRect(body) }
        clipPath(glass) {
            if (level > 0f) {
                val y = size.height - (size.height - top) * level
                val wave = 5.dp.toPx()
                val snow = Path().apply {
                    moveTo(0f, y)
                    quadraticTo(size.width * 0.25f, y - wave, size.width * 0.5f, y)
                    quadraticTo(size.width * 0.75f, y + wave, size.width, y)
                    lineTo(size.width, size.height)
                    lineTo(0f, size.height)
                    close()
                }
                drawPath(snow, color.copy(alpha = 0.85f))
            }
        }
        drawPath(glass, color, style = Stroke(2.dp.toPx()))
        drawRoundRect(
            color,
            topLeft = Offset(size.width * 0.18f, 0f),
            size = Size(size.width * 0.64f, top * 0.7f),
            cornerRadius = CornerRadius(4.dp.toPx()),
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GoalDialog(goal: SavingsGoal?, onSave: (SavingsGoal?) -> Unit, onDismiss: () -> Unit) {
    var name by rememberSaveable { mutableStateOf(goal?.name.orEmpty()) }
    var target by rememberSaveable { mutableStateOf(goal?.target?.toString().orEmpty()) }
    var deadline by rememberSaveable { mutableLongStateOf(goal?.deadline?.toEpochDay() ?: NO_DATE) }
    var pickDate by rememberSaveable { mutableStateOf(false) }
    val value = target.toLongOrNull() ?: 0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Цель накоплений") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it.take(40) },
                    label = { Text("На что копим") },
                    singleLine = true,
                )
                OutlinedTextField(
                    value = target,
                    onValueChange = { text -> target = text.filter { it in '0'..'9' }.take(9) },
                    label = { Text("Сумма, ₽") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                )
                OutlinedButton(onClick = { pickDate = true }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (deadline == NO_DATE) "Срок (не обязательно)" else dateText(LocalDate.ofEpochDay(deadline)))
                }
                if (deadline != NO_DATE) TextButton(onClick = { deadline = NO_DATE }) { Text("Убрать срок") }
                if (goal != null) TextButton(onClick = { onSave(null) }) { Text("Удалить цель") }
            }
        },
        confirmButton = {
            TextButton(enabled = name.isNotBlank() && value > 0, onClick = {
                val end = if (deadline == NO_DATE) null else LocalDate.ofEpochDay(deadline)
                onSave(SavingsGoal(name.trim(), value, end))
            }) { Text("Сохранить") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )

    if (pickDate) {
        val state = rememberDatePickerState()
        DatePickerDialog(
            onDismissRequest = { pickDate = false },
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { deadline = maxOf(it / DAY_MILLIS, LocalDate.now().toEpochDay()) }
                    pickDate = false
                }) { Text("Выбрать") }
            },
        ) { DatePicker(state = state) }
    }
}
