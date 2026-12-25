package com.snowflake.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

private fun DrawScope.flake(center: Offset, radius: Float, color: Color) {
    repeat(3) { i ->
        val angle = i * PI.toFloat() / 3
        val arm = Offset(cos(angle) * radius, sin(angle) * radius)
        drawLine(color, center - arm, center + arm, 1.5.dp.toPx(), StrokeCap.Round)
    }
}

private class Particle(val x: Float, val y: Float, val size: Float, val speed: Float)

/** Медленный снег на фоне. Кадры идут, только пока экран виден. */
@Composable
fun FallingSnow() {
    val color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.08f)
    val particles = remember {
        List(28) {
            Particle(Random.nextFloat(), Random.nextFloat(), 4f + Random.nextFloat() * 8f, 0.015f + Random.nextFloat() * 0.03f)
        }
    }
    var seconds by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        var last = withFrameNanos { it }
        while (true) {
            withFrameNanos {
                seconds += (it - last) / 1_000_000_000f
                last = it
            }
        }
    }
    Canvas(Modifier.fillMaxSize().graphicsLayer()) {
        particles.forEach {
            val y = (it.y + seconds * it.speed) % 1f
            flake(Offset(it.x * size.width, y * size.height), it.size.dp.toPx(), color)
        }
    }
}

/** Вспышка снежинок при каждом увеличении trigger. */
@Composable
fun SnowBurst(trigger: Int) {
    val color = MaterialTheme.colorScheme.onBackground
    val progress = remember { Animatable(1f) }
    var played by rememberSaveable { mutableIntStateOf(0) }
    val particles = remember(trigger) {
        List(70) {
            Particle(Random.nextFloat() * 2 * PI.toFloat(), 0f, 4f + Random.nextFloat() * 8f, 0.2f + Random.nextFloat() * 0.8f)
        }
    }
    LaunchedEffect(trigger) {
        if (trigger > played) {
            played = trigger
            progress.snapTo(0f)
            progress.animateTo(1f, tween(1800, easing = LinearOutSlowInEasing))
        }
    }
    val t = progress.value
    if (t < 1f) {
        Canvas(Modifier.fillMaxSize()) {
            val start = Offset(size.width / 2, size.height * 0.4f)
            particles.forEach {
                val distance = it.speed * size.width * 0.75f * t
                val position = start + Offset(cos(it.x) * distance, sin(it.x) * distance + size.height * 0.2f * t * t)
                flake(position, it.size.dp.toPx(), color.copy(alpha = 1f - t))
            }
        }
    }
}
