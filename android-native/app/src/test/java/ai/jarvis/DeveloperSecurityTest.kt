package ai.jarvis

import ai.jarvis.developer.AuditSeverity
import ai.jarvis.developer.DeveloperAuthManager.AuthPolicy
import ai.jarvis.developer.DeveloperCodeAssistant
import ai.jarvis.developer.DeveloperGitHubClient
import ai.jarvis.developer.DeveloperStaticScanner
import ai.jarvis.developer.DeveloperWorkspace
import ai.jarvis.developer.WorkspaceResult
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class DeveloperSecurityTest {

    @Test
    fun pbkdf2HashesAndVerifiesWithoutPlaintextMatch() {
        val salt = AuthPolicy.generateSalt()
        val hash = AuthPolicy.hashSecret("Jarvis#2026", salt)
        assertTrue(AuthPolicy.verifySecret("Jarvis#2026", salt, hash))
        assertFalse(AuthPolicy.verifySecret("Wrong#2026", salt, hash))
        val otherSalt = AuthPolicy.generateSalt()
        assertNotEquals(AuthPolicy.encode(hash), AuthPolicy.encode(AuthPolicy.hashSecret("Jarvis#2026", otherSalt)))
    }

    @Test
    fun enforcesPasswordStrengthPolicy() {
        assertNotNull(AuthPolicy.validatePasswordStrength("short1"))
        assertNotNull(AuthPolicy.validatePasswordStrength("onlyletters"))
        assertNotNull(AuthPolicy.validatePasswordStrength("123456789"))
        assertNull(AuthPolicy.validatePasswordStrength("StrongPass9"))
    }

    @Test
    fun recoveryCodeFormatAndNormalizationWork() {
        val code = AuthPolicy.generateRecoveryCode()
        assertEquals(19, code.length) // XXXX-XXXX-XXXX-XXXX
        assertEquals(16, AuthPolicy.normalizeRecoveryCode(code).length)
        assertEquals(
            AuthPolicy.normalizeRecoveryCode(code),
            AuthPolicy.normalizeRecoveryCode(code.lowercase().replace("-", " "))
        )
    }

    @Test
    fun lockoutAndSessionExpiryEnforceBounds() {
        assertEquals(0L, AuthPolicy.lockoutDurationMs(4))
        assertEquals(60_000L, AuthPolicy.lockoutDurationMs(5))
        assertEquals(300_000L, AuthPolicy.lockoutDurationMs(8))

        val s = AuthPolicy.createSession("jishant", nowMs = 1_000L)
        assertFalse(AuthPolicy.isSessionExpired(s, 1_000L + 10_000L))
        assertTrue(AuthPolicy.isSessionExpired(s, 1_000L + AuthPolicy.IDLE_TIMEOUT_MS + 1L))

        val extended = AuthPolicy.extendSession(s, 1_000L + AuthPolicy.MAX_SESSION_MS - 5_000L)
        assertTrue(extended.expiresAtMs <= s.createdAtMs + AuthPolicy.MAX_SESSION_MS)
    }

    @Test
    fun workspaceBlocksPathTraversalAndSupportsUndoRestore() {
        val root = Files.createTempDirectory("jarvis-ws-").toFile()
        val history = Files.createTempDirectory("jarvis-hist-").toFile()
        try {
            val ws = DeveloperWorkspace(root, history)

            // Traversal must be rejected
            assertTrue(ws.readFile("../secret.txt") is WorkspaceResult.Err)
            assertTrue(ws.createFile("../../evil.kt", "bad") is WorkspaceResult.Err)
            assertTrue(ws.createFile("bad\u0000name.kt", "x") is WorkspaceResult.Err)

            // Real CRUD + undo snapshot
            assertTrue(ws.createFile("app/Sample.kt", "val v = 1") is WorkspaceResult.Ok)
            assertTrue(ws.writeFile("app/Sample.kt", "val v = 2", saveSnapshot = true) is WorkspaceResult.Ok)
            assertEquals("val v = 2", (ws.readFile("app/Sample.kt") as WorkspaceResult.Ok).value)

            val hits = ws.search("val v")
            assertEquals(1, hits.size)
            assertEquals("app/Sample.kt", hits.first().relativePath)

            val restored = ws.restorePreviousVersion("app/Sample.kt")
            assertTrue(restored is WorkspaceResult.Ok)
            assertEquals("val v = 1", (restored as WorkspaceResult.Ok).value)

            assertTrue(ws.rename("app/Sample.kt", "Renamed.kt") is WorkspaceResult.Ok)
            assertTrue(ws.delete("app/Renamed.kt") is WorkspaceResult.Ok)
            assertTrue(ws.listAllFiles().isEmpty())
        } finally {
            root.deleteRecursively()
            history.deleteRecursively()
        }
    }

    @Test
    fun unifiedDiffHighlightsAddedAndRemovedLines() {
        val diff = DeveloperWorkspace.computeUnifiedDiff("lineA\nlineB", "lineA\nlineC", "Demo.kt")
        assertTrue(diff.contains("- lineB"))
        assertTrue(diff.contains("+ lineC"))
        assertEquals("No differences found in Demo.kt.", DeveloperWorkspace.computeUnifiedDiff("same", "same", "Demo.kt"))
    }

    @Test
    fun staticScannerDetectsRisksAndParsesManifestAndGradle() {
        val root = Files.createTempDirectory("jarvis-scan-").toFile()
        val history = Files.createTempDirectory("jarvis-scan-hist-").toFile()
        try {
            val ws = DeveloperWorkspace(root, history)
            ws.createFile(
                "app/src/main/AndroidManifest.xml",
                """
                <manifest xmlns:android="http://schemas.android.com/apk/res/android">
                    <uses-permission android:name="android.permission.INTERNET" />
                    <application android:usesCleartextTraffic="true" android:allowBackup="true" />
                </manifest>
                """.trimIndent()
            )
            ws.createFile(
                "app/build.gradle.kts",
                """
                dependencies {
                    implementation("androidx.security:security-crypto:1.1.0-alpha06")
                }
                """.trimIndent()
            )
            ws.createFile(
                "app/Bad.kt",
                "val fakeKey = \"ghp_" + "A".repeat(25) + "\""
            )

            val report = DeveloperStaticScanner.scan(ws)
            assertEquals(3, report.filesScanned)
            assertTrue(report.criticalCount >= 1)
            assertTrue(report.findings.any { it.severity == AuditSeverity.CRITICAL && it.rule == "Hardcoded API Key" })
            assertTrue(report.findings.any { it.rule == "Cleartext Traffic Enabled" })
            assertTrue(report.permissions.contains("android.permission.INTERNET"))
            assertTrue(report.dependencies.any { it.contains("security-crypto") })
        } finally {
            root.deleteRecursively()
            history.deleteRecursively()
        }
    }

    @Test
    fun githubGuardsMainBranchAndValidatesOwnerRepo() {
        assertNotNull(DeveloperGitHubClient.sanitizeOwnerRepo("ganpatpurimnagar-hub", "Jarvis"))
        assertNull(DeveloperGitHubClient.sanitizeOwnerRepo("../evil", "Jarvis"))
        assertTrue(DeveloperGitHubClient.isProtectedMainBranch("main"))
        assertTrue(DeveloperGitHubClient.isProtectedMainBranch("MASTER"))
        assertFalse(DeveloperGitHubClient.isProtectedMainBranch("dept/developer-mode"))
        assertTrue(DeveloperGitHubClient.classifyStatus(409).contains("Conflict"))
    }

    @Test
    fun codeAssistantExtractsProposedFileCleanly() {
        val raw = """
            I updated the helper method.
            ${DeveloperCodeAssistant.START_TAG}
            fun hello() = "JARVIS AI"
            ${DeveloperCodeAssistant.END_TAG}
        """.trimIndent()
        val (explanation, proposed) = DeveloperCodeAssistant.extractProposedFile(raw)
        assertEquals("I updated the helper method.", explanation)
        assertEquals("fun hello() = \"JARVIS AI\"", proposed)
    }
}
