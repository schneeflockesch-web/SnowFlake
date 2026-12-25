package com.snowflake.app.ui.work

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.Goals
import com.snowflake.app.domain.WorkCalculator
import com.snowflake.app.domain.model.Categories
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.monthTitle
import com.snowflake.app.ui.components.rubles

@Composable
fun WorkDialogHost(dialog: WorkDialog, savePercent: Int, viewModel: WorkViewModel) {
    when (dialog) {
        is WorkDialog.DayGoals -> GoalsDialog(
            "Цели: ${dateText(dialog.date)}", dialog.current, viewModel::dismiss,
        ) { viewModel.setDayGoals(dialog.date, it) }

        is WorkDialog.MonthGoals -> GoalsDialog(
            "Цели: ${monthTitle(dialog.month)}", dialog.current, viewModel::dismiss,
        ) { viewModel.setMonthGoals(dialog.month, it) }

        is WorkDialog.Orders -> NumbersDialog(
            "Заказы за день", listOf("Количество"), listOf(dialog.current.toLong()), viewModel::dismiss,
        ) { viewModel.setOrders(dialog.date, it[0].toInt()) }

        is WorkDialog.Earnings -> EarningsDialog(viewModel::dismiss) { amount, category, description ->
            viewModel.addEarnings(dialog.date, amount, category, description)
        }

        is WorkDialog.SaveOffer -> SaveOfferDialog(dialog, savePercent, viewModel)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun EarningsDialog(onDismiss: () -> Unit, onSave: (Long, String, String) -> Unit) {
    var amount by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf(Categories.DELIVERY) }
    var description by rememberSaveable { mutableStateOf("") }
    val value = amount.toLongOrNull() ?: 0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Добавить заработок") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Categories.work.forEach {
                        FilterChip(selected = it == category, onClick = { category = it }, label = { Text(it) })
                    }
                }
                OutlinedTextField(
                    value = amount,
                    onValueChange = { text -> amount = text.filter { it in '0'..'9' }.take(9) },
                    label = { Text("Сумма, ₽") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (category == Categories.OTHER_WORK) {
                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it.take(200) },
                        label = { Text("Описание работы") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        },
        confirmButton = {
            TextButton(enabled = value > 0, onClick = { onSave(value, category, description) }) { Text("Сохранить") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )
}

@Composable
private fun GoalsDialog(title: String, current: Goals, onDismiss: () -> Unit, onSave: (Goals) -> Unit) {
    NumbersDialog(
        title,
        listOf("Заказы", "Заработок, ₽", "Отложить, ₽"),
        listOf(current.orders.toLong(), current.earnings, current.save),
        onDismiss,
    ) { onSave(Goals(it[0].toInt(), it[1], it[2])) }
}

@Composable
private fun NumbersDialog(
    title: String,
    labels: List<String>,
    initial: List<Long>,
    onDismiss: () -> Unit,
    onSave: (List<Long>) -> Unit,
) {
    var values by rememberSaveable(title) {
        mutableStateOf(initial.joinToString(";") { if (it > 0) it.toString() else "" })
    }
    val parts = values.split(";")
    val numbers = parts.map { it.toLongOrNull() ?: 0 }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                labels.forEachIndexed { index, label ->
                    OutlinedTextField(
                        value = parts[index],
                        onValueChange = { text ->
                            val clean = text.filter { it in '0'..'9' }.take(9)
                            values = parts.toMutableList().also { it[index] = clean }.joinToString(";")
                        },
                        label = { Text(label) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { onSave(numbers) }) {
                Text("Сохранить")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )
}

@Composable
private fun SaveOfferDialog(offer: WorkDialog.SaveOffer, savePercent: Int, viewModel: WorkViewModel) {
    var percent by rememberSaveable { mutableIntStateOf(savePercent) }
    val amount = WorkCalculator.share(offer.earned, percent)

    AlertDialog(
        onDismissRequest = viewModel::dismiss,
        title = { Text("Отложить $percent%?") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Заработок записан. В накопления уйдёт ${rubles(amount)}.")
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(5, 10, 20, 30).forEach {
                        FilterChip(selected = it == percent, onClick = { percent = it }, label = { Text("$it%") })
                    }
                }
            }
        },
        confirmButton = {
            TextButton(enabled = amount > 0, onClick = { viewModel.saveShare(offer, percent) }) { Text("Отложить") }
        },
        dismissButton = { TextButton(onClick = viewModel::dismiss) { Text("Не сейчас") } },
    )
}
