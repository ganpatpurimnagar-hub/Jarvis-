package ai.jarvis

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import ai.jarvis.core.designsystem.JarvisTheme
import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.preferences.JarvisSettings
import ai.jarvis.ui.JarvisRootScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val app = application as JarvisApp

        setContent {
            val settings by app.settingsStore.settingsFlow.collectAsState(initial = JarvisSettings())
            val activeTheme = JarvisThemes.all.firstOrNull { it.id == settings.themeId }
                ?: JarvisThemes.all.first()

            JarvisTheme(
                spec = activeTheme,
                amoledMode = settings.amoledMode,
                largeText = settings.largeText
            ) {
                JarvisRootScreen(app = app, settings = settings)
            }
        }
    }
}
