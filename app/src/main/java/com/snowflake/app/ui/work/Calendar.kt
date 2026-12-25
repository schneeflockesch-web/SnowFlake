package com.snowflake.app.ui.work

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.WorkCalculator
import com.snowflake.app.ui.components.Snowflake
import com.snowflake.app.ui.components.monthTitle
import java.time.LocalDate
import java.time.YearMonth

@Composable
fun MonthCalendar(
    month: YearMonth,
    selected: LocalDate,
    today: LocalDate,
    markedDays: Set<LocalDate>,
    onSelect: (LocalDate) -> Unit,
    onShift: (Long) -> Unit,
) {
    Column {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = { onShift(-1) }) { Text("‹", style = MaterialTheme.typography.titleLarge) }
            Text(monthTitle(month), Modifier.weight(1f), textAlign = TextAlign.Center)
            TextButton(onClick = { onShift(1) }) { Text("›", style = MaterialTheme.typography.titleLarge) }
        }
        Row(Modifier.fillMaxWidth()) {
            listOf("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс").forEach {
                Text(
                    it,
                    Modifier.weight(1f),
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
        }
        WorkCalculator.calendarCells(month).chunked(7).forEach { week ->
            Row(Modifier.fillMaxWidth()) {
                week.forEach { date ->
                    Box(Modifier.weight(1f).aspectRatio(1f).padding(2.dp)) {
                        if (date != null) {
                            DayCell(date, date == selected, date == today, date in markedDays) { onSelect(date) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DayCell(date: LocalDate, selected: Boolean, today: Boolean, marked: Boolean, onClick: () -> Unit) {
    val shape = MaterialTheme.shapes.small
    Column(
        modifier = Modifier
            .aspectRatio(1f)
            .clip(shape)
            .background(if (today) MaterialTheme.colorScheme.outline else Color.Transparent)
            .border(1.dp, if (selected) MaterialTheme.colorScheme.onSurface else Color.Transparent, shape)
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(date.dayOfMonth.toString(), style = MaterialTheme.typography.bodySmall)
        if (marked) Snowflake(Modifier.size(12.dp)) else Spacer(Modifier.size(12.dp))
    }
}
