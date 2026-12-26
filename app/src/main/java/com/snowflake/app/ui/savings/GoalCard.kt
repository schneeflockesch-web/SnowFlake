package com.snowflake.app.ui.savings

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.SavingsGoal
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.rubles
import java.time.LocalDate

private const val DAY_MILLIS = 86_400_000L
private const val NO_DATE = -1L

@Composable
fun GoalCard(goal: SavingsGoal?, saved: Long, onSave: (SavingsGoal?) -> Unit) {
    var editing by rememberSaveable { mutableStateOf(false) }
    val muted = MaterialTheme.colorScheme.secondary

    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(240.dp), contentAlignment = Alignment.Center) {
            Ring(goal?.fraction(saved) ?: 0f)
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                Text(goal?.name ?: "Накоплено", color = muted, textAlign = TextAlign.Center, maxLines = 2)
                Text(
                    rubles(saved),
                    style = MaterialTheme.typography.displayLarge.copy(fontSize = 36.sp),
                    maxLines = 1,
                )
                if (goal != null) {
                    Text(
                        "из ${rubles(goal.target)} · ${(goal.fraction(saved) * 100).toInt()}%",
                        style = MaterialTheme.typography.bodySmall,
                        color = muted,
                    )
                }
            }
        }
        if (goal != null) {
            Text(if (goal.remaining(saved) == 0L) "Цель достигнута ❄️" else "Осталось ${rubles(goal.remaining(saved))}")
            goal.deadline?.let { Text("Срок: ${dateText(it)}", style = MaterialTheme.typography.bodySmall, color = muted) }
            goal.perDay(saved, LocalDate.now())?.let {
                Text("По ${rubles(it)} в день", style = MaterialTheme.typography.bodySmall, color = muted)
            }
        }
        TextButton(onClick = { editing = true }) { Text(if (goal == null) "Задать цель" else "Изменить цель") }
    }

    if (editing) GoalDialog(goal, onSave = { onSave(it); editing = false }, onDismiss = { editing = false })
}

/** Тонкое кольцо прогресса с мягким свечением. */
@Composable
private fun Ring(fraction: Float) {
    val level by animateFloatAsState(fraction, tween(900), label = "ring")
    val track = MaterialTheme.colorScheme.outlineVariant
    val accent = MaterialTheme.colorScheme.primary
    Canvas(Modifier.fillMaxSize()) {
        val inset = 10.dp.toPx()
        val origin = Offset(inset, inset)
        val arc = Size(size.width - inset * 2, size.height - inset * 2)
        fun sweep(color: Color, width: Float) = drawArc(
            color, -90f, 360f * level, false, origin, arc, style = Stroke(width, cap = StrokeCap.Round),
        )
        drawArc(track, 0f, 360f, false, origin, arc, style = Stroke(3.dp.toPx()))
        if (level > 0f) {
            sweep(accent.copy(alpha = 0.18f), 14.dp.toPx())
            sweep(accent, 5.dp.toPx())
        }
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
