package com.snowflake.app.ui.savings

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.snowflake.app.domain.MonthTotal
import com.snowflake.app.ui.components.monthShort
import com.snowflake.app.ui.components.rubles

// Графики на Canvas: нужны три простые диаграммы, отдельная библиотека увеличила бы APK без пользы.

/** Линия прогноза: по горизонтали месяцы от 0 до 12. */
@Composable
fun ForecastChart(balance: Long, monthlyRate: Long, modifier: Modifier = Modifier) {
    val line = MaterialTheme.colorScheme.onSurface
    val grid = MaterialTheme.colorScheme.outline
    Canvas(modifier.fillMaxWidth().height(140.dp)) {
        val max = (balance + monthlyRate * 12).coerceAtLeast(1).toFloat()
        val pad = 6.dp.toPx()
        fun point(month: Int) = Offset(
            x = pad + (size.width - 2 * pad) * month / 12f,
            y = size.height - pad - (size.height - 2 * pad) * (balance + monthlyRate * month) / max,
        )
        repeat(3) { i ->
            val y = pad + (size.height - 2 * pad) * i / 2f
            drawLine(grid, Offset(0f, y), Offset(size.width, y), 1.dp.toPx())
        }
        val path = Path().apply {
            moveTo(point(0).x, point(0).y)
            lineTo(point(12).x, point(12).y)
        }
        drawPath(path, line, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
        listOf(0, 1, 3, 6, 12).forEach { drawCircle(line, 4.dp.toPx(), point(it)) }
    }
}

private val shades = listOf(1f, 0.75f, 0.55f, 0.4f, 0.28f, 0.18f)

@Composable
fun CategoryDonut(data: List<Pair<String, Long>>) {
    val base = MaterialTheme.colorScheme.onSurface
    // Больше шести долей в оттенках серого не различить, поэтому хвост объединяется.
    val slices = if (data.size <= shades.size) data
    else data.take(shades.size - 1) + ("Остальное" to data.drop(shades.size - 1).sumOf { it.second })
    val total = slices.sumOf { it.second }.coerceAtLeast(1)

    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Canvas(Modifier.size(150.dp)) {
            val stroke = 26.dp.toPx()
            var start = -90f
            slices.forEachIndexed { i, (_, amount) ->
                val sweep = 360f * amount / total
                drawArc(
                    color = base.copy(alpha = shades[i]),
                    startAngle = start,
                    sweepAngle = (sweep - 1.5f).coerceAtLeast(0.5f),
                    useCenter = false,
                    topLeft = Offset(stroke / 2, stroke / 2),
                    size = Size(size.width - stroke, size.height - stroke),
                    style = Stroke(stroke),
                )
                start += sweep
            }
        }
        slices.forEachIndexed { i, (category, amount) ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).background(base.copy(alpha = shades[i]), CircleShape))
                Spacer(Modifier.width(8.dp))
                Text(category, Modifier.weight(1f))
                Text("${rubles(amount)} · ${amount * 100 / total}%")
            }
        }
    }
}

@Composable
fun MonthBars(months: List<MonthTotal>) {
    val saved = MaterialTheme.colorScheme.onSurface
    val spent = MaterialTheme.colorScheme.secondary.copy(alpha = 0.55f)
    if (months.all { it.saved == 0L && it.spent == 0L }) {
        Text("Пока нет данных.", color = MaterialTheme.colorScheme.secondary)
        return
    }
    val max = months.maxOf { maxOf(it.saved, it.spent) }.coerceAtLeast(1)

    Column {
        Canvas(Modifier.fillMaxWidth().height(130.dp)) {
            val group = size.width / months.size
            val bar = group * 0.3f
            val radius = CornerRadius(4.dp.toPx())
            months.forEachIndexed { i, m ->
                listOf(m.saved to saved, m.spent to spent).forEachIndexed { j, (value, color) ->
                    val h = size.height * value / max
                    drawRoundRect(color, Offset(group * i + group * 0.18f + bar * 1.1f * j, size.height - h), Size(bar, h), radius)
                }
            }
        }
        Row(Modifier.fillMaxWidth()) {
            months.forEach {
                Text(
                    monthShort(it.month.atDay(1)),
                    Modifier.weight(1f),
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }
        Text(
            "Светлые столбцы — отложено, тёмные — расходы. Максимум: ${rubles(max)}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.secondary,
        )
    }
}
