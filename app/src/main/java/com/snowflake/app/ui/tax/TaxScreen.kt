package com.snowflake.app.ui.tax

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.snowflake.app.domain.TaxCalculator
import com.snowflake.app.domain.TaxPeriod
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.rubles
import java.util.Locale

private val ru = Locale("ru", "RU")

private fun money(kopecks: Long): String = String.format(ru, "%,.2f ₽", kopecks / 100.0)

@Composable
fun TaxScreen(viewModel: TaxViewModel = viewModel(factory = TaxViewModel.Factory)) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var editing by rememberSaveable { mutableStateOf(false) }
    val data = state ?: return
    val current = data.history.firstOrNull { it.date == data.date }?.kopecks ?: 0

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            SnowCard {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { viewModel.select(data.date.minusDays(1)) }) {
                        Text("‹", style = MaterialTheme.typography.titleLarge)
                    }
                    Text(dateText(data.date), Modifier.weight(1f), textAlign = TextAlign.Center)
                    TextButton(onClick = { viewModel.select(data.date.plusDays(1)) }) {
                        Text("›", style = MaterialTheme.typography.titleLarge)
                    }
                }
                Button(onClick = { editing = true }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (current > 0) "Изменить налог за день" else "Записать налог за день")
                }
            }
        }
        item {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Налог за день", color = MaterialTheme.colorScheme.secondary)
                Text(money(current), style = MaterialTheme.typography.displayLarge)
                data.report.day.percent?.let {
                    Text(String.format(ru, "%.1f%% от заработка", it), color = MaterialTheme.colorScheme.primary)
                }
            }
        }
        item {
            SnowCard {
                Text("Списано налога", style = MaterialTheme.typography.titleLarge)
                PeriodRow("День", data.report.day)
                PeriodRow("Неделя", data.report.week)
                PeriodRow("Месяц", data.report.month)
                PeriodRow("Год", data.report.year)
                Text(
                    "Процент считается от заработка, записанного во вкладке «Заказы».",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
        }
        items(data.history, key = { it.date.toEpochDay() }) { tax ->
            SnowCard(Modifier.clickable { viewModel.select(tax.date) }) {
                Row(Modifier.fillMaxWidth()) {
                    Text(dateText(tax.date), Modifier.weight(1f))
                    Text(money(tax.kopecks))
                }
            }
        }
    }

    if (editing) {
        TaxDialog(
            initial = current,
            onSave = {
                viewModel.set(data.date, it)
                editing = false
            },
            onDismiss = { editing = false },
        )
    }
}

@Composable
private fun PeriodRow(label: String, period: TaxPeriod) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f))
        Text(money(period.taxKopecks) + " · ")
        Text(
            period.percent?.let { String.format(ru, "%.1f%%", it) } ?: "—",
            style = MaterialTheme.typography.titleMedium,
        )
    }
    Text(
        "Заработок: ${rubles(period.earnings)}",
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.secondary,
    )
}

@Composable
private fun TaxDialog(initial: Long, onSave: (Long) -> Unit, onDismiss: () -> Unit) {
    var text by rememberSaveable {
        mutableStateOf(if (initial > 0) String.format(ru, "%d,%02d", initial / 100, initial % 100) else "")
    }
    val value = TaxCalculator.parseKopecks(text)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Налог за день") },
        text = {
            OutlinedTextField(
                value = text,
                onValueChange = { new -> text = new.filter { it.isDigit() || it == ',' || it == '.' }.take(12) },
                label = { Text("Сумма, ₽") },
                supportingText = { Text("0 — удалить запись") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth(),
            )
        },
        confirmButton = {
            TextButton(enabled = value != null, onClick = { value?.let(onSave) }) { Text("Сохранить") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Отмена") } },
    )
}
