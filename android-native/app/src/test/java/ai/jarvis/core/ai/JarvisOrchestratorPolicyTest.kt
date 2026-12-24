package ai.jarvis.core.ai

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Verifies strict product policy: AI photo and video generation requests must be blocked.
 * This test must not be deleted or weakened — it encodes JARVIS AI specification.
 */
class JarvisOrchestratorPolicyTest {

    @Test
    fun blocksAiPhotoAndVideoGenerationRequests() {
        val blockedPhrases = listOf(
            "generate an image of a cat",
            "create a photo of the city",
            "make a picture of mountains",
            "banao ek video reel",
            "generate video of sunset",
            "create AI video",
            "make me a photo",
            "Generate Image Please",
            "CREATE A VIDEO REEL",
            "draw a picture of iron man",
            "bana ek photo"
        )

        blockedPhrases.forEach { phrase ->
            val reply = JarvisOrchestrator.Policy.evaluateMediaGeneration(phrase)
            assertNotNull("Expected policy enforcement for: $phrase", reply)
            assertEquals(
                "Expected Policy Enforcement intent for: $phrase",
                "Policy Enforcement",
                reply!!.intent
            )
            assertTrue(
                "Reply must mention the restriction for: $phrase",
                reply.text.contains("photo", ignoreCase = true) ||
                    reply.text.contains("video", ignoreCase = true) ||
                    reply.text.contains("generation", ignoreCase = true) ||
                    reply.text.contains("support nahi", ignoreCase = true)
            )
        }
    }

    @Test
    fun allowsNormalChatWithoutMediaGeneration() {
        val allowed = listOf(
            "What is the weather like today?",
            "Tell me a joke",
            "Battery status kya hai?",
            "Change theme to midnight",
            "Remember that I like coffee",
            "Jarvis tum kaise ho?",
            "Explain quantum computing simply"
        )
        allowed.forEach { phrase ->
            val reply = JarvisOrchestrator.Policy.evaluateMediaGeneration(phrase)
            assertNull("Normal chat must not be blocked: $phrase", reply)
        }
    }
}
