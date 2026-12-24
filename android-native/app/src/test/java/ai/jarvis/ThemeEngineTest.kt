package ai.jarvis

import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.designsystem.isValidThemeHex
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeEngineTest {

    @Test
    fun allContainsExactlyTwentyDistinctThemes() {
        val all = JarvisThemes.all
        assertEquals(20, all.size)
        assertEquals(20, all.map { it.id }.toSet().size)
        assertEquals("JARVIS Ultra Pro Max", all.first().name)
        assertEquals((1..20).toList(), all.map { it.number })
    }

    @Test
    fun desertGoldCarriesRajasthanIdentity() {
        val desertGold = JarvisThemes.find("desert-gold")
        assertNotNull(desertGold)
        assertEquals("Desert Gold", desertGold?.name)
        assertEquals("Made in Rajasthan, India", desertGold?.regionBadge)
    }

    @Test
    fun findMatchesByIdNameAndSentence() {
        assertEquals("matrix-terminal", JarvisThemes.find("matrix-terminal")?.id)
        assertEquals("midnight-black", JarvisThemes.find("Midnight Black")?.id)
        assertEquals("desert-gold", JarvisThemes.find("Theme change karke Desert Gold kar do")?.id)
        assertNull(JarvisThemes.find("non-existent-theme-xyz"))
    }

    @Test
    fun validatesThemeStudioHexColors() {
        assertTrue(isValidThemeHex("#3B82F6"))
        assertTrue(isValidThemeHex("AARRGGBB"))
        assertTrue(isValidThemeHex("#803B82F6"))
        assertTrue(!isValidThemeHex("#12AB"))
        assertTrue(!isValidThemeHex("not-a-colour"))
    }

    @Test
    fun allThemesHaveValidCornerRadiusAndNonBlankMetadata() {
        JarvisThemes.all.forEach { theme ->
            assertTrue("Theme ${theme.id} has blank name", theme.name.isNotBlank())
            assertTrue("Theme ${theme.id} has blank tagline", theme.tagline.isNotBlank())
            assertTrue("Theme ${theme.id} corner radius out of range", theme.cornerRadiusDp in 2..24)
        }
    }
}
