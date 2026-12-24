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

/**
 * Reply returned by the orchestrator.
 * [intent] is used by the UI for logging, TTS decisions and diagnostics.
 */
data class OrchestratorReply(
    val text: String,
    val intent: String,
    val isError: Boolean = false
)

/**
 * Central brain of JARVIS AI.
 *
 * Design goals (Grok-inspired):
 * - Maximally helpful and truthful
 * - Natural Hindi / Hinglish / English switching
 * - Never invent capabilities the app does not have
 * - Strict product policy: no AI image or video generation
 * - Secure: API key only from Android Keystore via [KeyVault]
 * - Context-aware when history is supplied
 */
class JarvisOrchestrator(
    private val keyVault: KeyVault
) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    /**
     * Main entry point.
     *
     * @param userMessage      Latest user text
     * @param languagePref     "Auto" | "Hindi" | "Hinglish" | "English"
     * @param offlineOnly      When true, never call the network
     * @param conversationHistory Last N messages for context (role + content)
     */
    suspend fun respond(
        userMessage: String,
        languagePref: String = "Auto",
        offlineOnly: Boolean = false,
        conversationHistory: List<Pair<String, String>> = emptyList()
    ): OrchestratorReply = withContext(Dispatchers.IO) {

        val trimmed = userMessage.trim()
        if (trimmed.isEmpty()) {
            return@withContext OrchestratorReply(
                text = "Kuch to likho ya bolo — main sun raha hoon.",
                intent = "Empty Input"
            )
        }

        // ── 1. Hard product policy (never weakened) ──────────────────────────
        Policy.evaluateMediaGeneration(trimmed)?.let { return@withContext it }

        // ── 2. Offline mode ──────────────────────────────────────────────────
        if (offlineOnly) {
            return@withContext OrchestratorReply(
                text = buildString {
                    append("Offline mode on hai.\n\n")
                    append("Jo kaam abhi local ho sakte hain:\n")
                    append("• Theme change\n")
                    append("• Battery / storage / network status\n")
                    append("• Tasks & memory\n")
                    append("• Flashlight\n\n")
                    append("Cloud AI replies ke liye Offline mode band karke Gemini API key Settings mein daalo.")
                },
                intent = "Offline Mode"
            )
        }

        // ── 3. API key check ─────────────────────────────────────────────────
        val apiKey = keyVault.getGeminiApiKey()
        if (apiKey.isBlank()) {
            return@withContext OrchestratorReply(
                text = buildString {
                    append("Cloud AI ke liye Gemini API key chahiye.\n\n")
                    append("Settings → API Vault mein jaao aur apni key save karo.\n")
                    append("Key Android Keystore (AES-256-GCM) mein encrypted rahegi — main kabhi log nahi karta.\n\n")
                    append("Local tools (theme, battery, tasks, torch) bina key ke bhi chalenge.")
                },
                intent = "Setup Required"
            )
        }

        // ── 4. Build high-quality system instruction ─────────────────────────
        val systemPrompt = buildSystemPrompt(languagePref)

        // ── 5. Build contents with limited history ───────────────────────────
        val contents = JSONArray()
        // Keep last 12 turns max to stay within reasonable token budget
        conversationHistory.takeLast(12).forEach { (role, content) ->
            val geminiRole = if (role.equals("assistant", ignoreCase = true)) "model" else "user"
            contents.put(
                JSONObject()
                    .put("role", geminiRole)
                    .put("parts", JSONArray().put(JSONObject().put("text", content)))
            )
        }
        // Current user message
        contents.put(
            JSONObject()
                .put("role", "user")
                .put("parts", JSONArray().put(JSONObject().put("text", trimmed)))
        )

        val payload = JSONObject().apply {
            put("system_instruction", JSONObject().put(
                "parts", JSONArray().put(JSONObject().put("text", systemPrompt))
            ))
            put("contents", contents)
            put("generationConfig", JSONObject().apply {
                put("temperature", 0.75)
                put("topP", 0.9)
                put("maxOutputTokens", 2048)
            })
        }

        val request = Request.Builder()
            .url("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent")
            .addHeader("x-goog-api-key", apiKey)
            .addHeader("Content-Type", "application/json")
            .post(payload.toString().toRequestBody("application/json".toMediaType()))
            .build()

        // ── 6. Network call with proper error mapping ────────────────────────
        return@withContext runCatching {
            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()

                when {
                    response.code == 401 || response.code == 403 ->
                        OrchestratorReply(
                            text = "API key invalid ya expire ho gayi hai. Settings → API Vault mein nayi key daalo.",
                            intent = "Auth Error",
                            isError = true
                        )

                    response.code == 429 ->
                        OrchestratorReply(
                            text = "Rate limit hit ho gaya. Thodi der baad try karo, ya Gemini quota check karo.",
                            intent = "Rate Limited",
                            isError = true
                        )

                    response.code >= 500 ->
                        OrchestratorReply(
                            text = "Gemini server side issue (HTTP ${response.code}). Kuch seconds baad dobara try karo.",
                            intent = "Server Error",
                            isError = true
                        )

                    !response.isSuccessful ->
                        OrchestratorReply(
                            text = "Request fail hua (HTTP ${response.code}). Network aur key dono check karo.",
                            intent = "API Error",
                            isError = true
                        )

                    else -> {
                        val json = JSONObject(body)
                        val replyText = json
                            .optJSONArray("candidates")
                            ?.optJSONObject(0)
                            ?.optJSONObject("content")
                            ?.optJSONArray("parts")
                            ?.optJSONObject(0)
                            ?.optString("text")
                            ?.trim()
                            .orEmpty()

                        if (replyText.isBlank()) {
                            OrchestratorReply(
                                text = "Model ne khali jawab diya. Thoda alag tarike se sawal poochho.",
                                intent = "Empty Response",
                                isError = true
                            )
                        } else {
                            OrchestratorReply(
                                text = replyText,
                                intent = "AI Orchestration"
                            )
                        }
                    }
                }
            }
        }.getOrElse { throwable ->
            val msg = throwable.message?.lowercase().orEmpty()
            val userFacing = when {
                "timeout" in msg || "timed out" in msg ->
                    "Request timeout ho gaya. Internet slow ho sakta hai — thodi der baad try karo."
                "unable to resolve host" in msg || "unknownhost" in msg ->
                    "Internet connection nahi mil raha. Network check karo."
                else ->
                    "Network error: ${throwable.message ?: "Unknown problem"}"
            }
            OrchestratorReply(text = userFacing, intent = "Network Error", isError = true)
        }
    }

    private fun buildSystemPrompt(languagePref: String): String {
        val languageInstruction = when (languagePref.lowercase()) {
            "hindi" -> "Prefer pure Hindi (Devanagari) when the user writes in Hindi."
            "hinglish" -> "Prefer natural Hinglish (Hindi + English mix) — the way Indians actually speak."
            "english" -> "Prefer clear, natural English."
            else -> "Detect the user's language and reply in the same style (Hindi, Hinglish or English). Match their tone."
        }

        return """
You are JARVIS AI — built by Jishant Goswami in Rajasthan, India.

Personality & principles (inspired by the best modern assistants):
- Be maximally helpful and truthful. Prefer clarity over fluff.
- You can be witty and slightly irreverent when it fits, but never rude or condescending.
- Never invent capabilities this app does not have. If something is not possible, say so honestly.
- Never claim you performed an action (opened an app, changed a setting, sent a message) unless the app actually did it.
- You are not a generic chatbot. You are the user's personal Android assistant.

Hard product rules:
- You cannot generate AI images, photos, pictures, videos or reels. If asked, politely refuse and explain the limitation.
- Do not pretend to browse websites in real time or control the phone beyond what the app exposes.
- Do not store or request passwords, OTPs or sensitive credentials in chat.

Language:
$languageInstruction

Response style:
- Keep answers focused and useful. Use short paragraphs or bullet points when helpful.
- For technical or device questions, be precise.
- When the user speaks casually in Hinglish, reply the same way.
        """.trimIndent()
    }

    /**
     * Pure policy evaluation — unit-testable without Android Context or network.
     * Product rule: AI photo and video generation are permanently excluded.
     */
    object Policy {
        private val BLOCKED_MEDIA = Regex(
            """(generate|create|make|banao|bana|draw|paint).{0,40}(image|photo|picture|pic|video|reel|animation)""",
            setOf(RegexOption.IGNORE_CASE)
        )

        fun evaluateMediaGeneration(userMessage: String): OrchestratorReply? {
            if (BLOCKED_MEDIA.containsMatchIn(userMessage)) {
                return OrchestratorReply(
                    text = "JARVIS AI specification ke mutabik main AI photo generation aur AI video generation support nahi karta. Ye feature is app mein intentionally nahi hai.",
                    intent = "Policy Enforcement"
                )
            }
            return null
        }
    }
}
