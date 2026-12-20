export const KOTLIN_THEME_ENGINE_BLUEPRINT = `// JARVIS AI — Centralized Kotlin + Jetpack Compose ThemeEngine Blueprint
// Official Name: JARVIS AI | Owner: Jishant Goswami | Made in Rajasthan, India

package ai.jarvis.core.designsystem

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

data class JarvisThemeSpec(
    val id: String,
    val number: Int,
    val name: String,
    val isDark: Boolean,
    val canvas: Color,
    val surface: Color,
    val surfaceSubtle: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val accentPrimary: Color,
    val accentSecondary: Color,
    val cornerRadiusDp: Int = 12,
    val animationSpeed: String = "normal"
)

// All 20 themes mirror shared/themes.ts (exportable via GET /api/registry/export/themes)
object JarvisThemeEngine {
    val defaultThemeId = "jarvis-classic"

    fun toColorScheme(spec: JarvisThemeSpec, amoledOverride: Boolean): ColorScheme {
        val bg = if (amoledOverride && spec.isDark) Color.Black else spec.canvas
        val surf = if (amoledOverride && spec.isDark) Color(0xFF0A0A0C) else spec.surface
        return if (spec.isDark) {
            darkColorScheme(
                primary = spec.accentPrimary,
                secondary = spec.accentSecondary,
                background = bg,
                surface = surf,
                surfaceVariant = spec.surfaceSubtle,
                onBackground = spec.textPrimary,
                onSurface = spec.textPrimary,
                outline = spec.border
            )
        } else {
            lightColorScheme(
                primary = spec.accentPrimary,
                secondary = spec.accentSecondary,
                background = bg,
                surface = surf,
                surfaceVariant = spec.surfaceSubtle,
                onBackground = spec.textPrimary,
                onSurface = spec.textPrimary,
                outline = spec.border
            )
        }
    }
}

@Composable
fun JarvisTheme(
    spec: JarvisThemeSpec,
    amoledMode: Boolean = false,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = JarvisThemeEngine.toColorScheme(spec, amoledMode),
        shapes = Shapes(
            small = RoundedCornerShape(spec.cornerRadiusDp.dp),
            medium = RoundedCornerShape(spec.cornerRadiusDp.dp),
            large = RoundedCornerShape((spec.cornerRadiusDp + 4).dp)
        ),
        content = content
    )
}`;

export const DELIVERY_CHECKLIST = [
  { label: 'Official app name is exactly JARVIS AI', status: 'DONE' },
  { label: '20 distinct themes with instant switching & persistence', status: 'DONE' },
  { label: 'Custom Studio theme editor with import/export/duplicate/reset', status: 'DONE' },
  { label: 'Searchable 20-category Settings Center (A–T)', status: 'DONE' },
  { label: '100 departments × 500 slots = 50,000-slot deterministic registry', status: 'DONE' },
  { label: 'One central Hindi/Hinglish/English chat controls themes & tools', status: 'DONE' },
  { label: '25 specialized agents with live toggles and execution logs', status: 'DONE' },
  { label: 'AI photo generation & AI video generation strictly excluded', status: 'DONE' },
  { label: 'No hidden background microphone monitoring', status: 'DONE' },
  { label: 'Server-side API key boundary & no secrets committed', status: 'DONE' },
  { label: 'README.md, CONTRIBUTING.md, SECURITY.md & CI YAML prepared', status: 'DONE' },
  { label: 'Native Kotlin Gradle build & APK install on Android 8+ device', status: 'PENDING_ANDROID' },
  { label: 'Push to authorized external GitHub repository', status: 'NEEDS_CREDENTIALS' },
];

export const REPO_STRUCTURE_BLUEPRINT = `JARVIS-AI/
├── app/
├── core/
│   ├── common/
│   ├── database/
│   ├── network/
│   ├── security/
│   ├── designsystem/   (ThemeEngine.kt + 20 themes)
│   └── navigation/
├── feature/
│   ├── chat/           (Unified One-Chat Control)
│   ├── voice/          (Manual push-to-talk + TTS)
│   ├── memory/
│   ├── search/         (Google & YouTube grounded)
│   ├── youtube/
│   ├── phone/          (Official Android intents only)
│   ├── productivity/
│   ├── documents/
│   ├── developer/
│   ├── agents/         (25 specialized agents)
│   ├── automation/
│   ├── settings/       (20 categories A–T)
│   ├── themes/         (Custom Studio + DataStore)
│   └── diagnostics/
├── domain/
├── data/
├── backend/
├── feature-registry/   (100 depts × 500 slots = 50,000)
├── .github/workflows/  (jarvis-android-ci.yml)
├── README.md
├── CONTRIBUTING.md
└── SECURITY.md`;
