package com.cftextrelay.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import com.cftextrelay.app.data.model.ThemePreference

@Immutable
data class RelayColors(
    val isDark: Boolean,
    val canvas: Color,
    val card: Color,
    val cardBorder: Color,
    val surfaceSubtle: Color,
    val surfaceMuted: Color,
    val chromeBg: Color,
    val textMain: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val textSubtle: Color,
    val accent: Color,
    val accentSoft: Color,
    val accentBorder: Color,
    val success: Color,
    val warning: Color,
    val danger: Color,
    val dangerSoft: Color,
    val dangerBorder: Color,
    val codeBg: Color,
)

private val LightRelayColors = RelayColors(
    isDark = false,
    canvas = Color(0xFFF5F5F7),
    card = Color(0xFFFFFFFF),
    cardBorder = Color(0x12000000),
    surfaceSubtle = Color(0xFFF2F2F5),
    surfaceMuted = Color(0x0D000000),
    chromeBg = Color(0xEBFFFFFF),
    textMain = Color(0xFF1D1D1F),
    textSecondary = Color(0xFF3A3A3C),
    textMuted = Color(0xFF6E6E73),
    textSubtle = Color(0xFF86868B),
    accent = Color(0xFF0071E3),
    accentSoft = Color(0x160071E3),
    accentBorder = Color(0x400071E3),
    success = Color(0xFF30D158),
    warning = Color(0xFFFF9F0A),
    danger = Color(0xFFFF3B30),
    dangerSoft = Color(0x14FF3B30),
    dangerBorder = Color(0x3DFF3B30),
    codeBg = Color(0xFFF4F4F6),
)

private val DarkRelayColors = RelayColors(
    isDark = true,
    canvas = Color(0xFF09090B),
    card = Color(0xFF121215),
    cardBorder = Color(0x16FFFFFF),
    surfaceSubtle = Color(0xFF1A1A1F),
    surfaceMuted = Color(0x12FFFFFF),
    chromeBg = Color(0xE8121215),
    textMain = Color(0xFFEDEDEF),
    textSecondary = Color(0xFFD4D4D8),
    textMuted = Color(0xFFA1A1AA),
    textSubtle = Color(0xFF71717A),
    accent = Color(0xFF0A84FF),
    accentSoft = Color(0x220A84FF),
    accentBorder = Color(0x4D0A84FF),
    success = Color(0xFF30D158),
    warning = Color(0xFFFF9F0A),
    danger = Color(0xFFFF453A),
    dangerSoft = Color(0x1EFF453A),
    dangerBorder = Color(0x48FF453A),
    codeBg = Color(0xFF18181C),
)

val LocalRelayColors = staticCompositionLocalOf { LightRelayColors }

@Composable
fun TextRelayTheme(
    preference: ThemePreference = ThemePreference.SYSTEM,
    content: @Composable () -> Unit,
) {
    val dark = when (preference) {
        ThemePreference.SYSTEM -> isSystemInDarkTheme()
        ThemePreference.LIGHT -> false
        ThemePreference.DARK -> true
    }
    val colors = if (dark) DarkRelayColors else LightRelayColors

    val materialScheme = if (dark) {
        darkColorScheme(
            primary = colors.accent,
            onPrimary = Color.White,
            background = colors.canvas,
            onBackground = colors.textMain,
            surface = colors.card,
            onSurface = colors.textMain,
            surfaceVariant = colors.surfaceSubtle,
            onSurfaceVariant = colors.textMuted,
            outline = colors.cardBorder,
            error = colors.danger,
            onError = Color.White,
        )
    } else {
        lightColorScheme(
            primary = colors.accent,
            onPrimary = Color.White,
            background = colors.canvas,
            onBackground = colors.textMain,
            surface = colors.card,
            onSurface = colors.textMain,
            surfaceVariant = colors.surfaceSubtle,
            onSurfaceVariant = colors.textMuted,
            outline = colors.cardBorder,
            error = colors.danger,
            onError = Color.White,
        )
    }

    CompositionLocalProvider(LocalRelayColors provides colors) {
        MaterialTheme(
            colorScheme = materialScheme,
            typography = Typography(),
            content = content,
        )
    }
}
