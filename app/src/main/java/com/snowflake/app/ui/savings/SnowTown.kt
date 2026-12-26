package com.snowflake.app.ui.savings

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import com.snowflake.app.domain.Building
import com.snowflake.app.ui.components.SnowCard
import com.snowflake.app.ui.components.rubles

@Composable
fun SnowTownCard(saved: Long) {
    val built = Building.built(saved)
    val next = Building.next(saved)
    val ink = MaterialTheme.colorScheme.onSurface
    val paper = MaterialTheme.colorScheme.surfaceVariant

    SnowCard {
        Text("Снежный городок", style = MaterialTheme.typography.titleLarge)
        Canvas(Modifier.fillMaxWidth().aspectRatio(2f)) { town(built.toSet(), ink, paper) }
        Text("Построено ${built.size} из ${Building.entries.size}")
        Text(
            if (next == null) "Весь город построен!" else "${next.title}: ещё ${rubles(next.price - saved)}",
            color = MaterialTheme.colorScheme.secondary,
        )
    }
}

/** Рисунок в условных координатах 200 × 100. */
private fun DrawScope.town(built: Set<Building>, ink: Color, paper: Color) {
    val u = size.width / 200f
    fun p(x: Float, y: Float) = Offset(x * u, y * u)
    fun box(x: Float, y: Float, w: Float, h: Float, color: Color) = drawRect(color, p(x, y), Size(w * u, h * u))
    fun dot(x: Float, y: Float, r: Float, color: Color) = drawCircle(color, r * u, p(x, y))
    fun triangle(x: Float, y: Float, w: Float, h: Float, color: Color) = drawPath(
        Path().apply {
            moveTo((x - w / 2) * u, y * u)
            lineTo(x * u, (y - h) * u)
            lineTo((x + w / 2) * u, y * u)
            close()
        },
        color,
    )
    fun house(x: Float, w: Float, h: Float) {
        box(x, 88 - h, w, h, ink.copy(alpha = 0.55f))
        triangle(x + w / 2, 88 - h, w + 8, h * 0.6f, ink)
        box(x + 5, 88 - h + 6, 7f, 7f, paper)
        box(x + w - 13, 88 - 13, 8f, 13f, paper)
    }

    box(0f, 88f, 200f, 4f, ink.copy(alpha = 0.8f)) // сугроб под городом
    if (Building.STAR in built) {
        triangle(100f, 16f, 10f, 10f, ink)
        triangle(100f, 9f, 10f, -10f, ink)
    }
    if (Building.TOWER in built) {
        box(91f, 40f, 18f, 48f, ink.copy(alpha = 0.4f))
        triangle(100f, 40f, 24f, 16f, ink)
        dot(100f, 50f, 6f, ink)
        box(99.4f, 45.5f, 1.2f, 5f, paper)
        box(99.4f, 49.4f, 4f, 1.2f, paper)
    }
    if (Building.HOUSE in built) house(52f, 34f, 28f)
    if (Building.SECOND_HOUSE in built) house(116f, 30f, 36f)
    if (Building.TREE in built) {
        box(170f, 80f, 4f, 8f, ink.copy(alpha = 0.55f))
        triangle(172f, 82f, 30f, 20f, ink.copy(alpha = 0.75f))
        triangle(172f, 70f, 24f, 18f, ink.copy(alpha = 0.75f))
        triangle(172f, 60f, 18f, 16f, ink.copy(alpha = 0.75f))
    }
    if (Building.SNOWMAN in built) {
        dot(26f, 79f, 10f, ink)
        dot(26f, 65f, 7f, ink)
        dot(26f, 54f, 5f, ink)
        box(21f, 46f, 10f, 4f, ink.copy(alpha = 0.55f))
        dot(24f, 53f, 0.8f, paper)
        dot(28f, 53f, 0.8f, paper)
    }
    if (Building.LANTERNS in built) {
        listOf(45f, 157f, 192f).forEach {
            box(it, 68f, 1.5f, 20f, ink.copy(alpha = 0.55f))
            dot(it + 0.75f, 66f, 6f, ink.copy(alpha = 0.2f))
            dot(it + 0.75f, 66f, 2.5f, ink)
        }
    }
}
