package com.snowflake.app.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.unit.dp

/** Кольцо прогресса; снежинка в центре наполняется цветом снизу вверх. */
@Composable
fun SnowProgress(fraction: Float, modifier: Modifier = Modifier) {
    val progress by animateFloatAsState(fraction.coerceIn(0f, 1f), tween(600), label = "progress")
    Box(modifier.size(56.dp), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(
            progress = { progress },
            modifier = Modifier.size(56.dp),
            strokeWidth = 3.dp,
            trackColor = MaterialTheme.colorScheme.outline,
        )
        Snowflake(Modifier.size(32.dp), tint = MaterialTheme.colorScheme.outline)
        Snowflake(
            Modifier.size(32.dp).drawWithContent {
                clipRect(top = size.height * (1f - progress)) { this@drawWithContent.drawContent() }
            },
        )
    }
}
