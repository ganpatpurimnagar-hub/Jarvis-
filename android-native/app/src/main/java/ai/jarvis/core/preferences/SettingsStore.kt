package ai.jarvis.core.preferences

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.jarvisDataStore by preferencesDataStore(name = "jarvis_settings")

data class JarvisSettings(
    val themeId: String = "jarvis-classic",
    val amoledMode: Boolean = false,
    val largeText: Boolean = false,
    val reduceMotion: Boolean = false,
    val languagePref: String = "Auto",
    val speechRate: Float = 1.0f,
    val autoSpeak: Boolean = false,
    val offlineOnly: Boolean = false,
    val requireApproval: Boolean = true,
    val customAccentHex: String = "",
    val customButtonTextHex: String = "",
    val customIconHex: String = "",
    val customButtonBorderHex: String = ""
)

class SettingsStore(private val context: Context) {
    private object Keys {
        val THEME_ID = stringPreferencesKey("theme_id")
        val AMOLED = booleanPreferencesKey("amoled_mode")
        val LARGE_TEXT = booleanPreferencesKey("large_text")
        val REDUCE_MOTION = booleanPreferencesKey("reduce_motion")
        val LANGUAGE = stringPreferencesKey("language_pref")
        val SPEECH_RATE = floatPreferencesKey("speech_rate")
        val AUTO_SPEAK = booleanPreferencesKey("auto_speak")
        val OFFLINE_ONLY = booleanPreferencesKey("offline_only")
        val REQUIRE_APPROVAL = booleanPreferencesKey("require_approval")
        val CUSTOM_ACCENT = stringPreferencesKey("custom_accent_hex")
        val CUSTOM_BUTTON_TEXT = stringPreferencesKey("custom_button_text_hex")
        val CUSTOM_ICON = stringPreferencesKey("custom_icon_hex")
        val CUSTOM_BUTTON_BORDER = stringPreferencesKey("custom_button_border_hex")
    }

    val settingsFlow: Flow<JarvisSettings> = context.jarvisDataStore.data.map { p ->
        JarvisSettings(
            themeId = p[Keys.THEME_ID] ?: "jarvis-classic",
            amoledMode = p[Keys.AMOLED] ?: false,
            largeText = p[Keys.LARGE_TEXT] ?: false,
            reduceMotion = p[Keys.REDUCE_MOTION] ?: false,
            languagePref = p[Keys.LANGUAGE] ?: "Auto",
            speechRate = p[Keys.SPEECH_RATE] ?: 1.0f,
            autoSpeak = p[Keys.AUTO_SPEAK] ?: false,
            offlineOnly = p[Keys.OFFLINE_ONLY] ?: false,
            requireApproval = p[Keys.REQUIRE_APPROVAL] ?: true,
            customAccentHex = p[Keys.CUSTOM_ACCENT] ?: "",
            customButtonTextHex = p[Keys.CUSTOM_BUTTON_TEXT] ?: "",
            customIconHex = p[Keys.CUSTOM_ICON] ?: "",
            customButtonBorderHex = p[Keys.CUSTOM_BUTTON_BORDER] ?: ""
        )
    }

    suspend fun setTheme(themeId: String) {
        context.jarvisDataStore.edit { it[Keys.THEME_ID] = themeId }
    }

    suspend fun setAmoled(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.AMOLED] = enabled }
    }

    suspend fun setLargeText(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.LARGE_TEXT] = enabled }
    }

    suspend fun setReduceMotion(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.REDUCE_MOTION] = enabled }
    }

    suspend fun setLanguage(lang: String) {
        context.jarvisDataStore.edit { it[Keys.LANGUAGE] = lang }
    }

    suspend fun setSpeechRate(rate: Float) {
        context.jarvisDataStore.edit { it[Keys.SPEECH_RATE] = rate.coerceIn(0.7f, 1.5f) }
    }

    suspend fun setAutoSpeak(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.AUTO_SPEAK] = enabled }
    }

    suspend fun setOfflineOnly(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.OFFLINE_ONLY] = enabled }
    }

    suspend fun setRequireApproval(enabled: Boolean) {
        context.jarvisDataStore.edit { it[Keys.REQUIRE_APPROVAL] = enabled }
    }

    suspend fun setCustomAccent(hex: String) {
        context.jarvisDataStore.edit { it[Keys.CUSTOM_ACCENT] = hex }
    }

    suspend fun setThemeColors(
        buttonHex: String,
        buttonTextHex: String,
        iconHex: String,
        buttonBorderHex: String
    ) {
        context.jarvisDataStore.edit {
            it[Keys.CUSTOM_ACCENT] = buttonHex
            it[Keys.CUSTOM_BUTTON_TEXT] = buttonTextHex
            it[Keys.CUSTOM_ICON] = iconHex
            it[Keys.CUSTOM_BUTTON_BORDER] = buttonBorderHex
        }
    }

    suspend fun resetThemeColors() {
        setThemeColors("", "", "", "")
    }
}
