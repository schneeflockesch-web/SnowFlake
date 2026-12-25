package com.snowflake.app.ui.savings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import com.snowflake.app.ui.components.dateText
import java.time.LocalDate

private const val MAX_DIGITS = 9
private const val DAY_MILLIS = 86_400_000L

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun OperationDialog(
    operation: Operation,
    onSave: (Operation) -> Unit,
    onDelete: (Long) -> Unit,
    onDismiss: () -> Unit,
) {
    var amount by rememberSaveable(operation.id) {
        mutableStateOf(if (operation.amount > 0) operation.amount.toString() else "")
    }
    var category by rememberSaveable(operation.id) { mutableStateOf(operation.category) }
    var note by rememberSaveable(operation.id) { mutableStateOf(operation.note) }
    var day by rememberSaveable(operation.id) { mutableLongStateOf(operation.date.toEpochDay()) }
    var pickDate by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by rememberSaveable { mutableStateOf(false) }

    val value = amount.toLongOrNull() ?: 0
    val isNew = operation.id == 0L
    val title = when (operation.type) {
        OperationType.SAVING -> "Отложить"
        OperationType.INCOME -> "Доход"
        OperationType.EXPENSE -> "Расход"
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = amount,
                    onValueChange = { text -> amount = text.filter { it in '0'..'9' }.take(MAX_DIGITS) },
                    label = { Text("Сумма, ₽") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (operation.type == OperationType.SAVING) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(100L, 500L, 1000L).forEach { preset ->
                            AssistChip(
                                onClick = { amount = (value + preset).toString().take(MAX_DIGITS) },
                                label = { Text("+$preset") },
                            )
                        }
                    }
                } else {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Categories.forType(operation.type).forEach {
                            FilterChip(selected = it == category, onClick = { category = it }, label = { Text(it) })
                        }
                    }
                }
                OutlinedButton(onClick = { pickDate = true }, modifier = Modifier.fillMaxWidth()) {
                    Text(dateText(LocalDate.ofEpochDay(day)))
                }
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it.take(100) },
                    label = { Text(if (category == Categories.OTHER_WORK) "Описание работы" else "Комментарий") },
                    modifier = Modifier.fillMaxWidth(),
                )
                if (!isNew) {
                    TextButton(onClick = { if (confirmDelete) onDelete(operation.id) else confirmDelete = true }) {
                        Text(if (confirmDelete) "Нажми ещё раз, чтобы удалить" else "Удалить")
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = value > 0,
                onClick = {
                    onSave(
                        operation.copy(
                            amount = value,
                            category = category,
                            date = LocalDate.ofEpochDay(day),
                            note = note.trim(),
                        ),
                    )
                },
            ) { Text("Сохранить") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )

    if (pickDate) {
        val pickerState = rememberDatePickerState(initialSelectedDateMillis = day * DAY_MILLIS)
        DatePickerDialog(
            onDismissRequest = { pickDate = false },
            confirmButton = {
                TextButton(onClick = {
                    pickerState.selectedDateMillis?.let {
                        // Будущие даты не принимаются: они не попали бы в баланс.
                        day = minOf(it / DAY_MILLIS, LocalDate.now().toEpochDay())
                    }
                    pickDate = false
                }) { Text("Выбрать") }
            },
        ) {
            DatePicker(state = pickerState)
        }
    }
}
