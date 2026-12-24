package ai.jarvis

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import ai.jarvis.core.designsystem.JarvisTheme
import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.designsystem.parseThemeColor
import ai.jarvis.ui.JarvisRootScreen
import ai.jarvis.ui.JarvisViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val vm: JarvisViewModel = viewModel()
            val settings by vm.settings.collectAsState()
            val activeTheme = JarvisThemes.all.firstOrNull { it.id == settings.themeId }
                ?: JarvisThemes.all.first()
            val customAccent = if (settings.themeId == "custom-studio") {
                parseThemeColor(settings.customAccentHex)
            } else {
                null
            }

            JarvisTheme(
                spec = activeTheme,
                amoledMode = settings.amoledMode,
                largeText = settings.largeText,
                buttonColorOverride = customAccent
            ) {
                JarvisRootScreen(viewModel = vm, settings = settings)
            }
        }
    }
}
