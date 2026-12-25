package com.snowflake.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val DarkColors = darkColorScheme(
    primary = Snow,
    onPrimary = Black,
    secondary = Gray,
    onSecondary = Black,
    secondaryContainer = DarkGray,
    onSecondaryContainer = Snow,
    background = Black,
    onBackground = Snow,
    surface = Black,
    onSurface = Snow,
    surfaceVariant = Graphite,
    onSurfaceVariant = Gray,
    surfaceContainer = Graphite,
    surfaceContainerHigh = DarkGray,
    outline = DarkGray,
)

private val LightColors = lightColorScheme(
    primary = Black,
    onPrimary = Color.White,
    secondary = Gray,
    secondaryContainer = Color(0xFFD6D6D6),
    onSecondaryContainer = Black,
    background = Snow,
    onBackground = Black,
    surface = Snow,
    onSurface = Black,
    surfaceVariant = Color.White,
    onSurfaceVariant = DarkGray,
    surfaceContainer = Color.White,
    outline = Gray,
)

private val SnowTypography = Typography(
    displayLarge = TextStyle(fontSize = 48.sp, lineHeight = 56.sp, fontWeight = FontWeight.Light),
    titleLarge = TextStyle(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 24.sp),
)

private val SnowShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp),
)

@Composable
fun SnowflakeTheme(darkTheme: Boolean = true, content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = SnowTypography,
        shapes = SnowShapes,
        content = content,
    )
}
