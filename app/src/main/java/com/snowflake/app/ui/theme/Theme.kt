package com.snowflake.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private fun scheme(p: Palette) = darkColorScheme(
    primary = p.accent,
    onPrimary = p.onAccent,
    primaryContainer = p.line,
    onPrimaryContainer = p.text,
    secondary = p.muted,
    onSecondary = p.onAccent,
    secondaryContainer = p.line,
    onSecondaryContainer = p.text,
    tertiary = p.plus,
    onTertiary = p.onAccent,
    error = p.minus,
    onError = p.onAccent,
    background = p.middle,
    onBackground = p.text,
    surface = p.middle,
    onSurface = p.text,
    surfaceVariant = p.card,
    onSurfaceVariant = p.muted,
    surfaceContainerLowest = p.bottom,
    surfaceContainerLow = p.card,
    surfaceContainer = p.card,
    surfaceContainerHigh = p.card,
    surfaceContainerHighest = p.line,
    outline = lerp(p.line, p.muted, 0.35f),
    outlineVariant = p.line,
)

private val SnowTypography = Typography(
    displayLarge = TextStyle(fontSize = 48.sp, lineHeight = 56.sp, fontWeight = FontWeight.Light),
    titleLarge = TextStyle(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 24.sp),
)

private val SnowShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(28.dp),
)

@Composable
fun SnowflakeTheme(night: Boolean = true, content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = scheme(if (night) WinterNight else Twilight),
        typography = SnowTypography,
        shapes = SnowShapes,
        content = content,
    )
}
