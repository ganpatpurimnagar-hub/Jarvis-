package ai.jarvis.core.security

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Stores user-supplied API keys encrypted using Android Keystore (AES-256-GCM).
 * Recovers cleanly if the Keystore master key was invalidated (e.g. backup restore or lock reset).
 * Keys are never hardcoded and never printed to logs.
 */
class KeyVault(private val context: Context) {

    @Volatile
    private var cachedPrefs: SharedPreferences? = null

    var lastError: String? = null
        private set

    private fun openPrefs(): SharedPreferences? {
        cachedPrefs?.let { return it }
        synchronized(this) {
            cachedPrefs?.let { return it }
            return try {
                createEncryptedPrefs().also {
                    cachedPrefs = it
                    lastError = null
                }
            } catch (_: Exception) {
                // Attempt single clean recovery by clearing corrupted encrypted preferences file
                return try {
                    context.deleteSharedPreferences(PREFS_FILE)
                    createEncryptedPrefs().also {
                        cachedPrefs = it
                        lastError = "Encrypted vault was reset after Keystore invalidation. Please re-enter your key."
                    }
                } catch (e: Exception) {
                    lastError = "Secure Keystore unavailable on this device (${e.javaClass.simpleName})."
                    null
                }
            }
        }
    }

    private fun createEncryptedPrefs(): SharedPreferences {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        return EncryptedSharedPreferences.create(
            context,
            PREFS_FILE,
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }

    fun saveGeminiApiKey(key: String): Boolean {
        val sanitized = key.trim()
        if (sanitized.isBlank()) return false
        val prefs = openPrefs() ?: return false
        return prefs.edit().putString(KEY_GEMINI, sanitized).commit()
    }

    fun getGeminiApiKey(): String {
        val prefs = openPrefs() ?: return ""
        return prefs.getString(KEY_GEMINI, "").orEmpty()
    }

    fun clearGeminiApiKey(): Boolean {
        val prefs = openPrefs() ?: return false
        return prefs.edit().remove(KEY_GEMINI).commit()
    }

    fun hasGeminiApiKey(): Boolean = getGeminiApiKey().isNotBlank()

    fun maskedKeyHint(): String {
        val key = getGeminiApiKey()
        if (key.length < 8) return if (key.isNotBlank()) "****" else "Not set"
        return "${key.take(4)}…${key.takeLast(4)}"
    }

    fun saveGithubPat(token: String): Boolean {
        val sanitized = token.trim()
        if (sanitized.isBlank()) return false
        val prefs = openPrefs() ?: return false
        return prefs.edit().putString(KEY_GITHUB_PAT, sanitized).commit()
    }

    fun getGithubPat(): String {
        val prefs = openPrefs() ?: return ""
        return prefs.getString(KEY_GITHUB_PAT, "").orEmpty()
    }

    fun clearGithubPat(): Boolean {
        val prefs = openPrefs() ?: return false
        return prefs.edit().remove(KEY_GITHUB_PAT).commit()
    }

    fun hasGithubPat(): Boolean = getGithubPat().isNotBlank()

    fun maskedGithubPatHint(): String {
        val token = getGithubPat()
        if (token.length < 10) return if (token.isNotBlank()) "****" else "Not set"
        return "${token.take(4)}…${token.takeLast(4)}"
    }

    companion object {
        private const val PREFS_FILE = "jarvis_secure_vault"
        private const val KEY_GEMINI = "user_gemini_api_key"
        private const val KEY_GITHUB_PAT = "user_github_pat"
    }
}
