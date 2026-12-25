package com.snowflake.app.ui.fraud

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimeInput
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.snowflake.app.domain.model.FraudOrder
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.dateTimeText
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.temporal.ChronoUnit

private const val DAY_MILLIS = 86_400_000L

@Composable
fun FraudScreen(viewModel: FraudViewModel = viewModel(factory = FraudViewModel.Factory)) {
    val orders by viewModel.orders.collectAsStateWithLifecycle()
    val editing by viewModel.editing.collectAsStateWithLifecycle()
    var query by rememberSaveable { mutableStateOf("") }
    val visible = orders.filter { it.matches(query) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Button(onClick = { viewModel.edit(FraudOrder()) }, modifier = Modifier.fillMaxWidth()) {
                Text("+ Добавить заказ")
            }
        }
        item {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                label = { Text("Поиск по номеру или адресу") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (visible.isEmpty()) {
            item {
                Text(
                    if (orders.isEmpty()) "Критических заказов пока нет ❄️" else "Ничего не найдено",
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
        }
        items(visible, key = { it.id }) { order ->
            SnowCard(Modifier.clickable { viewModel.edit(order) }) {
                Text("№ ${order.number.ifEmpty { "без номера" }}", style = MaterialTheme.typography.titleMedium)
                order.createdAt?.let {
                    Text(dateTimeText(it), style = MaterialTheme.typography.bodySmall)
                }
                if (order.address.isNotEmpty()) Text(order.address)
                val place = listOf("подъезд" to order.entrance, "кв." to order.apartment)
                    .filter { it.second.isNotEmpty() }
                    .joinToString(", ") { "${it.first} ${it.second}" }
                if (place.isNotEmpty()) Text(place)
                if (order.description.isNotEmpty()) {
                    Text(
                        order.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.secondary,
                    )
                }
            }
        }
    }

    editing?.let { FraudDialog(it, viewModel::save, viewModel::delete, viewModel::dismiss) }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FraudDialog(
    order: FraudOrder,
    onSave: (FraudOrder) -> Unit,
    onDelete: (Long) -> Unit,
    onDismiss: () -> Unit,
) {
    var number by rememberSaveable(order.id) { mutableStateOf(order.number) }
    var address by rememberSaveable(order.id) { mutableStateOf(order.address) }
    var entrance by rememberSaveable(order.id) { mutableStateOf(order.entrance) }
    var apartment by rememberSaveable(order.id) { mutableStateOf(order.apartment) }
    var description by rememberSaveable(order.id) { mutableStateOf(order.description) }
    // Для новой записи подставляется текущее время, его можно изменить или убрать.
    var created by rememberSaveable(order.id) {
        val initial = if (order.id == 0L) LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES) else order.createdAt
        mutableStateOf(initial?.toString().orEmpty())
    }
    var pickDate by rememberSaveable { mutableStateOf(false) }
    var pickTime by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by rememberSaveable { mutableStateOf(false) }
    val createdAt = created.takeIf { it.isNotEmpty() }?.let(LocalDateTime::parse)
    val result = order.copy(
        number = number,
        address = address.trim(),
        entrance = entrance.trim(),
        apartment = apartment.trim(),
        description = description.trim(),
        createdAt = createdAt,
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (order.id == 0L) "Новый заказ" else "Изменить заказ") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = number,
                    onValueChange = { text ->
                        number = text.filter { it in '0'..'9' }.take(FraudOrder.MAX_NUMBER_LENGTH)
                    },
                    label = { Text("Номер заказа") },
                    supportingText = { Text("До ${FraudOrder.MAX_NUMBER_LENGTH} цифр") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth(),
                )
                Text("Дата и время заявки", style = MaterialTheme.typography.labelMedium)
                OutlinedButton(onClick = { pickDate = true }, modifier = Modifier.fillMaxWidth()) {
                    Text(createdAt?.let(::dateTimeText) ?: "Указать")
                }
                if (createdAt != null) {
                    Row {
                        TextButton(onClick = { pickTime = true }) { Text("Изменить время") }
                        TextButton(onClick = { created = "" }) { Text("Убрать") }
                    }
                }
                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it.take(200) },
                    label = { Text("Адрес клиента") },
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = entrance,
                        onValueChange = { entrance = it.take(10) },
                        label = { Text("Подъезд") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = apartment,
                        onValueChange = { apartment = it.take(10) },
                        label = { Text("Квартира") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it.take(1000) },
                    label = { Text("Описание") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                )
                if (order.id != 0L) {
                    TextButton(onClick = { if (confirmDelete) onDelete(order.id) else confirmDelete = true }) {
                        Text(if (confirmDelete) "Нажми ещё раз, чтобы удалить" else "Удалить")
                    }
                }
            }
        },
        confirmButton = {
            TextButton(enabled = result.isValid, onClick = { onSave(result) }) { Text("Сохранить") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )
    if (pickDate) {
        val current = createdAt ?: LocalDateTime.now().truncatedTo(ChronoUnit.MINUTES)
        val dateState = rememberDatePickerState(
            initialSelectedDateMillis = current.toLocalDate().toEpochDay() * DAY_MILLIS,
        )
        DatePickerDialog(
            onDismissRequest = { pickDate = false },
            confirmButton = {
                TextButton(onClick = {
                    dateState.selectedDateMillis?.let {
                        created = LocalDate.ofEpochDay(it / DAY_MILLIS).atTime(current.toLocalTime()).toString()
                        pickTime = true // после даты сразу спрашиваем время
                    }
                    pickDate = false
                }) { Text("Далее") }
            },
        ) {
            DatePicker(state = dateState)
        }
    }
    if (pickTime && createdAt != null) {
        val timeState = rememberTimePickerState(createdAt.hour, createdAt.minute, is24Hour = true)
        AlertDialog(
            onDismissRequest = { pickTime = false },
            title = { Text("Время заявки") },
            text = { TimeInput(state = timeState) },
            confirmButton = {
                TextButton(onClick = {
                    created = createdAt.toLocalDate().atTime(timeState.hour, timeState.minute).toString()
                    pickTime = false
                }) { Text("Сохранить") }
            },
            dismissButton = { TextButton(onClick = { pickTime = false }) { Text("Отмена") } },
        )
    }
}
