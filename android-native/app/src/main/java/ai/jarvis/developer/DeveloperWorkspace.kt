package ai.jarvis.developer

import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class WorkspaceEntry(
    val relativePath: String,
    val name: String,
    val isDirectory: Boolean,
    val sizeBytes: Long,
    val modifiedAtMs: Long
)

data class WorkspaceSearchHit(
    val relativePath: String,
    val lineNumber: Int,
    val linePreview: String
)

data class FileSnapshotVersion(
    val snapshotFileName: String,
    val timestampMs: Long,
    val sizeBytes: Long
)

sealed interface WorkspaceResult<out T> {
    data class Ok<T>(val value: T) : WorkspaceResult<T>
    data class Err(val message: String) : WorkspaceResult<Nothing>
}

/**
 * Real app-scoped Developer Workspace file manager.
 * - Strictly confined to [workspaceRoot] using canonical path boundary checks.
 * - Automatically captures undo snapshots before edits/deletes.
 * - Provides pure unified diff calculation without external dependencies.
 */
class DeveloperWorkspace(
    private val workspaceRoot: File,
    private val historyRoot: File
) {
    init {
        workspaceRoot.mkdirs()
        historyRoot.mkdirs()
    }

    private fun resolveSafe(relativePath: String): WorkspaceResult<File> {
        if (relativePath.contains('\u0000')) {
            return WorkspaceResult.Err("Invalid path: contains null byte.")
        }
        val cleaned = relativePath.trim().replace('\\', '/').trimStart('/')
        val rootCanonical = runCatching { workspaceRoot.canonicalFile }.getOrElse {
            return WorkspaceResult.Err("Workspace root unavailable.")
        }
        val target = if (cleaned.isEmpty()) rootCanonical else File(rootCanonical, cleaned)
        val targetCanonical = runCatching { target.canonicalFile }.getOrElse {
            return WorkspaceResult.Err("Could not resolve target path.")
        }
        val allowedPrefix = rootCanonical.path + File.separator
        if (targetCanonical.path != rootCanonical.path && !targetCanonical.path.startsWith(allowedPrefix)) {
            return WorkspaceResult.Err("Blocked path outside developer workspace.")
        }
        return WorkspaceResult.Ok(targetCanonical)
    }

    private fun relativeToRoot(file: File): String {
        val rootPath = workspaceRoot.canonicalFile.path
        val filePath = file.canonicalFile.path
        if (filePath == rootPath) return ""
        return filePath.removePrefix(rootPath + File.separator).replace(File.separatorChar, '/')
    }

    fun listDirectory(relativePath: String = ""): WorkspaceResult<List<WorkspaceEntry>> {
        val resolved = resolveSafe(relativePath)
        if (resolved is WorkspaceResult.Err) return resolved
        val dir = (resolved as WorkspaceResult.Ok).value
        if (!dir.exists() || !dir.isDirectory) {
            return WorkspaceResult.Err("Directory not found: $relativePath")
        }
        val items = dir.listFiles().orEmpty()
            .filter { it.name != ".jarvis_history" }
            .map { f ->
                WorkspaceEntry(
                    relativePath = relativeToRoot(f),
                    name = f.name,
                    isDirectory = f.isDirectory,
                    sizeBytes = if (f.isFile) f.length() else 0L,
                    modifiedAtMs = f.lastModified()
                )
            }
            .sortedWith(compareBy<WorkspaceEntry>({ !it.isDirectory }, { it.name.lowercase() }))
        return WorkspaceResult.Ok(items)
    }

    fun listAllFiles(): List<String> {
        val root = workspaceRoot.canonicalFile
        if (!root.exists()) return emptyList()
        return root.walkTopDown()
            .filter { it.isFile && !it.path.contains("${File.separator}.jarvis_history${File.separator}") }
            .map { relativeToRoot(it) }
            .sorted()
            .toList()
    }

    fun readFile(relativePath: String): WorkspaceResult<String> {
        val resolved = resolveSafe(relativePath)
        if (resolved is WorkspaceResult.Err) return resolved
        val file = (resolved as WorkspaceResult.Ok).value
        if (!file.exists() || !file.isFile) {
            return WorkspaceResult.Err("File not found: $relativePath")
        }
        if (file.length() > MAX_TEXT_FILE_BYTES) {
            return WorkspaceResult.Err("File exceeds 512 KB editor limit.")
        }
        return runCatching {
            WorkspaceResult.Ok(file.readText(Charsets.UTF_8))
        }.getOrElse {
            WorkspaceResult.Err("Could not read file: ${it.message ?: "unknown error"}")
        }
    }

    fun createFile(relativePath: String, content: String = ""): WorkspaceResult<WorkspaceEntry> {
        val cleaned = relativePath.trim().replace('\\', '/').trimStart('/')
        if (cleaned.isEmpty()) return WorkspaceResult.Err("File name cannot be empty.")
        val resolved = resolveSafe(cleaned)
        if (resolved is WorkspaceResult.Err) return resolved
        val file = (resolved as WorkspaceResult.Ok).value
        if (file.exists()) {
            return WorkspaceResult.Err("A file or folder already exists at $cleaned.")
        }
        return runCatching {
            file.parentFile?.mkdirs()
            file.writeText(content, Charsets.UTF_8)
            WorkspaceResult.Ok(
                WorkspaceEntry(
                    relativePath = relativeToRoot(file),
                    name = file.name,
                    isDirectory = false,
                    sizeBytes = file.length(),
                    modifiedAtMs = file.lastModified()
                )
            )
        }.getOrElse {
            WorkspaceResult.Err("Create file failed: ${it.message ?: "unknown error"}")
        }
    }

    fun createDirectory(relativePath: String): WorkspaceResult<WorkspaceEntry> {
        val cleaned = relativePath.trim().replace('\\', '/').trimStart('/')
        if (cleaned.isEmpty()) return WorkspaceResult.Err("Folder name cannot be empty.")
        val resolved = resolveSafe(cleaned)
        if (resolved is WorkspaceResult.Err) return resolved
        val dir = (resolved as WorkspaceResult.Ok).value
        if (dir.exists()) return WorkspaceResult.Err("Already exists: $cleaned.")
        return if (dir.mkdirs()) {
            WorkspaceResult.Ok(WorkspaceEntry(relativeToRoot(dir), dir.name, true, 0L, dir.lastModified()))
        } else {
            WorkspaceResult.Err("Failed to create folder: $cleaned")
        }
    }

    fun writeFile(relativePath: String, newContent: String, saveSnapshot: Boolean = true): WorkspaceResult<String> {
        val cleaned = relativePath.trim().replace('\\', '/').trimStart('/')
        if (cleaned.isEmpty()) return WorkspaceResult.Err("File path cannot be empty.")
        if (newContent.toByteArray(Charsets.UTF_8).size > MAX_TEXT_FILE_BYTES) {
            return WorkspaceResult.Err("Content exceeds 512 KB editor limit.")
        }
        val resolved = resolveSafe(cleaned)
        if (resolved is WorkspaceResult.Err) return resolved
        val file = (resolved as WorkspaceResult.Ok).value
        if (file.isDirectory) return WorkspaceResult.Err("Cannot write text to a directory.")
        return runCatching {
            file.parentFile?.mkdirs()
            if (saveSnapshot && file.exists() && file.isFile) {
                saveUndoSnapshot(relativeToRoot(file), file.readText(Charsets.UTF_8))
            }
            file.writeText(newContent, Charsets.UTF_8)
            WorkspaceResult.Ok(relativeToRoot(file))
        }.getOrElse {
            WorkspaceResult.Err("Write failed: ${it.message ?: "unknown error"}")
        }
    }

    fun rename(relativePath: String, newName: String): WorkspaceResult<WorkspaceEntry> {
        val safeName = newName.trim()
        if (safeName.isEmpty() || safeName.contains('/') || safeName.contains('\\') || safeName == "." || safeName == "..") {
            return WorkspaceResult.Err("Invalid name.")
        }
        val resolved = resolveSafe(relativePath)
        if (resolved is WorkspaceResult.Err) return resolved
        val source = (resolved as WorkspaceResult.Ok).value
        if (!source.exists() || source.canonicalFile == workspaceRoot.canonicalFile) {
            return WorkspaceResult.Err("Cannot rename this item.")
        }
        val dest = File(source.parentFile, safeName)
        if (dest.exists()) {
            return WorkspaceResult.Err("An item named '$safeName' already exists.")
        }
        return if (source.renameTo(dest)) {
            WorkspaceResult.Ok(
                WorkspaceEntry(
                    relativePath = relativeToRoot(dest),
                    name = dest.name,
                    isDirectory = dest.isDirectory,
                    sizeBytes = if (dest.isFile) dest.length() else 0L,
                    modifiedAtMs = dest.lastModified()
                )
            )
        } else {
            WorkspaceResult.Err("Rename failed.")
        }
    }

    fun delete(relativePath: String): WorkspaceResult<Unit> {
        val resolved = resolveSafe(relativePath)
        if (resolved is WorkspaceResult.Err) return resolved
        val target = (resolved as WorkspaceResult.Ok).value
        if (!target.exists()) return WorkspaceResult.Err("Item not found: $relativePath")
        if (target.canonicalFile == workspaceRoot.canonicalFile) {
            return WorkspaceResult.Err("Cannot delete workspace root.")
        }
        return runCatching {
            if (target.isFile && target.length() <= MAX_TEXT_FILE_BYTES) {
                saveUndoSnapshot(relativeToRoot(target), target.readText(Charsets.UTF_8))
            }
            val deleted = if (target.isDirectory) target.deleteRecursively() else target.delete()
            if (deleted) WorkspaceResult.Ok(Unit) else WorkspaceResult.Err("Could not delete $relativePath.")
        }.getOrElse {
            WorkspaceResult.Err("Delete failed: ${it.message ?: "unknown error"}")
        }
    }

    fun search(query: String, maxHits: Int = 80): List<WorkspaceSearchHit> {
        val q = query.trim()
        if (q.isEmpty()) return emptyList()
        val hits = mutableListOf<WorkspaceSearchHit>()
        for (rel in listAllFiles()) {
            val read = readFile(rel)
            if (read !is WorkspaceResult.Ok) continue
            read.value.lineSequence().forEachIndexed { idx, line ->
                if (hits.size < maxHits && line.contains(q, ignoreCase = true)) {
                    hits.add(
                        WorkspaceSearchHit(
                            relativePath = rel,
                            lineNumber = idx + 1,
                            linePreview = line.trim().take(120)
                        )
                    )
                }
            }
            if (hits.size >= maxHits) break
        }
        return hits
    }

    private fun snapshotDirFor(relativePath: String): File {
        val encodedKey = relativePath.replace('/', '_').replace('\\', '_').replace("..", "_")
        return File(historyRoot, encodedKey).apply { mkdirs() }
    }

    private fun saveUndoSnapshot(relativePath: String, content: String) {
        val dir = snapshotDirFor(relativePath)
        val ts = System.currentTimeMillis()
        File(dir, "$ts.bak").writeText(content, Charsets.UTF_8)
        // Retain latest 10 versions per file to stay lightweight on mobile storage
        val all = dir.listFiles().orEmpty().sortedByDescending { it.name }
        all.drop(10).forEach { it.delete() }
    }

    fun listVersions(relativePath: String): List<FileSnapshotVersion> {
        val dir = snapshotDirFor(relativePath)
        if (!dir.exists()) return emptyList()
        return dir.listFiles().orEmpty()
            .filter { it.isFile && it.name.endsWith(".bak") }
            .sortedByDescending { it.name }
            .map {
                FileSnapshotVersion(
                    snapshotFileName = it.name,
                    timestampMs = it.name.removeSuffix(".bak").toLongOrNull() ?: it.lastModified(),
                    sizeBytes = it.length()
                )
            }
    }

    fun restorePreviousVersion(relativePath: String, snapshotFileName: String? = null): WorkspaceResult<String> {
        val dir = snapshotDirFor(relativePath)
        val chosen = if (snapshotFileName != null) {
            if (snapshotFileName.contains('/') || snapshotFileName.contains('\\') || snapshotFileName.contains("..")) {
                return WorkspaceResult.Err("Invalid snapshot name.")
            }
            File(dir, snapshotFileName)
        } else {
            dir.listFiles().orEmpty()
                .filter { it.isFile && it.name.endsWith(".bak") }
                .maxByOrNull { it.name }
        } ?: return WorkspaceResult.Err("No previous version available for $relativePath.")

        if (!chosen.exists() || !chosen.canonicalFile.startsWith(dir.canonicalFile.path + File.separator)) {
            return WorkspaceResult.Err("Snapshot not found.")
        }

        val restoredText = runCatching { chosen.readText(Charsets.UTF_8) }.getOrElse {
            return WorkspaceResult.Err("Could not read snapshot.")
        }
        val writeRes = writeFile(relativePath, restoredText, saveSnapshot = true)
        return when (writeRes) {
            is WorkspaceResult.Ok -> WorkspaceResult.Ok(restoredText)
            is WorkspaceResult.Err -> writeRes
        }
    }

    fun seedStarterWorkspaceIfEmpty() {
        if (listAllFiles().isNotEmpty()) return
        val stamp = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        createFile(
            "README.md",
            """
            # JARVIS AI — Developer Workspace
            Official Name: JARVIS AI
            Creator: Jishant Goswami · Made in Rajasthan, India
            Initialized: $stamp

            Use the **Files** tab to create, edit, diff, search, and restore files safely inside this app-scoped workspace.
            Use the **GitHub** tab with your fine-grained PAT (encrypted in Android Keystore) to pull real files from `ganpatpurimnagar-hub/Jarvis`, open Pull Requests, and monitor GitHub Actions APK builds.
            """.trimIndent()
        )
        createFile(
            "app/src/main/AndroidManifest.xml",
            """
            <?xml version="1.0" encoding="utf-8"?>
            <manifest xmlns:android="http://schemas.android.com/apk/res/android">
                <uses-permission android:name="android.permission.INTERNET" />
                <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
                <uses-permission android:name="android.permission.RECORD_AUDIO" />
                <uses-permission android:name="android.permission.CAMERA" />
                <application
                    android:allowBackup="false"
                    android:usesCleartextTraffic="false"
                    android:label="JARVIS AI" />
            </manifest>
            """.trimIndent()
        )
        createFile(
            "notes/audit-checklist.md",
            """
            # Release Audit Checklist
            - Pull latest files from GitHub into workspace
            - Run Verify -> Static Security Scan
            - Check AndroidManifest permissions
            - Review Gradle dependencies
            - Open PR on a feature branch (never push directly to main)
            """.trimIndent()
        )
    }

    companion object {
        const val MAX_TEXT_FILE_BYTES = 512 * 1024L

        fun computeUnifiedDiff(oldText: String, newText: String, fileName: String): String {
            if (oldText == newText) return "No differences found in $fileName."
            val oldLines = oldText.lines()
            val newLines = newText.lines()
            val out = StringBuilder()
            out.appendLine("--- a/$fileName")
            out.appendLine("+++ b/$fileName")

            var i = 0
            var j = 0
            while (i < oldLines.size || j < newLines.size) {
                val a = oldLines.getOrNull(i)
                val b = newLines.getOrNull(j)
                when {
                    a == b && a != null -> {
                        out.appendLine("  $a")
                        i++
                        j++
                    }
                    a != null && (j >= newLines.size || !newLines.subList(j, (j + 4).coerceAtMost(newLines.size)).contains(a)) -> {
                        out.appendLine("- $a")
                        i++
                    }
                    b != null -> {
                        out.appendLine("+ $b")
                        j++
                    }
                }
            }
            return out.toString().trimEnd()
        }
    }
}
