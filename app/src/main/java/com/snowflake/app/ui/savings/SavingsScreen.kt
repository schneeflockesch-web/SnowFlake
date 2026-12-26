package com.snowflake.app.ui.savings

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.snowflake.app.domain.SavingsStats
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import com.snowflake.app.ui.components.AnimatedSnowflake
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.rubles

private const val SHORT_LIST = 10

@Composable
fun SavingsScreen(viewModel: SavingsViewModel = viewModel(factory = SavingsViewModel.Factory)) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val editing by viewModel.editing.collectAsStateWithLifecycle()
    var showAll by rememberSaveable { mutableStateOf(false) }
    val goalViewModel: GoalViewModel = viewModel(factory = GoalViewModel.Factory)
    val goal by goalViewModel.goal.collectAsStateWithLifecycle()

    val data = state
    if (data == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { AnimatedSnowflake(Modifier.size(64.dp)) }
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item { GoalCard(goal, data.stats.balance, goalViewModel::set) }
            item { BalanceCard(data.stats, viewModel::add) }
            item { ForecastCard(data.stats) }
            item { StatsCard(data.stats) }
            item { Text("Операции", style = MaterialTheme.typography.titleLarge) }
            if (data.operations.isEmpty()) {
                item { Text("Пока пусто. Отложи первую сумму ❄️", color = MaterialTheme.colorScheme.secondary) }
            }
            val visible = if (showAll) data.operations else data.operations.take(SHORT_LIST)
            items(visible, key = { it.id }) { OperationRow(it, onClick = { viewModel.edit(it) }) }
            if (data.operations.size > SHORT_LIST) {
                item {
                    TextButton(onClick = { showAll = !showAll }) {
                        Text(if (showAll) "Свернуть" else "Показать все (${data.operations.size})")
                    }
                }
            }
        }
    }

    editing?.let {
        OperationDialog(it, onSave = viewModel::save, onDelete = viewModel::delete, onDismiss = viewModel::dismiss)
    }
}

@Composable
private fun BalanceCard(stats: SavingsStats, onAdd: (OperationType) -> Unit) {
    SnowCard {
        Button(onClick = { onAdd(OperationType.SAVING) }, modifier = Modifier.fillMaxWidth()) { Text("❄ Отложить") }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { onAdd(OperationType.INCOME) }, modifier = Modifier.weight(1f)) { Text("+ Доход") }
            OutlinedButton(onClick = { onAdd(OperationType.EXPENSE) }, modifier = Modifier.weight(1f)) { Text("− Расход") }
        }
        Row(Modifier.fillMaxWidth().padding(top = 12.dp)) {
            Metric("Сегодня", stats.savedToday, Modifier.weight(1f))
            Metric("Неделя", stats.savedWeek, Modifier.weight(1f))
            Metric("Месяц", stats.savedMonth, Modifier.weight(1f))
        }
    }
}

@Composable
private fun Metric(label: String, amount: Long, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.secondary)
        Text(rubles(amount), style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun ForecastCard(stats: SavingsStats) {
    val forecast = stats.forecast
    SnowCard {
        Text("Прогноз", style = MaterialTheme.typography.titleLarge)
        if (forecast.monthlyRate == 0L) {
            Text("Отложи что-нибудь, и здесь появится прогноз.", color = MaterialTheme.colorScheme.secondary)
        } else {
            Text("Темп: ${rubles(forecast.monthlyRate)} в месяц", color = MaterialTheme.colorScheme.secondary)
            ForecastChart(stats.balance, forecast.monthlyRate, Modifier.padding(vertical = 12.dp))
            forecast.points.forEach {
                Row(Modifier.fillMaxWidth()) {
                    Text("Через ${it.months} мес.", Modifier.weight(1f))
                    Text(rubles(it.amount))
                }
            }
            if (forecast.isRough) {
                Text(
                    "Истории меньше месяца, поэтому прогноз приблизительный.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
        }
    }
}

@Composable
private fun StatsCard(stats: SavingsStats) {
    SnowCard {
        Text("Статистика", style = MaterialTheme.typography.titleLarge)
        Row(Modifier.fillMaxWidth().padding(vertical = 12.dp)) {
            Metric("Всего отложено", stats.balance, Modifier.weight(1f))
            Metric("Всего заработано", stats.totalEarned, Modifier.weight(1f))
        }
        Text("Расходы за месяц")
        if (stats.expensesByCategory.isEmpty()) {
            Text("Расходов пока нет.", color = MaterialTheme.colorScheme.secondary)
        } else {
            CategoryDonut(stats.expensesByCategory)
        }
        Text("По месяцам", Modifier.padding(top = 16.dp, bottom = 8.dp))
        MonthBars(stats.months)
    }
}

@Composable
private fun OperationRow(operation: Operation, onClick: () -> Unit) {
    val sign = when (operation.type) {
        OperationType.INCOME -> "+"
        OperationType.EXPENSE -> "−"
        OperationType.SAVING -> "❄ "
    }
    SnowCard(Modifier.clickable(onClick = onClick)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(operation.category)
                Text(
                    listOf(dateText(operation.date), operation.note).filter { it.isNotEmpty() }.joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
            Text(
                sign + rubles(operation.amount),
                style = MaterialTheme.typography.titleMedium,
                color = when (operation.type) {
                    OperationType.INCOME -> MaterialTheme.colorScheme.tertiary
                    OperationType.EXPENSE -> MaterialTheme.colorScheme.error
                    OperationType.SAVING -> MaterialTheme.colorScheme.primary
                },
            )
        }
    }
}
