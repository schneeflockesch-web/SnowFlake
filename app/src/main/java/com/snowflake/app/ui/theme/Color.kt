package com.snowflake.app.ui.theme

import androidx.compose.ui.graphics.Color

/** Цвета одного стиля; оба стиля тёмные. */
data class Palette(
    val top: Color,
    val middle: Color,
    val bottom: Color,
    val text: Color,
    val muted: Color,
    val line: Color,
    val card: Color,
    val accent: Color,
    val onAccent: Color,
    val plus: Color,
    val minus: Color,
)

val WinterNight = Palette(
    top = Color(0xFF08101F), middle = Color(0xFF111F39), bottom = Color(0xFF0A101C),
    text = Color(0xFFE6EDF7), muted = Color(0xFF92A3C0), line = Color(0xFF273856), card = Color(0xFF142138),
    accent = Color(0xFF9CC3EA), onAccent = Color(0xFF0B1424), plus = Color(0xFF9FD3C0), minus = Color(0xFFD9A5AC),
)

val Twilight = Palette(
    top = Color(0xFF1C2038), middle = Color(0xFF2E2B47), bottom = Color(0xFF3D3045),
    text = Color(0xFFEEEAF4), muted = Color(0xFFB3ACC6), line = Color(0xFF4B4666), card = Color(0xFF302D4A),
    accent = Color(0xFFD8B4C4), onAccent = Color(0xFF231A2C), plus = Color(0xFFAED3C4), minus = Color(0xFFE8B0A8),
)
