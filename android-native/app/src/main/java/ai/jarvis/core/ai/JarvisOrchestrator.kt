package ai.jarvis.core.ai

import ai.jarvis.core.database.MessageEntity
import ai.jarvis.core.security.KeyVault
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

data class OrchestratorReply(
    val text: String,
    val intent: String,
    val isError: Boolean = false
)

/**
 * Pure Kotlin central JARVIS AI orchestrator.
 * - Reads user-supplied Gemini API key securely from Android Keystore (KeyVault).
 * - Supports multi-turn history, real coroutine cancellation, offline check,
 *   bounded exponential-backoff retry, and model fallback on 404/503.
 * - Strictly enforces: no AI photo/video generation, no fake actions, no key logging.
 */
class JarvisOrchestrator(
    private val keyVault: KeyVault,
    private val isOnlineProvider: () -> Boolean = { true },
    private val client: OkHttpClient = defaultClient()
) {
    suspend fun respond(
        userMessage: String,
        languagePref: String,
        offlineOnly: Boolean,
        history: List<MessageEntity> = emptyList()
    ): OrchestratorReply = withContext(Dispatchers.IO) {
        if (isBlockedMediaRequest(userMessage)) {
            return@withContext OrchestratorReply(
                text = "JARVIS AI specification ke mutabik AI photo generation aur AI video generation is app mein shamil nahi hain.",
                intent = "Policy Enforcement"
            )
        }

        if (offlineOnly) {
            return@withContext OrchestratorReply(
                text = "Offline-only mode chalu hai. Local commands (theme change, battery/storage check, memory, tasks) offline kaam karte hain.",
                intent = "Offline Mode"
            )
        }

        if (!isOnlineProvider()) {
            return@withContext OrchestratorReply(
                text = "Internet connection nahi mil raha hai. Offline local tools (theme switch, battery/storage, tasks, memories) abhi bhi kaam karte hain.",
                intent = "Offline",
                isError = true
            )
        }

        val apiKey = keyVault.getGeminiApiKey()
        if (apiKey.isBlank()) {
            val vaultIssue = keyVault.lastError
            val note = if (!vaultIssue.isNullOrBlank()) "\n\nNote: $vaultIssue" else ""
            return@withContext OrchestratorReply(
                text = "Cloud AI replies ke liye Settings -> API Key Vault mein apni Gemini API key save karein (AES-256 Android Keystore mein encrypted rahegi). Local tools bina key ke bhi kaam karte hain.$note",
                intent = "Setup Required"
            )
        }

        val payloadJson = buildPayload(
            userMessage = userMessage,
            languagePref = languagePref,
            history = trimHistory(history, maxMessages = MAX_HISTORY_MESSAGES)
        )

        var lastReply: OrchestratorReply? = null

        for (model in MODEL_FALLBACK_ORDER) {
            var attempt = 0
            while (attempt <= MAX_RETRIES) {
                try {
                    val request = Request.Builder()
                        .url("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent")
                        .addHeader("x-goog-api-key", apiKey)
                        .post(payloadJson.toRequestBody(JSON_MEDIA_TYPE))
                        .build()

                    val (code, body) = executeCancellable(request)

                    if (code in 200..299) {
                        val replyText = extractReplyText(body)
                        return@withContext if (replyText.isBlank()) {
                            OrchestratorReply(
                                text = "AI ne khali jawab diya. Kripya apna sawal thoda alag tareeke se poochein.",
                                intent = "Empty Response",
                                isError = true
                            )
                        } else {
                            OrchestratorReply(
                                text = replyText,
                                intent = if (model == MODEL_FALLBACK_ORDER.first()) "AI Orchestration" else "AI Orchestration (Fallback)"
                            )
                        }
                    }

                    lastReply = classifyHttpError(code)

                    // Retry transient server/rate-limit errors with bounded backoff
                    if (shouldRetryStatus(code) && attempt < MAX_RETRIES) {
                        attempt++
                        delay(RETRY_BASE_DELAY_MS * attempt)
                        continue
                    }

                    // Fall back to next model only when model is unavailable (404/503)
                    if (shouldFallbackModel(code)) {
                        break
                    }

                    // Non-retryable client error (e.g., 400/401/403) — stop immediately
                    return@withContext lastReply
                } catch (ce: CancellationException) {
                    throw ce
                } catch (_: UnknownHostException) {
                    return@withContext OrchestratorReply(
                        text = "Server tak connect nahi ho paya (offline ya DNS error). Internet connection check karein.",
                        intent = "Offline",
                        isError = true
                    )
                } catch (_: SocketTimeoutException) {
                    lastReply = OrchestratorReply(
                        text = "AI response timeout ho gaya. Network slow lag raha hai — dobara koshish karein.",
                        intent = "Timeout",
                        isError = true
                    )
                    if (attempt < MAX_RETRIES) {
                        attempt++
                        delay(RETRY_BASE_DELAY_MS * attempt)
                        continue
                    }
                    return@withContext lastReply
                } catch (io: IOException) {
                    lastReply = OrchestratorReply(
                        text = "Network error: ${io.javaClass.simpleName}. Internet check karke retry karein.",
                        intent = "Network Error",
                        isError = true
                    )
                    if (attempt < MAX_RETRIES) {
                        attempt++
                        delay(RETRY_BASE_DELAY_MS * attempt)
                        continue
                    }
                    return@withContext lastReply
                } catch (err: Exception) {
                    return@withContext OrchestratorReply(
                        text = "AI request process nahi ho payi (${err.javaClass.simpleName}).",
                        intent = "Unexpected Error",
                        isError = true
                    )
                }
            }
        }

        lastReply ?: OrchestratorReply(
            text = "AI service abhi uplabdh nahi hai. Kripya kuch der baad retry karein.",
            intent = "Service Unavailable",
            isError = true
        )
    }

    private suspend fun executeCancellable(request: Request): Pair<Int, String> =
        suspendCancellableCoroutine { cont ->
            val call = client.newCall(request)
            cont.invokeOnCancellation { call.cancel() }
            call.enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    if (cont.isCancelled) return
                    cont.resumeWithException(e)
                }

                override fun onResponse(call: Call, response: Response) {
                    response.use { res ->
                        val body = runCatching { res.body?.string().orEmpty() }.getOrDefault("")
                        if (!cont.isCancelled) {
                            cont.resume(res.code to body)
                        }
                    }
                }
            })
        }

    private fun buildPayload(
        userMessage: String,
        languagePref: String,
        history: List<MessageEntity>
    ): String {
        val systemPrompt = """
            You are JARVIS AI — created by Jishant Goswami (Made in Rajasthan, India).
            Always use the exact official name JARVIS AI.
            Match user language naturally (Hindi, Hinglish, or English; preference: $languagePref).
            Never generate AI photos or videos. Never claim fake actions, builds, or website visits.
        """.trimIndent()

        val contents = JSONArray()
        history.forEach { msg ->
            if (msg.content.isBlank()) return@forEach
            val role = if (msg.role == "user") "user" else "model"
            contents.put(
                JSONObject()
                    .put("role", role)
                    .put("parts", JSONArray().put(JSONObject().put("text", msg.content.take(MAX_TURN_CHARS))))
            )
        }
        // Avoid duplicating the current user message if already persisted before calling respond()
        val lastHistory = history.lastOrNull()
        if (lastHistory == null || lastHistory.role != "user" || lastHistory.content.trim() != userMessage.trim()) {
            contents.put(
                JSONObject()
                    .put("role", "user")
                    .put("parts", JSONArray().put(JSONObject().put("text", userMessage.take(MAX_TURN_CHARS))))
            )
        }

        return JSONObject().apply {
            put(
                "system_instruction",
                JSONObject().put("parts", JSONArray().put(JSONObject().put("text", systemPrompt)))
            )
            put("contents", contents)
        }.toString()
    }

    companion object {
        private val JSON_MEDIA_TYPE = "application/json".toMediaType()
        private const val MAX_HISTORY_MESSAGES = 10
        private const val MAX_TURN_CHARS = 2500
        private const val MAX_RETRIES = 2
        private const val RETRY_BASE_DELAY_MS = 700L

        val MODEL_FALLBACK_ORDER: List<String> = listOf(
            "gemini-2.5-flash",
            "gemini-2.0-flash"
        )

        // Match action-first English and noun-first Hindi/Hinglish requests.
        private val BLOCKED_MEDIA_ACTION_FIRST = Regex(
            """\b(generate|create|make|draw|banao|banado|bana\s*do)\b.{0,40}\b(image|photo|picture|pic|video|reel|tasveer|chitra)\b"""
        )
        private val BLOCKED_MEDIA_NOUN_FIRST = Regex(
            """\b(image|photo|picture|pic|video|reel|tasveer|chitra)\b.{0,40}\b(generate|create|make|draw|banao|banado|bana\s*do)\b"""
        )

        fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(45, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .retryOnConnectionFailure(false) // Handled explicitly with bounded backoff above
            .build()

        fun isBlockedMediaRequest(message: String): Boolean {
            val lower = message.trim().lowercase()
            return BLOCKED_MEDIA_ACTION_FIRST.containsMatchIn(lower) ||
                BLOCKED_MEDIA_NOUN_FIRST.containsMatchIn(lower)
        }

        fun shouldRetryStatus(code: Int): Boolean =
            code == 429 || code == 500 || code == 502 || code == 503 || code == 504

        fun shouldFallbackModel(code: Int): Boolean =
            code == 404 || code == 503

        fun classifyHttpError(code: Int): OrchestratorReply = when (code) {
            400 -> OrchestratorReply(
                text = "API request invalid (HTTP 400). Settings -> API Key Vault mein apni key verify karein.",
                intent = "API Error",
                isError = true
            )
            401, 403 -> OrchestratorReply(
                text = "API key rejected ya unauthorized (HTTP $code). Settings -> API Key Vault mein valid Gemini API key save karein.",
                intent = "Auth Error",
                isError = true
            )
            404 -> OrchestratorReply(
                text = "Requested AI model uplabdh nahi tha (HTTP 404).",
                intent = "Model Unavailable",
                isError = true
            )
            429 -> OrchestratorReply(
                text = "API rate limit ya quota exceed ho gaya (HTTP 429). Kuch seconds baad retry karein.",
                intent = "Rate Limit",
                isError = true
            )
            in 500..599 -> OrchestratorReply(
                text = "AI server temporary error (HTTP $code). Thodi der baad koshish karein.",
                intent = "Server Error",
                isError = true
            )
            else -> OrchestratorReply(
                text = "AI request failed (HTTP $code). Network aur API key check karein.",
                intent = "API Error",
                isError = true
            )
        }

        fun trimHistory(messages: List<MessageEntity>, maxMessages: Int = MAX_HISTORY_MESSAGES): List<MessageEntity> {
            if (maxMessages <= 0) return emptyList()
            val cleaned = messages.filter {
                (it.role == "user" || it.role == "assistant") && it.content.isNotBlank()
            }
            return if (cleaned.size <= maxMessages) cleaned else cleaned.takeLast(maxMessages)
        }

        fun extractReplyText(jsonBody: String): String {
            if (jsonBody.isBlank()) return ""
            return runCatching {
                val json = JSONObject(jsonBody)
                val parts = json
                    .optJSONArray("candidates")
                    ?.optJSONObject(0)
                    ?.optJSONObject("content")
                    ?.optJSONArray("parts") ?: return ""
                val out = StringBuilder()
                for (i in 0 until parts.length()) {
                    val t = parts.optJSONObject(i)?.optString("text").orEmpty()
                    if (t.isNotBlank()) {
                        if (out.isNotEmpty()) out.append('\n')
                        out.append(t)
                    }
                }
                out.toString().trim()
            }.getOrDefault("")
        }
    }
}
