package ai.jarvis.core.ai

import ai.jarvis.core.security.KeyVault
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class OrchestratorReply(
    val text: String,
    val intent: String
)

/**
 * Pure Kotlin central JARVIS AI orchestrator.
 * Reads user-supplied Gemini API key securely from Android Keystore (KeyVault).
 * Strictly enforces: no AI photo/video generation, no fake actions.
 */
class JarvisOrchestrator(
    private val keyVault: KeyVault
) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    suspend fun respond(
        userMessage: String,
        languagePref: String,
        offlineOnly: Boolean
    ): OrchestratorReply = withContext(Dispatchers.IO) {
        // Policy exclusion first — pure function, no side effects
        val policyBlock = Policy.evaluateMediaGeneration(userMessage)
        if (policyBlock != null) {
            return@withContext policyBlock
        }

        if (offlineOnly) {
            return@withContext OrchestratorReply(
                text = "Offline-only mode chalu hai. Local commands (theme change, battery/storage check, memory, tasks) offline kaam karte hain.",
                intent = "Offline Mode"
            )
        }

        val apiKey = keyVault.getGeminiApiKey()
        if (apiKey.isBlank()) {
            return@withContext OrchestratorReply(
                text = "Cloud AI replies ke liye Settings -> API Vault mein apni Gemini API key save karein (AES-256 Android Keystore mein encrypted rahegi). Local tools bina key ke bhi kaam karte hain.",
                intent = "Setup Required"
            )
        }

        val systemPrompt = """
            You are JARVIS AI — created by Jishant Goswami (Made in Rajasthan, India).
            Always use the exact official name JARVIS AI.
            Match user language naturally (Hindi, Hinglish, or English; preference: $languagePref).
            Never generate AI photos or videos. Never claim fake actions, builds, or website visits.
        """.trimIndent()

        val payload = JSONObject().apply {
            put("system_instruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", systemPrompt))))
            put("contents", JSONArray().put(JSONObject().put("parts", JSONArray().put(JSONObject().put("text", userMessage)))))
        }

        val request = Request.Builder()
            .url("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent")
            .addHeader("x-goog-api-key", apiKey)
            .post(payload.toString().toRequestBody("application/json".toMediaType()))
            .build()

        runCatching {
            client.newCall(request).execute().use { res ->
                val body = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    return@withContext OrchestratorReply(
                        text = "AI request failed (HTTP ${res.code}). Apni API key aur network check karein.",
                        intent = "API Error"
                    )
                }
                val json = JSONObject(body)
                val replyText = json
                    .optJSONArray("candidates")
                    ?.optJSONObject(0)
                    ?.optJSONObject("content")
                    ?.optJSONArray("parts")
                    ?.optJSONObject(0)
                    ?.optString("text")
                    .orEmpty()

                if (replyText.isBlank()) {
                    OrchestratorReply("AI ne khali jawab diya. Kripya dobara koshish karein.", "Empty Response")
                } else {
                    OrchestratorReply(replyText, "AI Orchestration")
                }
            }
        }.getOrElse { err ->
            OrchestratorReply("Network error: ${err.message ?: "Unable to connect"}", "Network Error")
        }
    }

    /**
     * Pure policy evaluation — unit-testable without Android Context or network.
     * Product rule: AI photo and video generation are permanently excluded.
     */
    object Policy {
        private val BLOCKED_MEDIA = Regex(
            "(generate|create|make|banao).*(image|photo|picture|video|reel)",
            RegexOption.IGNORE_CASE
        )

        fun evaluateMediaGeneration(userMessage: String): OrchestratorReply? {
            if (BLOCKED_MEDIA.containsMatchIn(userMessage)) {
                return OrchestratorReply(
                    text = "JARVIS AI specification ke mutabik AI photo generation aur AI video generation is app mein shamil nahi hain.",
                    intent = "Policy Enforcement"
                )
            }
            return null
        }
    }
}
