package ai.jarvis.developer

import ai.jarvis.core.ai.JarvisOrchestrator
import ai.jarvis.core.database.MessageEntity

data class PendingCodeChange(
    val relativePath: String,
    val oldContent: String,
    val newContent: String,
    val unifiedDiff: String,
    val summary: String
)

data class DevCommandOutcome(
    val output: String,
    val actionLabel: String,
    val pendingChange: PendingCodeChange? = null,
    val isError: Boolean = false
)

/**
 * Authorized Developer Mode command engine.
 * - Local audit/file/search/report commands run 100% offline.
 * - AI-assisted code modifications NEVER auto-write silently: they return a reviewable
 *   unified diff ([PendingCodeChange]) that requires explicit developer approval.
 */
class DeveloperCodeAssistant(
    private val workspace: DeveloperWorkspace,
    private val orchestrator: JarvisOrchestrator
) {
    suspend fun executeCommand(
        rawCommand: String,
        selectedFilePath: String?,
        languagePref: String,
        offlineOnly: Boolean
    ): DevCommandOutcome {
        val cmd = rawCommand.trim()
        val lower = cmd.lowercase()
        if (cmd.isEmpty()) {
            return DevCommandOutcome("Enter a developer command.", "Idle")
        }

        // Instant local developer commands (work offline, never touch network)
        when {
            lower == "scan" || lower.contains("scan the entire") || lower.contains("security audit") || lower.contains("audit app") -> {
                val report = DeveloperStaticScanner.scan(workspace)
                return DevCommandOutcome(report.toMarkdownReport(), "Static Scan")
            }

            lower.contains("manifest") || lower.contains("permission") -> {
                val report = DeveloperStaticScanner.scan(workspace)
                val out = if (report.permissions.isEmpty()) {
                    "No AndroidManifest.xml permissions found in workspace. Pull `android-native/app/src/main/AndroidManifest.xml` from GitHub tab to inspect the live repo manifest."
                } else {
                    "AndroidManifest Permissions (${report.permissions.size}):\n" +
                        report.permissions.joinToString("\n") { "• $it" }
                }
                return DevCommandOutcome(out, "Manifest Check")
            }

            lower.contains("gradle") || lower.contains("dependenc") -> {
                val report = DeveloperStaticScanner.scan(workspace)
                val out = if (report.dependencies.isEmpty()) {
                    "No Gradle dependency lines found in workspace yet. Pull `android-native/app/build.gradle.kts` from the GitHub tab to inspect dependencies."
                } else {
                    "Gradle Dependencies (${report.dependencies.size}):\n" +
                        report.dependencies.joinToString("\n") { "• $it" }
                }
                return DevCommandOutcome(out, "Gradle Review")
            }

            lower.startsWith("search ") -> {
                val q = cmd.substringAfter(" ").trim()
                val hits = workspace.search(q)
                val out = if (hits.isEmpty()) {
                    "No matches for '$q' across workspace."
                } else {
                    "Search hits for '$q' (${hits.size}):\n" +
                        hits.take(30).joinToString("\n") { "• ${it.relativePath}:${it.lineNumber} — ${it.linePreview}" }
                }
                return DevCommandOutcome(out, "Workspace Search")
            }

            lower.startsWith("inspect ") || lower.startsWith("open ") -> {
                val path = cmd.substringAfter(" ").trim()
                return when (val read = workspace.readFile(path)) {
                    is WorkspaceResult.Ok -> DevCommandOutcome("File: $path (${read.value.lines().size} lines)\n\n${read.value.take(6000)}", "File Inspection")
                    is WorkspaceResult.Err -> DevCommandOutcome(read.message, "File Error", isError = true)
                }
            }

            lower.contains("report") -> {
                val report = DeveloperStaticScanner.scan(workspace)
                return DevCommandOutcome(report.toMarkdownReport(), "Technical Report")
            }

            lower.contains("build apk") || lower.contains("run unit test") || lower.contains("run android lint") || lower == "test" -> {
                val report = DeveloperStaticScanner.scan(workspace)
                val text = buildString {
                    appendLine("Local Static Checks Executed:")
                    appendLine("• Files scanned: ${report.filesScanned}")
                    appendLine("• Critical findings: ${report.criticalCount}")
                    appendLine("• Warnings: ${report.warningCount}")
                    appendLine()
                    appendLine("Honest Build Status:")
                    appendLine("On-device Gradle (`testDebugUnitTest`, `lintDebug`, `assembleDebug`) cannot execute inside Android runtime without JDK 17 + Android SDK.")
                    appendLine("Open the **GitHub** tab -> **Actions Runs** to monitor real cloud APK builds and verify artifacts.")
                }.trimEnd()
                return DevCommandOutcome(text, "Verification Status")
            }
        }

        // AI-powered code explanation or proposed diff (never auto-applies silently!)
        val fileContext = if (!selectedFilePath.isNullOrBlank()) {
            when (val r = workspace.readFile(selectedFilePath)) {
                is WorkspaceResult.Ok -> "SELECTED FILE ($selectedFilePath):\n```\n${r.value.take(12000)}\n```"
                is WorkspaceResult.Err -> "SELECTED FILE ($selectedFilePath) unreadable: ${r.message}"
            }
        } else {
            val filesList = workspace.listAllFiles().take(40).joinToString("\n")
            "WORKSPACE FILES:\n$filesList"
        }

        val devPrompt = """
            [DEVELOPER MODE — AUTHORIZED REQUEST]
            Instruction: $cmd

            $fileContext

            RULES:
            1. Explain clearly what needs to change, affected components, and compatibility notes.
            2. Never fabricate build/test success or claim you already wrote files.
            3. If proposing a complete updated version of the selected file (${selectedFilePath ?: "none"}), include it at the VERY END inside:
            <<<PROPOSED_FILE>>>
            (full updated file content)
            <<<END_PROPOSED_FILE>>>
            Only emit <<<PROPOSED_FILE>>> when the user asked to modify/fix/create code for a specific file.
        """.trimIndent()

        val reply = orchestrator.respond(
            userMessage = devPrompt,
            languagePref = languagePref,
            offlineOnly = offlineOnly,
            history = emptyList<MessageEntity>()
        )

        val (cleanExplanation, proposedContent) = extractProposedFile(reply.text)
        val pendingChange = if (proposedContent != null && !selectedFilePath.isNullOrBlank()) {
            val oldText = (workspace.readFile(selectedFilePath) as? WorkspaceResult.Ok)?.value.orEmpty()
            PendingCodeChange(
                relativePath = selectedFilePath,
                oldContent = oldText,
                newContent = proposedContent,
                unifiedDiff = DeveloperWorkspace.computeUnifiedDiff(oldText, proposedContent, selectedFilePath),
                summary = cmd.take(120)
            )
        } else null

        return DevCommandOutcome(
            output = cleanExplanation.ifBlank { reply.text },
            actionLabel = if (pendingChange != null) "Diff Ready (Approval Needed)" else reply.intent,
            pendingChange = pendingChange,
            isError = reply.isError
        )
    }

    companion object {
        const val START_TAG = "<<<PROPOSED_FILE>>>"
        const val END_TAG = "<<<END_PROPOSED_FILE>>>"

        fun extractProposedFile(raw: String): Pair<String, String?> {
            val start = raw.indexOf(START_TAG)
            val end = raw.indexOf(END_TAG)
            if (start == -1 || end == -1 || end <= start) {
                return raw.trim() to null
            }
            val clean = (raw.substring(0, start) + raw.substring(end + END_TAG.length)).trim()
            val code = raw.substring(start + START_TAG.length, end).trim()
            return clean to code.ifBlank { null }
        }
    }
}
