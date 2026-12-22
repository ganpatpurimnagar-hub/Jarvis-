package ai.jarvis.developer

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

data class DeveloperSession(
    val username: String,
    val token: String,
    val createdAtMs: Long,
    val lastActivityMs: Long,
    val expiresAtMs: Long
) {
    fun remainingSeconds(nowMs: Long = System.currentTimeMillis()): Long =
        ((expiresAtMs - nowMs).coerceAtLeast(0L)) / 1000L
}

sealed interface DevAuthResult {
    data class Authenticated(val session: DeveloperSession, val recoveryCodeOnce: String? = null) : DevAuthResult
    data class Error(val message: String, val lockoutSeconds: Long = 0L) : DevAuthResult
}

/**
 * Dedicated authentication & session manager for JARVIS AI Developer Mode.
 * - Stores ONLY PBKDF2WithHmacSHA256 salted password & recovery-code verifiers inside
 *   Android Keystore EncryptedSharedPreferences (never plaintext, never hardcoded).
 * - Session tokens live strictly in memory and expire after idle/absolute timeouts.
 * - Enforces brute-force lockout and constant-time digest comparison.
 */
class DeveloperAuthManager(private val context: Context) {

    @Volatile
    private var cachedPrefs: SharedPreferences? = null

    @Volatile
    private var activeSession: DeveloperSession? = null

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
                return try {
                    context.deleteSharedPreferences(PREFS_FILE)
                    createEncryptedPrefs().also {
                        cachedPrefs = it
                        lastError = "Developer auth vault was reset after Keystore invalidation. Complete first-run setup again."
                    }
                } catch (e: Exception) {
                    lastError = "Secure Keystore unavailable (${e.javaClass.simpleName})."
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

    fun isConfigured(): Boolean {
        val prefs = openPrefs() ?: return false
        return !prefs.getString(KEY_PASSWORD_HASH, null).isNullOrBlank() &&
            !prefs.getString(KEY_USERNAME, null).isNullOrBlank()
    }

    fun configuredUsername(): String =
        openPrefs()?.getString(KEY_USERNAME, "").orEmpty()

    fun currentSession(nowMs: Long = System.currentTimeMillis()): DeveloperSession? {
        val session = activeSession ?: return null
        if (AuthPolicy.isSessionExpired(session, nowMs)) {
            activeSession = null
            return null
        }
        return session
    }

    fun isAuthenticated(nowMs: Long = System.currentTimeMillis()): Boolean =
        currentSession(nowMs) != null

    fun touchSession(nowMs: Long = System.currentTimeMillis()): DeveloperSession? {
        val session = currentSession(nowMs) ?: return null
        val extended = AuthPolicy.extendSession(session, nowMs)
        activeSession = extended
        return extended
    }

    fun setupDeveloperAccount(username: String, password: String): DevAuthResult {
        val prefs = openPrefs()
            ?: return DevAuthResult.Error(lastError ?: "Secure storage unavailable.")
        if (isConfigured()) {
            return DevAuthResult.Error("Developer account already exists. Use login or recovery code.")
        }
        val cleanUser = username.trim()
        if (cleanUser.length < 3 || cleanUser.length > 40) {
            return DevAuthResult.Error("Username must be 3–40 characters.")
        }
        val policyError = AuthPolicy.validatePasswordStrength(password)
        if (policyError != null) {
            return DevAuthResult.Error(policyError)
        }

        val pwSalt = AuthPolicy.generateSalt()
        val pwHash = AuthPolicy.hashSecret(password, pwSalt)

        val recoveryCode = AuthPolicy.generateRecoveryCode()
        val rcSalt = AuthPolicy.generateSalt()
        val rcHash = AuthPolicy.hashSecret(AuthPolicy.normalizeRecoveryCode(recoveryCode), rcSalt)

        val saved = prefs.edit()
            .putString(KEY_USERNAME, cleanUser)
            .putString(KEY_PASSWORD_SALT, AuthPolicy.encode(pwSalt))
            .putString(KEY_PASSWORD_HASH, AuthPolicy.encode(pwHash))
            .putString(KEY_RECOVERY_SALT, AuthPolicy.encode(rcSalt))
            .putString(KEY_RECOVERY_HASH, AuthPolicy.encode(rcHash))
            .putInt(KEY_FAILED_ATTEMPTS, 0)
            .putLong(KEY_LOCKOUT_UNTIL, 0L)
            .commit()

        if (!saved) {
            return DevAuthResult.Error("Failed to persist developer credential verifier.")
        }

        val session = AuthPolicy.createSession(cleanUser)
        activeSession = session
        return DevAuthResult.Authenticated(session = session, recoveryCodeOnce = recoveryCode)
    }

    fun login(username: String, password: String, nowMs: Long = System.currentTimeMillis()): DevAuthResult {
        val prefs = openPrefs()
            ?: return DevAuthResult.Error(lastError ?: "Secure storage unavailable.")
        if (!isConfigured()) {
            return DevAuthResult.Error("Developer Mode is not configured yet.")
        }

        val lockoutUntil = prefs.getLong(KEY_LOCKOUT_UNTIL, 0L)
        if (nowMs < lockoutUntil) {
            val remainingSec = ((lockoutUntil - nowMs) / 1000L).coerceAtLeast(1L)
            return DevAuthResult.Error(
                message = "Too many failed attempts. Locked for ${remainingSec}s.",
                lockoutSeconds = remainingSec
            )
        }

        val storedUser = prefs.getString(KEY_USERNAME, "").orEmpty()
        val pwSaltB64 = prefs.getString(KEY_PASSWORD_SALT, "").orEmpty()
        val pwHashB64 = prefs.getString(KEY_PASSWORD_HASH, "").orEmpty()

        val userMatches = AuthPolicy.constantTimeEquals(
            username.trim().lowercase().toByteArray(Charsets.UTF_8),
            storedUser.trim().lowercase().toByteArray(Charsets.UTF_8)
        )
        val pwMatches = runCatching {
            val salt = AuthPolicy.decode(pwSaltB64)
            val expected = AuthPolicy.decode(pwHashB64)
            AuthPolicy.verifySecret(password, salt, expected)
        }.getOrDefault(false)

        if (!userMatches || !pwMatches) {
            val attempts = prefs.getInt(KEY_FAILED_ATTEMPTS, 0) + 1
            val lockDurationMs = AuthPolicy.lockoutDurationMs(attempts)
            val nextLockout = if (lockDurationMs > 0L) nowMs + lockDurationMs else 0L
            prefs.edit()
                .putInt(KEY_FAILED_ATTEMPTS, attempts)
                .putLong(KEY_LOCKOUT_UNTIL, nextLockout)
                .commit()

            return if (lockDurationMs > 0L) {
                DevAuthResult.Error(
                    message = "Invalid credentials. Account locked for ${lockDurationMs / 1000L}s.",
                    lockoutSeconds = lockDurationMs / 1000L
                )
            } else {
                DevAuthResult.Error("Invalid username or password.")
            }
        }

        prefs.edit()
            .putInt(KEY_FAILED_ATTEMPTS, 0)
            .putLong(KEY_LOCKOUT_UNTIL, 0L)
            .commit()

        val session = AuthPolicy.createSession(storedUser, nowMs)
        activeSession = session
        return DevAuthResult.Authenticated(session)
    }

    fun resetWithRecoveryCode(
        recoveryCode: String,
        newPassword: String,
        nowMs: Long = System.currentTimeMillis()
    ): DevAuthResult {
        val prefs = openPrefs()
            ?: return DevAuthResult.Error(lastError ?: "Secure storage unavailable.")
        if (!isConfigured()) {
            return DevAuthResult.Error("Developer Mode is not configured yet.")
        }

        val lockoutUntil = prefs.getLong(KEY_LOCKOUT_UNTIL, 0L)
        if (nowMs < lockoutUntil) {
            val remainingSec = ((lockoutUntil - nowMs) / 1000L).coerceAtLeast(1L)
            return DevAuthResult.Error("Locked for ${remainingSec}s after failed attempts.", remainingSec)
        }

        val policyError = AuthPolicy.validatePasswordStrength(newPassword)
        if (policyError != null) {
            return DevAuthResult.Error(policyError)
        }

        val storedSaltB64 = prefs.getString(KEY_RECOVERY_SALT, "").orEmpty()
        val storedHashB64 = prefs.getString(KEY_RECOVERY_HASH, "").orEmpty()
        val matches = runCatching {
            val salt = AuthPolicy.decode(storedSaltB64)
            val expected = AuthPolicy.decode(storedHashB64)
            AuthPolicy.verifySecret(AuthPolicy.normalizeRecoveryCode(recoveryCode), salt, expected)
        }.getOrDefault(false)

        if (!matches) {
            val attempts = prefs.getInt(KEY_FAILED_ATTEMPTS, 0) + 1
            val lockDurationMs = AuthPolicy.lockoutDurationMs(attempts)
            prefs.edit()
                .putInt(KEY_FAILED_ATTEMPTS, attempts)
                .putLong(KEY_LOCKOUT_UNTIL, if (lockDurationMs > 0L) nowMs + lockDurationMs else 0L)
                .commit()
            return DevAuthResult.Error("Invalid recovery code.")
        }

        val storedUser = prefs.getString(KEY_USERNAME, "").orEmpty()
        val newPwSalt = AuthPolicy.generateSalt()
        val newPwHash = AuthPolicy.hashSecret(newPassword, newPwSalt)
        val newRecoveryCode = AuthPolicy.generateRecoveryCode()
        val newRcSalt = AuthPolicy.generateSalt()
        val newRcHash = AuthPolicy.hashSecret(AuthPolicy.normalizeRecoveryCode(newRecoveryCode), newRcSalt)

        val saved = prefs.edit()
            .putString(KEY_PASSWORD_SALT, AuthPolicy.encode(newPwSalt))
            .putString(KEY_PASSWORD_HASH, AuthPolicy.encode(newPwHash))
            .putString(KEY_RECOVERY_SALT, AuthPolicy.encode(newRcSalt))
            .putString(KEY_RECOVERY_HASH, AuthPolicy.encode(newRcHash))
            .putInt(KEY_FAILED_ATTEMPTS, 0)
            .putLong(KEY_LOCKOUT_UNTIL, 0L)
            .commit()

        if (!saved) {
            return DevAuthResult.Error("Failed to update credential verifier.")
        }

        val session = AuthPolicy.createSession(storedUser, nowMs)
        activeSession = session
        return DevAuthResult.Authenticated(session = session, recoveryCodeOnce = newRecoveryCode)
    }

    fun logout() {
        activeSession = null
    }

    /**
     * Pure JVM-testable cryptographic & session policy utilities.
     */
    object AuthPolicy {
        const val PBKDF2_ITERATIONS = 120_000
        const val SALT_BYTES = 16
        const val HASH_BITS = 256
        const val IDLE_TIMEOUT_MS = 15L * 60L * 1000L // 15 minutes
        const val MAX_SESSION_MS = 60L * 60L * 1000L // 60 minutes absolute cap
        const val MAX_ATTEMPTS_BEFORE_LOCKOUT = 5

        private val random = SecureRandom()
        private const val RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

        fun generateSalt(): ByteArray = ByteArray(SALT_BYTES).also { random.nextBytes(it) }

        fun generateSessionToken(): String {
            val raw = ByteArray(32)
            random.nextBytes(raw)
            return encode(raw)
        }

        fun generateRecoveryCode(): String {
            val chars = CharArray(16) {
                RECOVERY_ALPHABET[random.nextInt(RECOVERY_ALPHABET.length)]
            }
            return chars.concatToString().chunked(4).joinToString("-")
        }

        fun normalizeRecoveryCode(raw: String): String =
            raw.uppercase().filter { it in RECOVERY_ALPHABET }

        fun validatePasswordStrength(password: String): String? {
            if (password.length < 8) return "Password must be at least 8 characters."
            if (password.length > 128) return "Password must be under 128 characters."
            val hasLetter = password.any { it.isLetter() }
            val hasDigitOrSymbol = password.any { it.isDigit() || !it.isLetterOrDigit() }
            if (!hasLetter || !hasDigitOrSymbol) {
                return "Password must include at least one letter and one number or symbol."
            }
            return null
        }

        fun hashSecret(secret: String, salt: ByteArray, iterations: Int = PBKDF2_ITERATIONS): ByteArray {
            val spec = PBEKeySpec(secret.toCharArray(), salt, iterations, HASH_BITS)
            return try {
                SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
            } finally {
                spec.clearPassword()
            }
        }

        fun verifySecret(secret: String, salt: ByteArray, expectedHash: ByteArray): Boolean {
            val candidate = hashSecret(secret, salt)
            return constantTimeEquals(candidate, expectedHash)
        }

        fun constantTimeEquals(a: ByteArray, b: ByteArray): Boolean = MessageDigest.isEqual(a, b)

        fun lockoutDurationMs(failedAttempts: Int): Long = when {
            failedAttempts < MAX_ATTEMPTS_BEFORE_LOCKOUT -> 0L
            failedAttempts < 8 -> 60_000L
            else -> 300_000L
        }

        fun createSession(username: String, nowMs: Long = System.currentTimeMillis()): DeveloperSession =
            DeveloperSession(
                username = username,
                token = generateSessionToken(),
                createdAtMs = nowMs,
                lastActivityMs = nowMs,
                expiresAtMs = nowMs + IDLE_TIMEOUT_MS
            )

        fun extendSession(session: DeveloperSession, nowMs: Long): DeveloperSession {
            val absoluteCap = session.createdAtMs + MAX_SESSION_MS
            val nextExpiry = (nowMs + IDLE_TIMEOUT_MS).coerceAtMost(absoluteCap)
            return session.copy(lastActivityMs = nowMs, expiresAtMs = nextExpiry)
        }

        fun isSessionExpired(session: DeveloperSession, nowMs: Long): Boolean {
            val idleExpired = nowMs >= session.expiresAtMs
            val absExpired = nowMs >= session.createdAtMs + MAX_SESSION_MS
            return idleExpired || absExpired
        }

        fun encode(bytes: ByteArray): String = Base64.getEncoder().encodeToString(bytes)
        fun decode(b64: String): ByteArray = Base64.getDecoder().decode(b64)
    }

    companion object {
        private const val PREFS_FILE = "jarvis_dev_auth"
        private const val KEY_USERNAME = "dev_username"
        private const val KEY_PASSWORD_SALT = "dev_pw_salt"
        private const val KEY_PASSWORD_HASH = "dev_pw_hash"
        private const val KEY_RECOVERY_SALT = "dev_rc_salt"
        private const val KEY_RECOVERY_HASH = "dev_rc_hash"
        private const val KEY_FAILED_ATTEMPTS = "dev_failed_attempts"
        private const val KEY_LOCKOUT_UNTIL = "dev_lockout_until"
    }
}
