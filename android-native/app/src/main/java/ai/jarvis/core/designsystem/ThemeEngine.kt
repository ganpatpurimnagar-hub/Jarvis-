package ai.jarvis.core.designsystem

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Immutable
data class JarvisThemeSpec(
    val id: String,
    val number: Int,
    val name: String,
    val tagline: String,
    val isDark: Boolean,
    val canvas: Color,
    val surface: Color,
    val surfaceSubtle: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val accentPrimary: Color,
    val accentSecondary: Color,
    val onAccent: Color,
    val cornerRadiusDp: Int = 12,
    val useMonospace: Boolean = false,
    val regionBadge: String? = null
)

val LocalJarvisTheme = staticCompositionLocalOf { JarvisThemes.all.first() }

object JarvisThemes {
    val all: List<JarvisThemeSpec> = listOf(
        JarvisThemeSpec(
            id = "jarvis-classic", number = 1, name = "JARVIS Ultra Pro Max",
            tagline = "Clean dark navy interface with cobalt blue and emerald accents.", isDark = true,
            canvas = Color(0xFF070B14), surface = Color(0xFF0E1525), surfaceSubtle = Color(0xFF141E33),
            border = Color(0xFF1F2D4A), textPrimary = Color(0xFFF1F5F9), textSecondary = Color(0xFFB6C4DA),
            textMuted = Color(0xFF7F92B0), accentPrimary = Color(0xFF3B82F6), accentSecondary = Color(0xFF10B981),
            onAccent = Color.White, cornerRadiusDp = 12
        ),
        JarvisThemeSpec(
            id = "midnight-black", number = 2, name = "Midnight Black",
            tagline = "Pure AMOLED black with subtle blue highlights.", isDark = true,
            canvas = Color(0xFF000000), surface = Color(0xFF0A0A0C), surfaceSubtle = Color(0xFF141418),
            border = Color(0xFF26262D), textPrimary = Color(0xFFF4F4F5), textSecondary = Color(0xFFB3B3BC),
            textMuted = Color(0xFF7E7E8A), accentPrimary = Color(0xFF60A5FA), accentSecondary = Color(0xFF34D399),
            onAccent = Color(0xFF04070D), cornerRadiusDp = 10
        ),
        JarvisThemeSpec(
            id = "cyber-blue", number = 3, name = "Cyber Blue",
            tagline = "Electric blue futuristic panels.", isDark = true,
            canvas = Color(0xFF030D1E), surface = Color(0xFF071730), surfaceSubtle = Color(0xFF0D2345),
            border = Color(0xFF193B6B), textPrimary = Color(0xFFE6F2FF), textSecondary = Color(0xFF9EC4EB),
            textMuted = Color(0xFF6A96C7), accentPrimary = Color(0xFF0EA5E9), accentSecondary = Color(0xFF22D3EE),
            onAccent = Color(0xFF021224), cornerRadiusDp = 8
        ),
        JarvisThemeSpec(
            id = "neon-green", number = 4, name = "Neon Green",
            tagline = "Dark technical console with emerald highlights.", isDark = true,
            canvas = Color(0xFF050D09), surface = Color(0xFF0B1811), surfaceSubtle = Color(0xFF12261B),
            border = Color(0xFF1E3E2C), textPrimary = Color(0xFFE7F8EE), textSecondary = Color(0xFFA3CFBA),
            textMuted = Color(0xFF6DA388), accentPrimary = Color(0xFF22C55E), accentSecondary = Color(0xFF84CC16),
            onAccent = Color(0xFF04140A), cornerRadiusDp = 6, useMonospace = true
        ),
        JarvisThemeSpec(
            id = "iron-man-interface", number = 5, name = "Iron Man Interface",
            tagline = "Dark metallic red and gold inspired aesthetic.", isDark = true,
            canvas = Color(0xFF120607), surface = Color(0xFF1D0B0D), surfaceSubtle = Color(0xFF2A1114),
            border = Color(0xFF4E2427), textPrimary = Color(0xFFFEF2F2), textSecondary = Color(0xFFE5BDB8),
            textMuted = Color(0xFFB5847E), accentPrimary = Color(0xFFF59E0B), accentSecondary = Color(0xFFEF4444),
            onAccent = Color(0xFF1A0C02), cornerRadiusDp = 14
        ),
        JarvisThemeSpec(
            id = "arctic-ice", number = 6, name = "Arctic Ice",
            tagline = "Frost white and ice blue clean contrast.", isDark = false,
            canvas = Color(0xFFEFF7FB), surface = Color(0xFFF9FDFF), surfaceSubtle = Color(0xFFE1F0F8),
            border = Color(0xFFC2DEEC), textPrimary = Color(0xFF0C2333), textSecondary = Color(0xFF2D5066),
            textMuted = Color(0xFF53768C), accentPrimary = Color(0xFF0284C7), accentSecondary = Color(0xFF0D9488),
            onAccent = Color.White, cornerRadiusDp = 14
        ),
        JarvisThemeSpec(
            id = "royal-purple", number = 7, name = "Royal Purple",
            tagline = "Deep aubergine surfaces with violet highlights.", isDark = true,
            canvas = Color(0xFF0C0714), surface = Color(0xFF160E24), surfaceSubtle = Color(0xFF221536),
            border = Color(0xFF3A2658), textPrimary = Color(0xFFF5F0FF), textSecondary = Color(0xFFCBBDE2),
            textMuted = Color(0xFF9987B8), accentPrimary = Color(0xFFA855F7), accentSecondary = Color(0xFF38BDF8),
            onAccent = Color.White, cornerRadiusDp = 16
        ),
        JarvisThemeSpec(
            id = "matrix-terminal", number = 8, name = "Matrix Terminal",
            tagline = "Phosphor green monospace console on pure black.", isDark = true,
            canvas = Color(0xFF010401), surface = Color(0xFF050E05), surfaceSubtle = Color(0xFF0B1C0B),
            border = Color(0xFF194519), textPrimary = Color(0xFFB8FFBD), textSecondary = Color(0xFF6DE376),
            textMuted = Color(0xFF42A34A), accentPrimary = Color(0xFF00E676), accentSecondary = Color(0xFF76FF03),
            onAccent = Color(0xFF011205), cornerRadiusDp = 2, useMonospace = true
        ),
        JarvisThemeSpec(
            id = "cyberpunk", number = 9, name = "Cyberpunk",
            tagline = "High-contrast dark with magenta and cyan.", isDark = true,
            canvas = Color(0xFF0D0617), surface = Color(0xFF170B26), surfaceSubtle = Color(0xFF25113B),
            border = Color(0xFF4F1F6E), textPrimary = Color(0xFFFDF2FF), textSecondary = Color(0xFFE1B5EE),
            textMuted = Color(0xFFAD7BB8), accentPrimary = Color(0xFFEC4899), accentSecondary = Color(0xFF06B6D4),
            onAccent = Color.White, cornerRadiusDp = 4
        ),
        JarvisThemeSpec(
            id = "minimal-white", number = 10, name = "Minimal White",
            tagline = "Crisp light workspace with dark slate typography.", isDark = false,
            canvas = Color(0xFFF8FAFC), surface = Color(0xFFFFFFFF), surfaceSubtle = Color(0xFFF1F5F9),
            border = Color(0xFFE2E8F0), textPrimary = Color(0xFF0F172A), textSecondary = Color(0xFF475569),
            textMuted = Color(0xFF64748B), accentPrimary = Color(0xFF1D4ED8), accentSecondary = Color(0xFF047857),
            onAccent = Color.White, cornerRadiusDp = 10
        ),
        JarvisThemeSpec(
            id = "graphite", number = 11, name = "Graphite",
            tagline = "Architectural charcoal grey with silver accents.", isDark = true,
            canvas = Color(0xFF121316), surface = Color(0xFF1A1C20), surfaceSubtle = Color(0xFF24272D),
            border = Color(0xFF343841), textPrimary = Color(0xFFECEEF2), textSecondary = Color(0xFFB2B7C2),
            textMuted = Color(0xFF838996), accentPrimary = Color(0xFFCBD5E1), accentSecondary = Color(0xFF94A3B8),
            onAccent = Color(0xFF0F1115), cornerRadiusDp = 8
        ),
        JarvisThemeSpec(
            id = "ocean-deep", number = 12, name = "Ocean Deep",
            tagline = "Deep ocean blue accented with marine teal.", isDark = true,
            canvas = Color(0xFF041219), surface = Color(0xFF091F2A), surfaceSubtle = Color(0xFF0F2C3A),
            border = Color(0xFF1C4457), textPrimary = Color(0xFFE6F5FA), textSecondary = Color(0xFFA0C8D6),
            textMuted = Color(0xFF6997A8), accentPrimary = Color(0xFF14B8A6), accentSecondary = Color(0xFF38BDF8),
            onAccent = Color(0xFF031C19), cornerRadiusDp = 14
        ),
        JarvisThemeSpec(
            id = "emerald", number = 13, name = "Emerald",
            tagline = "Dark botanical emerald with soft jade accents.", isDark = true,
            canvas = Color(0xFF06120E), surface = Color(0xFF0C2019), surfaceSubtle = Color(0xFF133026),
            border = Color(0xFF214D3D), textPrimary = Color(0xFFEBF9F3), textSecondary = Color(0xFFA6D2C0),
            textMuted = Color(0xFF6EA18D), accentPrimary = Color(0xFF10B981), accentSecondary = Color(0xFF6EE7B7),
            onAccent = Color(0xFF031A12), cornerRadiusDp = 12
        ),
        JarvisThemeSpec(
            id = "sunset", number = 14, name = "Sunset",
            tagline = "Warm dusk espresso layered with amber and coral.", isDark = true,
            canvas = Color(0xFF160B0A), surface = Color(0xFF231210), surfaceSubtle = Color(0xFF321A17),
            border = Color(0xFF522C27), textPrimary = Color(0xFFFFF2EC), textSecondary = Color(0xFFE5BDB0),
            textMuted = Color(0xFFB88677), accentPrimary = Color(0xFFF97316), accentSecondary = Color(0xFFF43F5E),
            onAccent = Color(0xFF1F0B03), cornerRadiusDp = 16
        ),
        JarvisThemeSpec(
            id = "crimson", number = 15, name = "Crimson",
            tagline = "Obsidian black tempered with focused crimson.", isDark = true,
            canvas = Color(0xFF0D0607), surface = Color(0xFF170B0D), surfaceSubtle = Color(0xFF231014),
            border = Color(0xFF3F1E24), textPrimary = Color(0xFFFDF2F4), textSecondary = Color(0xFFDDB2BA),
            textMuted = Color(0xFFAB7983), accentPrimary = Color(0xFFE11D48), accentSecondary = Color(0xFFFB7185),
            onAccent = Color.White, cornerRadiusDp = 6
        ),
        JarvisThemeSpec(
            id = "holographic", number = 16, name = "Holographic",
            tagline = "Layered indigo with cyan and violet light.", isDark = true,
            canvas = Color(0xFF07091B), surface = Color(0xFF101433), surfaceSubtle = Color(0xFF1A204D),
            border = Color(0xFF2E3875), textPrimary = Color(0xFFEEF2FF), textSecondary = Color(0xFFBCC5F0),
            textMuted = Color(0xFF8996CC), accentPrimary = Color(0xFF22D3EE), accentSecondary = Color(0xFFA78BFA),
            onAccent = Color(0xFF051520), cornerRadiusDp = 16
        ),
        JarvisThemeSpec(
            id = "titanium", number = 17, name = "Titanium",
            tagline = "Industrial gunmetal and crisp steel contrast.", isDark = true,
            canvas = Color(0xFF0E1116), surface = Color(0xFF171C24), surfaceSubtle = Color(0xFF222936),
            border = Color(0xFF384354), textPrimary = Color(0xFFF1F5F9), textSecondary = Color(0xFFB4C0CF),
            textMuted = Color(0xFF7F8EA3), accentPrimary = Color(0xFF38BDF8), accentSecondary = Color(0xFFCBD5E1),
            onAccent = Color(0xFF07141F), cornerRadiusDp = 4
        ),
        JarvisThemeSpec(
            id = "desert-gold", number = 18, name = "Desert Gold",
            tagline = "Rajasthan sandstone warmth with antique gold.", isDark = true,
            canvas = Color(0xFF160F08), surface = Color(0xFF22170D), surfaceSubtle = Color(0xFF302114),
            border = Color(0xFF4E3722), textPrimary = Color(0xFFFCF4E8), textSecondary = Color(0xFFE2CBA7),
            textMuted = Color(0xFFB59971), accentPrimary = Color(0xFFD9A441), accentSecondary = Color(0xFFE07A5F),
            onAccent = Color(0xFF1A1106), cornerRadiusDp = 12, regionBadge = "Made in Rajasthan, India"
        ),
        JarvisThemeSpec(
            id = "aurora", number = 19, name = "Aurora",
            tagline = "Northern-lights blend of teal and soft violet.", isDark = true,
            canvas = Color(0xFF050C14), surface = Color(0xFF0B1926), surfaceSubtle = Color(0xFF12273A),
            border = Color(0xFF21415E), textPrimary = Color(0xFFEDF7FF), textSecondary = Color(0xFFABC9E0),
            textMuted = Color(0xFF7398B5), accentPrimary = Color(0xFF2DD4BF), accentSecondary = Color(0xFF818CF8),
            onAccent = Color(0xFF041A18), cornerRadiusDp = 14
        ),
        JarvisThemeSpec(
            id = "custom-studio", number = 20, name = "Custom Studio",
            tagline = "User-defined colors, corner radius, and font style.", isDark = true,
            canvas = Color(0xFF0B1020), surface = Color(0xFF131B31), surfaceSubtle = Color(0xFF1C2644),
            border = Color(0xFF2C3B66), textPrimary = Color(0xFFF1F5F9), textSecondary = Color(0xFFBCC8DE),
            textMuted = Color(0xFF8596B5), accentPrimary = Color(0xFF38BDF8), accentSecondary = Color(0xFF34D399),
            onAccent = Color(0xFF05141E), cornerRadiusDp = 12
        )
    )

    fun find(idOrName: String): JarvisThemeSpec? {
        val norm = idOrName.trim().lowercase()
        return all.firstOrNull {
            it.id == norm || it.name.lowercase() == norm || norm.contains(it.name.lowercase())
        }
    }
}

fun isValidThemeHex(value: String): Boolean =
    Regex("^#?(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$").matches(value.trim())

fun parseThemeColor(value: String): Color? {
    val raw = value.trim().removePrefix("#")
    if (!isValidThemeHex(value)) return null
    val parsed = raw.toLongOrNull(16) ?: return null
    val hasAlpha = raw.length == 8
    val alpha = if (hasAlpha) ((parsed shr 24) and 0xFF).toInt() else 255
    val red = if (hasAlpha) ((parsed shr 16) and 0xFF).toInt() else ((parsed shr 16) and 0xFF).toInt()
    val green = ((parsed shr 8) and 0xFF).toInt()
    val blue = (parsed and 0xFF).toInt()
    return Color(red / 255f, green / 255f, blue / 255f, alpha / 255f)
}

@Composable
fun JarvisTheme(
    spec: JarvisThemeSpec,
    amoledMode: Boolean = false,
    largeText: Boolean = false,
    buttonColorOverride: Color? = null,
    buttonTextColorOverride: Color? = null,
    iconColorOverride: Color? = null,
    buttonBorderColorOverride: Color? = null,
    content: @Composable () -> Unit
) {
    val bg = if (amoledMode && spec.isDark) Color.Black else spec.canvas
    val surf = if (amoledMode && spec.isDark) Color(0xFF09090B) else spec.surface
    val effective = spec.copy(
        canvas = bg,
        surface = surf,
        accentPrimary = buttonColorOverride ?: spec.accentPrimary,
        onAccent = buttonTextColorOverride ?: spec.onAccent,
        accentSecondary = iconColorOverride ?: spec.accentSecondary,
        border = buttonBorderColorOverride ?: spec.border
    )

    val colors: ColorScheme = if (effective.isDark || amoledMode) {
        darkColorScheme(
            primary = effective.accentPrimary,
            onPrimary = effective.onAccent,
            secondary = effective.accentSecondary,
            background = bg,
            surface = surf,
            surfaceVariant = effective.surfaceSubtle,
            onBackground = effective.textPrimary,
            onSurface = effective.textPrimary,
            onSurfaceVariant = effective.textSecondary,
            outline = effective.border
        )
    } else {
        lightColorScheme(
            primary = effective.accentPrimary,
            onPrimary = effective.onAccent,
            secondary = effective.accentSecondary,
            background = bg,
            surface = surf,
            surfaceVariant = effective.surfaceSubtle,
            onBackground = effective.textPrimary,
            onSurface = effective.textPrimary,
            onSurfaceVariant = effective.textSecondary,
            outline = effective.border
        )
    }

    val family = if (effective.useMonospace) FontFamily.Monospace else FontFamily.SansSerif
    val scale = if (largeText) 1.15f else 1f
    val typography = Typography(
        headlineSmall = TextStyle(fontFamily = family, fontWeight = FontWeight.Bold, fontSize = (22 * scale).sp),
        titleMedium = TextStyle(fontFamily = family, fontWeight = FontWeight.SemiBold, fontSize = (16 * scale).sp),
        bodyMedium = TextStyle(fontFamily = family, fontSize = (14.5 * scale).sp, lineHeight = (21 * scale).sp),
        bodySmall = TextStyle(fontFamily = family, fontSize = (12.5 * scale).sp),
        labelMedium = TextStyle(fontFamily = family, fontWeight = FontWeight.Medium, fontSize = (12 * scale).sp)
    )

    CompositionLocalProvider(LocalJarvisTheme provides effective) {
        MaterialTheme(
            colorScheme = colors,
            typography = typography,
            shapes = Shapes(
                small = RoundedCornerShape((effective.cornerRadiusDp - 2).coerceAtLeast(2).dp),
                medium = RoundedCornerShape(effective.cornerRadiusDp.dp),
                large = RoundedCornerShape((effective.cornerRadiusDp + 4).dp)
            ),
            content = content
        )
    }
}
