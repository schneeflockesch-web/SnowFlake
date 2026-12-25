package com.snowflake.app.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import com.snowflake.app.R

@Composable
fun Snowflake(
    modifier: Modifier = Modifier,
    tint: Color = MaterialTheme.colorScheme.onBackground,
) {
    Icon(
        painter = painterResource(R.drawable.ic_snowflake),
        contentDescription = null,
        modifier = modifier,
        tint = tint,
    )
}

/** Вращающаяся и пульсирующая снежинка для загрузки и пустых состояний. */
@Composable
fun AnimatedSnowflake(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "snowflake")
    val angle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(12_000, easing = LinearEasing)),
        label = "angle",
    )
    val pulse by transition.animateFloat(
        initialValue = 0.9f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(tween(1_600), RepeatMode.Reverse),
        label = "pulse",
    )
    Snowflake(
        modifier = modifier.graphicsLayer {
            rotationZ = angle
            scaleX = pulse
            scaleY = pulse
        },
    )
}
