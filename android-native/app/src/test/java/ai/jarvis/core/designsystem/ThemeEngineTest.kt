package ai.jarvis.core.designsystem

import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Test

class ThemeEngineTest {

    @Test
    fun themeIdsAreUnique() {
        val ids = JarvisThemes.all.map { it.id }
        assertEquals("Theme IDs must be unique", ids.size, ids.toSet().size)
    }

    @Test
    fun everyThemeCanBeFoundByIdAndName() {
        JarvisThemes.all.forEach { theme ->
            assertSame("Theme lookup by id failed for ${theme.id}", theme, JarvisThemes.find(theme.id))
            assertSame("Theme lookup by name failed for ${theme.name}", theme, JarvisThemes.find(theme.name))
        }
    }
}
