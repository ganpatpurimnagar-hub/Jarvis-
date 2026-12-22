package ai.jarvis.developer

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class AuditSeverity {
    CRITICAL,
    WARNING,
    INFO
}

data class StaticAuditFinding(
    val severity: AuditSeverity,
    val rule: String,
    val filePath: String,
    val lineNumber: Int,
    val message: String
)

data class StaticAuditReport(
    val filesScanned: Int,
    val findings: List<StaticAuditFinding>,
    val permissions: List<String>,
    val dependencies: List<String>,
    val generatedAtMs: Long = System.currentTimeMillis()
) {
    val criticalCount: Int get() = findings.count { it.severity == AuditSeverity.CRITICAL }
    val warningCount: Int get() = findings.count { it.severity == AuditSeverity.WARNING }

    fun toMarkdownReport(ownerRepo: String = "ganpatpurimnagar-hub/Jarvis"): String {
        val dateStr = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date(generatedAtMs))
        return buildString {
            appendLine("# JARVIS AI — Technical Audit Report")
            appendLine("Generated: $dateStr")
            appendLine("Target Repo: $ownerRepo")
            appendLine("Files Scanned: $filesScanned")
            appendLine("Critical Findings: $criticalCount | Warnings: $warningCount")
            appendLine()
            appendLine("## 1. Security & Policy Findings")
            if (findings.isEmpty()) {
                appendLine("- Clean: No hardcoded secrets, WebView, cleartext HTTP, or hidden mic patterns detected.")
            } else {
                findings.forEach { f ->
                    appendLine("- [${f.severity}] `${f.filePath}:${f.lineNumber}` (${f.rule}) — ${f.message}")
                }
            }
            appendLine()
            appendLine("## 2. AndroidManifest Permissions (${permissions.size})")
            if (permissions.isEmpty()) {
                appendLine("- None found in current workspace.")
            } else {
                permissions.forEach { appendLine("- `$it`") }
            }
            appendLine()
            appendLine("## 3. Gradle Dependencies (${dependencies.size})")
            if (dependencies.isEmpty()) {
                appendLine("- No `build.gradle.kts` dependency declarations found in current workspace.")
            } else {
                dependencies.forEach { appendLine("- `$it`") }
            }
            appendLine()
            appendLine("## 4. Native Build & Test Honesty Notice")
            appendLine("- Local static scan ran on device.")
            appendLine("- Full `gradle testDebugUnitTest`, `lintDebug`, and `assembleDebug` APK builds require JDK 17 + Android SDK (run via GitHub Actions in the GitHub tab).")
        }.trimEnd()
    }
}

/**
 * Pure offline static code & security scanner for JARVIS AI Developer Mode.
 * Inspects actual files inside [DeveloperWorkspace] and never fabricates results.
 */
object DeveloperStaticScanner {

    private data class PatternRule(
        val name: String,
        val severity: AuditSeverity,
        val regex: Regex,
        val message: String,
        val skipXmlNamespaceLine: Boolean = false
    )

    private val RULES = listOf(
        PatternRule(
            name = "Hardcoded API Key",
            severity = AuditSeverity.CRITICAL,
            regex = Regex("(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,})"),
            message = "Possible hardcoded credential detected. Move secrets into Android Keystore."
        ),
        PatternRule(
            name = "Hardcoded Password",
            severity = AuditSeverity.CRITICAL,
            regex = Regex("(?i)\\b(password|passwd|passcode)\\s*=\\s*\"[^\"]{4,}\""),
            message = "Possible hardcoded password literal found."
        ),
        PatternRule(
            name = "Cleartext Traffic Enabled",
            severity = AuditSeverity.WARNING,
            regex = Regex("usesCleartextTraffic\\s*=\\s*\"true\""),
            message = "Cleartext HTTP traffic is enabled; set usesCleartextTraffic=\"false\"."
        ),
        PatternRule(
            name = "Backup Enabled",
            severity = AuditSeverity.WARNING,
            regex = Regex("allowBackup\\s*=\\s*\"true\""),
            message = "Android auto-backup is enabled; disable or add strict exclusion rules."
        ),
        PatternRule(
            name = "WebView Detected",
            severity = AuditSeverity.WARNING,
            regex = Regex("\\bWebView\\b"),
            message = "JARVIS AI must stay 100% pure native (no WebView app shell)."
        ),
        PatternRule(
            name = "Direct AudioRecord Usage",
            severity = AuditSeverity.WARNING,
            regex = Regex("\\bAudioRecord\\b"),
            message = "Verify microphone capture is strictly foreground user-triggered only."
        ),
        PatternRule(
            name = "Plain HTTP Endpoint",
            severity = AuditSeverity.INFO,
            regex = Regex("http://[A-Za-z0-9.-]+"),
            message = "Plain HTTP URL detected; prefer HTTPS.",
            skipXmlNamespaceLine = true
        ),
        PatternRule(
            name = "Alpha / Snapshot Dependency",
            severity = AuditSeverity.INFO,
            regex = Regex("\"[a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+:[^\"]*(alpha|beta|SNAPSHOT|RC)[^\"]*\""),
            message = "Pre-release dependency detected; verify stability before release."
        )
    )

    private val PERMISSION_REGEX = Regex("uses-permission[^>]*android:name=\"([^\"]+)\"")
    private val DEPENDENCY_REGEX = Regex("(implementation|testImplementation|androidTestImplementation|ksp)\\(\"([^\"]+)\"\\)")

    fun scan(workspace: DeveloperWorkspace): StaticAuditReport {
        val files = workspace.listAllFiles()
        val findings = mutableListOf<StaticAuditFinding>()
        val permissions = linkedSetOf<String>()
        val dependencies = linkedSetOf<String>()

        for (rel in files) {
            val read = workspace.readFile(rel)
            if (read !is WorkspaceResult.Ok) continue
            val text = read.value

            text.lineSequence().forEachIndexed { idx, line ->
                val lineNo = idx + 1
                RULES.forEach { rule ->
                    if (rule.skipXmlNamespaceLine && line.contains("schemas.android.com")) return@forEach
                    if (rule.regex.containsMatchIn(line)) {
                        findings.add(
                            StaticAuditFinding(
                                severity = rule.severity,
                                rule = rule.name,
                                filePath = rel,
                                lineNumber = lineNo,
                                message = rule.message
                            )
                        )
                    }
                }
                if (rel.endsWith("AndroidManifest.xml")) {
                    PERMISSION_REGEX.findAll(line).forEach { m ->
                        permissions.add(m.groupValues[1])
                    }
                }
                if (rel.endsWith("build.gradle.kts") || rel.endsWith("build.gradle")) {
                    DEPENDENCY_REGEX.findAll(line).forEach { m ->
                        dependencies.add("${m.groupValues[1]}(\"${m.groupValues[2]}\")")
                    }
                }
            }
        }

        return StaticAuditReport(
            filesScanned = files.size,
            findings = findings.sortedBy { it.severity.ordinal },
            permissions = permissions.toList(),
            dependencies = dependencies.toList()
        )
    }
}
