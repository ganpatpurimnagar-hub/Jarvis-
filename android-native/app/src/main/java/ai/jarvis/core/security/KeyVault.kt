package ai.jarvis.core.security

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Stores user-supplied API keys encrypted using Android Keystore (AES-256-GCM).
 * Keys are never hardcoded and never printed to Logcat.
 */
class KeyVault(context: Context) {
    private val prefs by lazy {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "jarvis_secure_vault",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    fun saveGeminiApiKey(key: String) {
        prefs.edit().putString(KEY_GEMINI, key.trim()).apply()
    }

    fun getGeminiApiKey(): String = prefs.getString(KEY_GEMINI, "").orEmpty()

    fun clearGeminiApiKey() {
        prefs.edit().remove(KEY_GEMINI).apply()
    }

    fun hasGeminiApiKey(): Boolean = getGeminiApiKey().isNotBlank()

    companion object {
        private const val KEY_GEMINI = "user_gemini_api_key"
    }
}
