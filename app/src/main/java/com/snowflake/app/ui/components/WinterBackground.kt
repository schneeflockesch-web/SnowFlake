package com.snowflake.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.unit.dp
import com.snowflake.app.ui.theme.Twilight
import com.snowflake.app.ui.theme.WinterNight

private val stars = listOf(
    0.08f to 0.05f, 0.25f to 0.11f, 0.54f to 0.03f, 0.77f to 0.09f, 0.92f to 0.17f,
    0.05f to 0.27f, 0.95f to 0.40f, 0.04f to 0.62f, 0.96f to 0.71f, 0.66f to 0.14f,
)

/** Неподвижный фон: ночь с месяцем и звёздами или сумерки с тёплым горизонтом. */
@Composable
fun WinterBackground(night: Boolean) {
    val palette = if (night) WinterNight else Twilight
    Canvas(Modifier.fillMaxSize()) {
        drawRect(Brush.verticalGradient(listOf(palette.top, palette.middle, palette.bottom)))
        if (!night) {
            drawRect(Brush.verticalGradient(0.6f to Color.Transparent, 1f to palette.accent.copy(alpha = 0.12f)))
        }
        stars.forEachIndexed { i, (x, y) ->
            val alpha = if (night) 0.5f else 0.25f
            drawCircle(Color.White.copy(alpha = alpha), (if (i % 3 == 0) 1.5f else 1f).dp.toPx(), Offset(x * size.width, y * size.height))
        }
    }
    if (night) {
        Canvas(Modifier.fillMaxSize().statusBarsPadding()) {
            val center = Offset(size.width * 0.63f, 32.dp.toPx())
            val radius = 10.dp.toPx()
            drawCircle(
                Brush.radialGradient(
                    listOf(palette.accent.copy(alpha = 0.22f), Color.Transparent),
                    center = center,
                    radius = radius * 6,
                ),
                radius * 6,
                center,
            )
            val disc = Path().apply { addOval(Rect(center, radius)) }
            val shadow = Path().apply { addOval(Rect(center + Offset(radius * 0.55f, -radius * 0.35f), radius * 0.9f)) }
            drawPath(Path.combine(PathOperation.Difference, disc, shadow), palette.text)
        }
    }
}
