package com.snowflake.app.ui.work

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.snowflake.app.domain.WorkCalculator
import com.snowflake.app.domain.model.Categories
import com.snowflake.app.ui.components.AnimatedSnowflake
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.SnowProgress
import com.snowflake.app.ui.components.dateText
import com.snowflake.app.ui.components.monthTitle
import com.snowflake.app.ui.components.rubles

@Composable
fun WorkScreen(viewModel: WorkViewModel = viewModel(factory = WorkViewModel.Factory)) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val dialog by viewModel.dialog.collectAsStateWithLifecycle()
    val savePercent by viewModel.savePercent.collectAsStateWithLifecycle()

    val data = state
    if (data == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { AnimatedSnowflake(Modifier.size(64.dp)) }
    } else {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SnowCard {
                Text("Заказы", style = MaterialTheme.typography.titleLarge)
                Row(Modifier.fillMaxWidth().padding(top = 8.dp)) {
                    Counter("Сегодня", data.counts.today, Modifier.weight(1f))
                    Counter("Неделя", data.counts.week, Modifier.weight(1f))
                    Counter("Месяц", data.counts.month, Modifier.weight(1f))
                }
            }
            SnowCard {
                MonthCalendar(
                    data.month, data.selected, data.today, data.markedDays,
                    onSelect = viewModel::select, onShift = viewModel::shiftMonth,
                )
            }
            DayCard(data, viewModel)
            SnowCard {
                Text(monthTitle(data.month), style = MaterialTheme.typography.titleLarge)
                Goals(data.monthProgress)
                TextButton(onClick = { viewModel.open(WorkDialog.MonthGoals(data.month, data.monthProgress.goals)) }) {
                    Text("Изменить цели месяца")
                }
            }
        }
    }

    dialog?.let { WorkDialogHost(it, savePercent, viewModel) }
}

@Composable
private fun Counter(label: String, value: Int, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.secondary)
        Text(value.toString(), style = MaterialTheme.typography.titleLarge)
    }
}

@Composable
private fun DayCard(data: WorkUiState, viewModel: WorkViewModel) {
    val date = data.selected
    val canRecord = !date.isAfter(data.today)
    SnowCard {
        Text(dateText(date), style = MaterialTheme.typography.titleLarge)
        Goals(data.day)
        data.dayEarnings.forEach {
            Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(it.category)
                    if (it.category == Categories.OTHER_WORK && it.note.isNotEmpty()) {
                        Text(it.note, style = MaterialTheme.typography.bodySmall)
                    }
                }
                Text(rubles(it.amount))
            }
        }
        if (canRecord) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { viewModel.addOrders(date, -1) }, enabled = data.day.orders > 0) { Text("−1") }
                Button(onClick = { viewModel.addOrders(date, 1) }, modifier = Modifier.weight(1f)) { Text("+1 заказ") }
            }
            OutlinedButton(onClick = { viewModel.open(WorkDialog.Earnings(date)) }, modifier = Modifier.fillMaxWidth()) {
                Text("+ Заработок")
            }
            TextButton(onClick = { viewModel.open(WorkDialog.Orders(date, data.day.orders)) }) {
                Text("Ввести число заказов")
            }
        }
        TextButton(onClick = { viewModel.open(WorkDialog.DayGoals(date, data.day.goals)) }) {
            Text("Изменить цели дня")
        }
    }
}

@Composable
private fun Goals(progress: Progress) {
    val goals = progress.goals
    GoalRow("Заказы", progress.orders.toLong(), goals.orders.toLong()) { it.toString() }
    GoalRow("Заработок", progress.earnings, goals.earnings, ::rubles)
    GoalRow("Отложено", progress.saved, goals.save, ::rubles)
}

@Composable
private fun GoalRow(label: String, done: Long, goal: Long, format: (Long) -> String) {
    val percent = WorkCalculator.percent(done, goal)
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        SnowProgress(percent / 100f)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(label)
            if (goal > 0) {
                Text("${format(done)} из ${format(goal)} · $percent%", style = MaterialTheme.typography.bodySmall)
                LinearProgressIndicator(
                    progress = { (percent / 100f).coerceAtMost(1f) },
                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                    trackColor = MaterialTheme.colorScheme.outline,
                    drawStopIndicator = {},
                )
            } else {
                Text("${format(done)} · цель не задана", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}
