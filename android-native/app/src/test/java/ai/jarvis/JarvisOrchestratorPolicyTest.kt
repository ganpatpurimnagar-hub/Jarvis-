package ai.jarvis

import ai.jarvis.core.ai.JarvisOrchestrator
import ai.jarvis.core.database.MessageEntity
import ai.jarvis.feature.voice.VoiceController
import android.speech.SpeechRecognizer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class JarvisOrchestratorPolicyTest {

    @Test
    fun blocksAiPhotoAndVideoGenerationRequests() {
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Generate an image of a sunset"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Please create a video reel"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Ek photo banao mere liye"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("AI tasveer bana do"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Ek photo banao mere liye"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Ek tasveer bana do"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("Photo generate karo"))
        assertTrue(JarvisOrchestrator.isBlockedMediaRequest("make a picture of a mountain"))
    }

    @Test
    fun allowsNormalAssistantRequests() {
        assertFalse(JarvisOrchestrator.isBlockedMediaRequest("Explain Kotlin Coroutines"))
        assertFalse(JarvisOrchestrator.isBlockedMediaRequest("Mere phone ki battery check karo"))
        assertFalse(JarvisOrchestrator.isBlockedMediaRequest("Theme change karke Desert Gold kar do"))
    }

    @Test
    fun retriesOnlyTransientHttpCodes() {
        assertTrue(JarvisOrchestrator.shouldRetryStatus(429))
        assertTrue(JarvisOrchestrator.shouldRetryStatus(500))
        assertTrue(JarvisOrchestrator.shouldRetryStatus(502))
        assertTrue(JarvisOrchestrator.shouldRetryStatus(503))
        assertTrue(JarvisOrchestrator.shouldRetryStatus(504))

        assertFalse(JarvisOrchestrator.shouldRetryStatus(400))
        assertFalse(JarvisOrchestrator.shouldRetryStatus(401))
        assertFalse(JarvisOrchestrator.shouldRetryStatus(403))
        assertFalse(JarvisOrchestrator.shouldRetryStatus(404))
    }

    @Test
    fun fallsBackModelOnlyOn404And503() {
        assertTrue(JarvisOrchestrator.shouldFallbackModel(404))
        assertTrue(JarvisOrchestrator.shouldFallbackModel(503))
        assertFalse(JarvisOrchestrator.shouldFallbackModel(401))
        assertFalse(JarvisOrchestrator.shouldFallbackModel(429))
    }

    @Test
    fun classifiesHttpErrorsClearly() {
        assertEquals("Auth Error", JarvisOrchestrator.classifyHttpError(401).intent)
        assertEquals("Auth Error", JarvisOrchestrator.classifyHttpError(403).intent)
        assertEquals("Rate Limit", JarvisOrchestrator.classifyHttpError(429).intent)
        assertEquals("Model Unavailable", JarvisOrchestrator.classifyHttpError(404).intent)
        assertEquals("Server Error", JarvisOrchestrator.classifyHttpError(502).intent)
        assertTrue(JarvisOrchestrator.classifyHttpError(400).isError)
    }

    @Test
    fun trimsHistoryAndFiltersBlankOrUnknownRoles() {
        val sample = (1..15).map { i ->
            MessageEntity(
                id = "m$i",
                role = if (i % 2 == 0) "assistant" else "user",
                content = "msg $i",
                intent = "test",
                timestamp = i.toLong()
            )
        } + listOf(
            MessageEntity("blank", "user", "   ", "test", 99L),
            MessageEntity("sys", "system", "ignored", "test", 100L)
        )

        val trimmed = JarvisOrchestrator.trimHistory(sample, maxMessages = 10)
        assertEquals(10, trimmed.size)
        assertEquals("m6", trimmed.first().id)
        assertEquals("m15", trimmed.last().id)
    }

    @Test
    fun extractsMultiPartGeminiReplyText() {
        val json = """
            {
              "candidates": [
                {
                  "content": {
                    "parts": [
                      { "text": "Namaste!" },
                      { "text": "Main JARVIS AI hoon." }
                    ]
                  }
                }
              ]
            }
        """.trimIndent()
        assertEquals("Namaste!\nMain JARVIS AI hoon.", JarvisOrchestrator.extractReplyText(json))
        assertEquals("", JarvisOrchestrator.extractReplyText("{not-json"))
        assertEquals("", JarvisOrchestrator.extractReplyText(""))
    }

    @Test
    fun voiceErrorsMapToReadableMessages() {
        assertTrue(VoiceController.humanReadableError(SpeechRecognizer.ERROR_NO_MATCH).contains("No speech"))
        assertTrue(VoiceController.humanReadableError(SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS).contains("permission"))
        assertTrue(VoiceController.humanReadableError(SpeechRecognizer.ERROR_RECOGNIZER_BUSY).contains("busy"))
    }
}
