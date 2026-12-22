package ai.jarvis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.CreateNewFolder
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.NoteAdd
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import ai.jarvis.JarvisApp
import ai.jarvis.core.database.DeveloperAuditLogEntity
import ai.jarvis.core.designsystem.LocalJarvisTheme
import ai.jarvis.core.preferences.JarvisSettings
import ai.jarvis.developer.AuditSeverity
import ai.jarvis.developer.DevAuthResult
import ai.jarvis.developer.DeveloperSession
import ai.jarvis.developer.DeveloperStaticScanner
import ai.jarvis.developer.DeveloperWorkspace
import ai.jarvis.developer.GitHubArtifactInfo
import ai.jarvis.developer.GitHubBranchInfo
import ai.jarvis.developer.GitHubContentEntry
import ai.jarvis.developer.GitHubPullRequestInfo
import ai.jarvis.developer.GitHubRepoSummary
import ai.jarvis.developer.GitHubResult
import ai.jarvis.developer.GitHubWorkflowRunInfo
import ai.jarvis.developer.PendingCodeChange
import ai.jarvis.developer.StaticAuditReport
import ai.jarvis.developer.WorkspaceEntry
import ai.jarvis.developer.WorkspaceResult
import ai.jarvis.developer.WorkspaceSearchHit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

private enum class DevTab(val label: String) {
    COMMAND("Command"),
    FILES("Files"),
    GITHUB("GitHub"),
    VERIFY("Verify"),
    AUDIT("Audit")
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DeveloperModeScreen(app: JarvisApp, settings: JarvisSettings) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()

    var isConfigured by remember { mutableStateOf(app.developerAuth.isConfigured()) }
    var session by remember { mutableStateOf<DeveloperSession?>(app.developerAuth.currentSession()) }
    var remainingSec by remember { mutableStateOf(session?.remainingSeconds() ?: 0L) }
    var oneTimeRecoveryCode by remember { mutableStateOf<String?>(null) }
    var savedRecoveryConfirmed by remember { mutableStateOf(false) }

    var showRecoveryReset by remember { mutableStateOf(false) }
    var authMessage by remember { mutableStateOf(app.developerAuth.lastError) }
    var activeDevTab by remember { mutableStateOf(DevTab.COMMAND) }

    // Log helper (isolated in Room developer_audit_logs)
    fun logAction(action: String, target: String, status: String, detail: String) {
        val actor = session?.username ?: app.developerAuth.configuredUsername().ifBlank { "unauthenticated" }
        scope.launch(Dispatchers.IO) {
            app.database.developerAuditDao().insert(
                DeveloperAuditLogEntity(
                    id = UUID.randomUUID().toString(),
                    actor = actor,
                    action = action,
                    target = target,
                    status = status,
                    detail = detail.take(400),
                    timestamp = System.currentTimeMillis()
                )
            )
        }
    }

    // Auto-lock countdown whenever authenticated
    LaunchedEffect(session) {
        while (session != null) {
            val current = app.developerAuth.currentSession()
            if (current == null) {
                session = null
                remainingSec = 0L
                authMessage = "Developer session expired. Please sign in again."
                break
            }
            remainingSec = current.remainingSeconds()
            delay(1_000L)
        }
    }

    // One-time recovery code disclosure screen right after setup or reset
    if (oneTimeRecoveryCode != null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Save Your Recovery Code", style = MaterialTheme.typography.headlineSmall, color = theme.textPrimary)
            Text(
                "Ye one-time recovery code sirf ABHI dikh raha hai. Isko password reset ke liye safe jagah likh kar rakhein. Iske baad sirf iska encrypted PBKDF2 hash store rahega.",
                style = MaterialTheme.typography.bodyMedium,
                color = theme.textSecondary
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .background(theme.surface)
                    .border(2.dp, theme.accentPrimary, RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    oneTimeRecoveryCode.orEmpty(),
                    style = MaterialTheme.typography.titleMedium,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    color = theme.accentPrimary
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(
                    checked = savedRecoveryConfirmed,
                    onCheckedChange = { savedRecoveryConfirmed = it }
                )
                Text("Maine recovery code securely save kar liya hai.", color = theme.textPrimary)
            }
            Button(
                enabled = savedRecoveryConfirmed,
                onClick = {
                    oneTimeRecoveryCode = null
                    savedRecoveryConfirmed = false
                    scope.launch(Dispatchers.IO) {
                        app.developerWorkspace.seedStarterWorkspaceIfEmpty()
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Enter Developer Mode")
            }
        }
        return
    }

    // Auth gate when session is null
    val activeSession = session
    if (activeSession == null) {
        var username by remember { mutableStateOf(app.developerAuth.configuredUsername()) }
        var password by remember { mutableStateOf("") }
        var confirmPassword by remember { mutableStateOf("") }
        var recoveryInput by remember { mutableStateOf("") }
        var showPw by remember { mutableStateOf(false) }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Default.Lock, contentDescription = "Protected", tint = theme.accentPrimary)
                Text(
                    when {
                        !isConfigured -> "Developer Mode Setup"
                        showRecoveryReset -> "Reset Developer Password"
                        else -> "Developer Mode Login"
                    },
                    style = MaterialTheme.typography.headlineSmall,
                    color = theme.textPrimary
                )
            }
            Text(
                when {
                    !isConfigured -> "First-time setup: Authorized developer username aur strong password set karein. Koi default/hardcoded password nahi hai."
                    showRecoveryReset -> "Apna one-time recovery code aur naya strong password enter karein."
                    else -> "File editor, code changes, GitHub ops, aur audit tools ke liye authenticate karein."
                },
                style = MaterialTheme.typography.bodySmall,
                color = theme.textSecondary
            )

            if (!showRecoveryReset) {
                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it },
                    label = { Text("Developer Username") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            } else {
                OutlinedTextField(
                    value = recoveryInput,
                    onValueChange = { recoveryInput = it },
                    label = { Text("Recovery Code (XXXX-XXXX-XXXX-XXXX)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text(if (!isConfigured || showRecoveryReset) "New Strong Password" else "Password") },
                singleLine = true,
                visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                trailingIcon = {
                    IconButton(onClick = { showPw = !showPw }) {
                        Icon(
                            if (showPw) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                            contentDescription = "Toggle password"
                        )
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )

            if (!isConfigured || showRecoveryReset) {
                OutlinedTextField(
                    value = confirmPassword,
                    onValueChange = { confirmPassword = it },
                    label = { Text("Confirm Password") },
                    singleLine = true,
                    visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            if (!authMessage.isNullOrBlank()) {
                Text(authMessage.orEmpty(), color = theme.accentSecondary, style = MaterialTheme.typography.bodySmall)
            }

            Button(
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    when {
                        !isConfigured -> {
                            if (password != confirmPassword) {
                                authMessage = "Passwords do not match."
                                return@Button
                            }
                            when (val res = app.developerAuth.setupDeveloperAccount(username, password)) {
                                is DevAuthResult.Authenticated -> {
                                    isConfigured = true
                                    session = res.session
                                    oneTimeRecoveryCode = res.recoveryCodeOnce
                                    authMessage = null
                                    password = ""
                                    confirmPassword = ""
                                    logAction("AUTH_SETUP", "developer_account", "SUCCESS", "Initial developer account configured.")
                                }
                                is DevAuthResult.Error -> {
                                    authMessage = res.message
                                    logAction("AUTH_SETUP", "developer_account", "FAILED", res.message)
                                }
                            }
                        }
                        showRecoveryReset -> {
                            if (password != confirmPassword) {
                                authMessage = "Passwords do not match."
                                return@Button
                            }
                            when (val res = app.developerAuth.resetWithRecoveryCode(recoveryInput, password)) {
                                is DevAuthResult.Authenticated -> {
                                    session = res.session
                                    oneTimeRecoveryCode = res.recoveryCodeOnce
                                    showRecoveryReset = false
                                    authMessage = null
                                    recoveryInput = ""
                                    password = ""
                                    confirmPassword = ""
                                    logAction("AUTH_RESET", "developer_account", "SUCCESS", "Password reset via recovery code; new code issued.")
                                }
                                is DevAuthResult.Error -> {
                                    authMessage = res.message
                                    logAction("AUTH_RESET", "developer_account", "DENIED", res.message)
                                }
                            }
                        }
                        else -> {
                            when (val res = app.developerAuth.login(username, password)) {
                                is DevAuthResult.Authenticated -> {
                                    session = res.session
                                    authMessage = null
                                    password = ""
                                    scope.launch(Dispatchers.IO) {
                                        app.developerWorkspace.seedStarterWorkspaceIfEmpty()
                                    }
                                    logAction("AUTH_LOGIN", "developer_account", "SUCCESS", "Developer session opened.")
                                }
                                is DevAuthResult.Error -> {
                                    authMessage = res.message
                                    logAction("AUTH_LOGIN", "developer_account", "DENIED", res.message)
                                }
                            }
                        }
                    }
                }
            ) {
                Text(
                    when {
                        !isConfigured -> "Create Developer Account"
                        showRecoveryReset -> "Reset Password & Issue New Code"
                        else -> "Unlock Developer Mode"
                    }
                )
            }

            if (isConfigured) {
                TextButton(onClick = {
                    showRecoveryReset = !showRecoveryReset
                    authMessage = null
                }) {
                    Text(if (showRecoveryReset) "Back to Login" else "Forgot password? Use recovery code")
                }
            }
        }
        return
    }

    // Authenticated Developer Mode Workspace
    var selectedFilePath by remember { mutableStateOf<String?>(null) }

    fun touchAndVerify(): Boolean {
        val updated = app.developerAuth.touchSession()
        return if (updated == null) {
            session = null
            authMessage = "Session expired. Please sign in again."
            false
        } else {
            session = updated
            true
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Session banner
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(theme.surfaceSubtle)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    "DEV: ${activeSession.username}",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = theme.accentPrimary
                )
                val mm = (remainingSec / 60).toString().padStart(2, '0')
                val ss = (remainingSec % 60).toString().padStart(2, '0')
                Text(
                    "Session expires in $mm:$ss",
                    style = MaterialTheme.typography.bodySmall,
                    color = theme.textMuted
                )
            }
            OutlinedButton(onClick = {
                logAction("AUTH_LOGOUT", "developer_account", "SUCCESS", "Developer locked session.")
                app.developerAuth.logout()
                session = null
                authMessage = "Locked."
            }) {
                Text("Lock")
            }
        }

        // Sub-tab selector
        FlowRow(
            modifier = Modifier
                .fillMaxWidth()
                .background(theme.surface)
                .padding(horizontal = 10.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            DevTab.entries.forEach { tab ->
                FilterChip(
                    selected = activeDevTab == tab,
                    onClick = {
                        if (touchAndVerify()) activeDevTab = tab
                    },
                    label = { Text(tab.label) }
                )
            }
        }
        HorizontalDivider(color = theme.border)

        when (activeDevTab) {
            DevTab.COMMAND -> DevCommandPanel(
                app = app,
                settings = settings,
                selectedFilePath = selectedFilePath,
                onSelectFile = { selectedFilePath = it },
                onTouchSession = ::touchAndVerify,
                onLog = ::logAction
            )
            DevTab.FILES -> DevFilesPanel(
                app = app,
                selectedFilePath = selectedFilePath,
                onSelectFile = { selectedFilePath = it },
                onTouchSession = ::touchAndVerify,
                onLog = ::logAction
            )
            DevTab.GITHUB -> DevGitHubPanel(
                app = app,
                onTouchSession = ::touchAndVerify,
                onLog = ::logAction
            )
            DevTab.VERIFY -> DevVerifyPanel(
                app = app,
                onTouchSession = ::touchAndVerify,
                onLog = ::logAction
            )
            DevTab.AUDIT -> DevAuditPanel(
                app = app,
                onTouchSession = ::touchAndVerify,
                onLog = ::logAction
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DevCommandPanel(
    app: JarvisApp,
    settings: JarvisSettings,
    selectedFilePath: String?,
    onSelectFile: (String?) -> Unit,
    onTouchSession: () -> Boolean,
    onLog: (String, String, String, String) -> Unit
) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()
    var command by remember { mutableStateOf("") }
    var running by remember { mutableStateOf(false) }
    var outputText by remember { mutableStateOf("Issue a local or AI-assisted developer command.\nOffline examples: scan, permissions, gradle, report, search KeyVault, inspect README.md") }
    var outputLabel by remember { mutableStateOf("Ready") }
    var pendingChange by remember { mutableStateOf<PendingCodeChange?>(null) }

    fun run(cmdText: String) {
        if (!onTouchSession()) return
        val clean = cmdText.trim()
        if (clean.isEmpty() || running) return
        running = true
        pendingChange = null
        scope.launch {
            val outcome = withContext(Dispatchers.IO) {
                app.developerAssistant.executeCommand(
                    rawCommand = clean,
                    selectedFilePath = selectedFilePath,
                    languagePref = settings.languagePref,
                    offlineOnly = settings.offlineOnly
                )
            }
            outputLabel = outcome.actionLabel
            outputText = outcome.output
            pendingChange = outcome.pendingChange
            onLog(
                "DEV_COMMAND",
                selectedFilePath ?: "workspace",
                if (outcome.isError) "FAILED" else "SUCCESS",
                clean.take(120)
            )
            running = false
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text(
                "Target File: ${selectedFilePath ?: "Workspace (select a file in Files tab for AI edits)"}",
                style = MaterialTheme.typography.bodySmall,
                color = theme.textMuted
            )
            Spacer(Modifier.height(6.dp))
            OutlinedTextField(
                value = command,
                onValueChange = { command = it },
                placeholder = { Text("e.g. scan, check permissions, explain file, fix bug...") },
                modifier = Modifier.fillMaxWidth(),
                maxLines = 3
            )
            Spacer(Modifier.height(6.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(enabled = !running && command.isNotBlank(), onClick = { run(command) }) {
                    Text(if (running) "Running…" else "Run")
                }
                OutlinedButton(enabled = !running, onClick = { run("scan") }) { Text("Scan") }
                OutlinedButton(enabled = !running, onClick = { run("permissions") }) { Text("Permissions") }
                OutlinedButton(enabled = !running, onClick = { run("gradle") }) { Text("Gradle") }
                OutlinedButton(enabled = !running, onClick = { run("report") }) { Text("Report") }
            }
            if (running) {
                Spacer(Modifier.height(6.dp))
                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = theme.accentPrimary)
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .background(theme.surface)
                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .padding(12.dp)
            ) {
                Text(outputLabel, style = MaterialTheme.typography.labelMedium, color = theme.accentPrimary)
                Spacer(Modifier.height(6.dp))
                Text(
                    outputText,
                    style = MaterialTheme.typography.bodySmall,
                    fontFamily = FontFamily.Monospace,
                    color = theme.textPrimary
                )
            }
        }

        pendingChange?.let { change ->
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                        .background(theme.surfaceSubtle)
                        .border(2.dp, theme.accentSecondary, RoundedCornerShape(theme.cornerRadiusDp.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        "Proposed Change — Approval Required (${change.relativePath})",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = theme.accentSecondary
                    )
                    Text(
                        change.unifiedDiff,
                        style = MaterialTheme.typography.bodySmall,
                        fontFamily = FontFamily.Monospace,
                        color = theme.textPrimary,
                        modifier = Modifier.horizontalScroll(rememberScrollState())
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            if (!onTouchSession()) return@Button
                            scope.launch {
                                val res = withContext(Dispatchers.IO) {
                                    app.developerWorkspace.writeFile(change.relativePath, change.newContent, saveSnapshot = true)
                                }
                                when (res) {
                                    is WorkspaceResult.Ok -> {
                                        onSelectFile(change.relativePath)
                                        outputLabel = "Applied"
                                        outputText = "Updated ${change.relativePath}. Previous version backed up for Undo."
                                        onLog("FILE_AI_APPLY", change.relativePath, "SUCCESS", change.summary)
                                    }
                                    is WorkspaceResult.Err -> {
                                        outputLabel = "Apply Failed"
                                        outputText = res.message
                                        onLog("FILE_AI_APPLY", change.relativePath, "FAILED", res.message)
                                    }
                                }
                                pendingChange = null
                            }
                        }) { Text("Approve & Apply") }
                        OutlinedButton(onClick = {
                            onLog("FILE_AI_REJECT", change.relativePath, "INFO", "Developer rejected proposed diff.")
                            pendingChange = null
                        }) { Text("Reject") }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DevFilesPanel(
    app: JarvisApp,
    selectedFilePath: String?,
    onSelectFile: (String?) -> Unit,
    onTouchSession: () -> Boolean,
    onLog: (String, String, String, String) -> Unit
) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()

    var currentDir by remember { mutableStateOf("") }
    var entries by remember { mutableStateOf<List<WorkspaceEntry>>(emptyList()) }
    var statusMsg by remember { mutableStateOf<String?>(null) }

    var searchQuery by remember { mutableStateOf("") }
    var searchHits by remember { mutableStateOf<List<WorkspaceSearchHit>>(emptyList()) }

    var editorOriginal by remember { mutableStateOf("") }
    var editorDraft by remember { mutableStateOf("") }
    var showDiff by remember { mutableStateOf(false) }

    var showNewFileDialog by remember { mutableStateOf(false) }
    var showNewFolderDialog by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<WorkspaceEntry?>(null) }
    var deleteTarget by remember { mutableStateOf<WorkspaceEntry?>(null) }

    fun reloadDir(dir: String = currentDir) {
        scope.launch {
            val res = withContext(Dispatchers.IO) { app.developerWorkspace.listDirectory(dir) }
            when (res) {
                is WorkspaceResult.Ok -> {
                    currentDir = dir
                    entries = res.value
                }
                is WorkspaceResult.Err -> statusMsg = res.message
            }
        }
    }

    fun openFile(path: String) {
        if (!onTouchSession()) return
        scope.launch {
            val res = withContext(Dispatchers.IO) { app.developerWorkspace.readFile(path) }
            when (res) {
                is WorkspaceResult.Ok -> {
                    onSelectFile(path)
                    editorOriginal = res.value
                    editorDraft = res.value
                    showDiff = false
                    statusMsg = "Opened $path"
                }
                is WorkspaceResult.Err -> statusMsg = res.message
            }
        }
    }

    LaunchedEffect(Unit) { reloadDir("") }

    if (showNewFileDialog) {
        var newName by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showNewFileDialog = false },
            title = { Text("Create New File") },
            text = {
                OutlinedTextField(
                    value = newName,
                    onValueChange = { newName = it },
                    label = { Text("File name (e.g. Helper.kt)") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(enabled = newName.isNotBlank(), onClick = {
                    if (!onTouchSession()) return@TextButton
                    val full = if (currentDir.isBlank()) newName.trim() else "$currentDir/${newName.trim()}"
                    scope.launch {
                        when (val res = withContext(Dispatchers.IO) { app.developerWorkspace.createFile(full, "") }) {
                            is WorkspaceResult.Ok -> {
                                onLog("FILE_CREATE", full, "SUCCESS", "Created empty file.")
                                reloadDir()
                                openFile(res.value.relativePath)
                            }
                            is WorkspaceResult.Err -> statusMsg = res.message
                        }
                    }
                    showNewFileDialog = false
                }) { Text("Create") }
            },
            dismissButton = { TextButton(onClick = { showNewFileDialog = false }) { Text("Cancel") } }
        )
    }

    if (showNewFolderDialog) {
        var folderName by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showNewFolderDialog = false },
            title = { Text("Create New Folder") },
            text = {
                OutlinedTextField(
                    value = folderName,
                    onValueChange = { folderName = it },
                    label = { Text("Folder name") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(enabled = folderName.isNotBlank(), onClick = {
                    if (!onTouchSession()) return@TextButton
                    val full = if (currentDir.isBlank()) folderName.trim() else "$currentDir/${folderName.trim()}"
                    scope.launch {
                        when (val res = withContext(Dispatchers.IO) { app.developerWorkspace.createDirectory(full) }) {
                            is WorkspaceResult.Ok -> {
                                onLog("DIR_CREATE", full, "SUCCESS", "Created directory.")
                                reloadDir()
                            }
                            is WorkspaceResult.Err -> statusMsg = res.message
                        }
                    }
                    showNewFolderDialog = false
                }) { Text("Create") }
            },
            dismissButton = { TextButton(onClick = { showNewFolderDialog = false }) { Text("Cancel") } }
        )
    }

    renameTarget?.let { target ->
        var nextName by remember(target.relativePath) { mutableStateOf(target.name) }
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            title = { Text("Rename '${target.name}'") },
            text = { OutlinedTextField(value = nextName, onValueChange = { nextName = it }, singleLine = true) },
            confirmButton = {
                TextButton(enabled = nextName.isNotBlank(), onClick = {
                    if (!onTouchSession()) return@TextButton
                    scope.launch {
                        when (val res = withContext(Dispatchers.IO) { app.developerWorkspace.rename(target.relativePath, nextName) }) {
                            is WorkspaceResult.Ok -> {
                                onLog("FILE_RENAME", target.relativePath, "SUCCESS", "Renamed to ${res.value.name}")
                                if (selectedFilePath == target.relativePath) onSelectFile(res.value.relativePath)
                                reloadDir()
                            }
                            is WorkspaceResult.Err -> statusMsg = res.message
                        }
                    }
                    renameTarget = null
                }) { Text("Rename") }
            },
            dismissButton = { TextButton(onClick = { renameTarget = null }) { Text("Cancel") } }
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("Delete '${target.name}'?") },
            text = { Text("Confirm deletion of ${target.relativePath}. Text files are snapshotted for recovery.") },
            confirmButton = {
                TextButton(onClick = {
                    if (!onTouchSession()) return@TextButton
                    scope.launch {
                        when (val res = withContext(Dispatchers.IO) { app.developerWorkspace.delete(target.relativePath) }) {
                            is WorkspaceResult.Ok -> {
                                onLog("FILE_DELETE", target.relativePath, "SUCCESS", "Deleted item.")
                                if (selectedFilePath == target.relativePath) {
                                    onSelectFile(null)
                                    editorOriginal = ""
                                    editorDraft = ""
                                }
                                reloadDir()
                            }
                            is WorkspaceResult.Err -> statusMsg = res.message
                        }
                    }
                    deleteTarget = null
                }) { Text("Delete") }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("Cancel") } }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "/${currentDir.ifBlank { "" }}",
                    style = MaterialTheme.typography.titleSmall,
                    fontFamily = FontFamily.Monospace,
                    color = theme.textPrimary,
                    modifier = Modifier.weight(1f)
                )
                IconButton(enabled = currentDir.isNotBlank(), onClick = {
                    val parent = currentDir.substringBeforeLast('/', "")
                    reloadDir(parent)
                }) { Icon(Icons.Default.ArrowUpward, contentDescription = "Up") }
                IconButton(onClick = { showNewFileDialog = true }) {
                    Icon(Icons.Default.NoteAdd, contentDescription = "New File", tint = theme.accentPrimary)
                }
                IconButton(onClick = { showNewFolderDialog = true }) {
                    Icon(Icons.Default.CreateNewFolder, contentDescription = "New Folder", tint = theme.accentPrimary)
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search across workspace...") },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = {
                    scope.launch {
                        searchHits = withContext(Dispatchers.IO) { app.developerWorkspace.search(searchQuery) }
                        statusMsg = "${searchHits.size} search match(es)"
                    }
                }) { Icon(Icons.Default.Search, contentDescription = "Search", tint = theme.accentPrimary) }
            }

            if (!statusMsg.isNullOrBlank()) {
                Text(statusMsg.orEmpty(), style = MaterialTheme.typography.bodySmall, color = theme.accentSecondary)
            }
        }

        if (searchHits.isNotEmpty()) {
            items(searchHits.take(15)) { hit ->
                Text(
                    "${hit.relativePath}:${hit.lineNumber}  ${hit.linePreview}",
                    style = MaterialTheme.typography.bodySmall,
                    fontFamily = FontFamily.Monospace,
                    color = theme.textSecondary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .background(theme.surfaceSubtle)
                        .clickable { openFile(hit.relativePath) }
                        .padding(8.dp)
                )
            }
        }

        items(entries, key = { it.relativePath }) { entry ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .background(theme.surface)
                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                    .clickable { if (entry.isDirectory) reloadDir(entry.relativePath) else openFile(entry.relativePath) }
                    .padding(start = 10.dp, top = 6.dp, bottom = 6.dp, end = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    if (entry.isDirectory) Icons.Default.Folder else Icons.Default.Description,
                    contentDescription = null,
                    tint = if (entry.isDirectory) theme.accentPrimary else theme.textSecondary,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(entry.name, color = theme.textPrimary)
                    if (!entry.isDirectory) {
                        Text("${entry.sizeBytes} B", style = MaterialTheme.typography.bodySmall, color = theme.textMuted)
                    }
                }
                IconButton(onClick = { renameTarget = entry }) {
                    Icon(Icons.Default.Edit, contentDescription = "Rename", tint = theme.textSecondary, modifier = Modifier.size(18.dp))
                }
                IconButton(onClick = { deleteTarget = entry }) {
                    Icon(Icons.Default.Delete, contentDescription = "Delete", tint = theme.textMuted, modifier = Modifier.size(18.dp))
                }
            }
        }

        if (!selectedFilePath.isNullOrBlank()) {
            item {
                HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 6.dp))
                Text(
                    "Editor: $selectedFilePath",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = theme.accentPrimary
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Button(
                        enabled = editorDraft != editorOriginal,
                        onClick = {
                            if (!onTouchSession()) return@Button
                            scope.launch {
                                val res = withContext(Dispatchers.IO) {
                                    app.developerWorkspace.writeFile(selectedFilePath, editorDraft, saveSnapshot = true)
                                }
                                when (res) {
                                    is WorkspaceResult.Ok -> {
                                        editorOriginal = editorDraft
                                        statusMsg = "Saved $selectedFilePath (previous version backed up)."
                                        onLog("FILE_EDIT", selectedFilePath, "SUCCESS", "Saved changes.")
                                        reloadDir()
                                    }
                                    is WorkspaceResult.Err -> statusMsg = res.message
                                }
                            }
                        }
                    ) {
                        Icon(Icons.Default.Save, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Save")
                    }
                    OutlinedButton(onClick = { showDiff = !showDiff }) {
                        Text(if (showDiff) "Edit" else "Diff")
                    }
                    OutlinedButton(onClick = {
                        if (!onTouchSession()) return@OutlinedButton
                        scope.launch {
                            val res = withContext(Dispatchers.IO) {
                                app.developerWorkspace.restorePreviousVersion(selectedFilePath)
                            }
                            when (res) {
                                is WorkspaceResult.Ok -> {
                                    editorOriginal = res.value
                                    editorDraft = res.value
                                    statusMsg = "Restored previous snapshot of $selectedFilePath."
                                    onLog("FILE_RESTORE", selectedFilePath, "SUCCESS", "Restored previous version.")
                                }
                                is WorkspaceResult.Err -> statusMsg = res.message
                            }
                        }
                    }) {
                        Icon(Icons.Default.History, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Undo")
                    }
                }
                Spacer(Modifier.height(6.dp))
                if (showDiff) {
                    val diff = remember(editorOriginal, editorDraft, selectedFilePath) {
                        DeveloperWorkspace.computeUnifiedDiff(editorOriginal, editorDraft, selectedFilePath)
                    }
                    Text(
                        diff,
                        fontFamily = FontFamily.Monospace,
                        style = MaterialTheme.typography.bodySmall,
                        color = theme.textPrimary,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(theme.surface)
                            .padding(10.dp)
                            .horizontalScroll(rememberScrollState())
                    )
                } else {
                    OutlinedTextField(
                        value = editorDraft,
                        onValueChange = { editorDraft = it },
                        modifier = Modifier.fillMaxWidth().height(260.dp),
                        textStyle = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace)
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DevGitHubPanel(
    app: JarvisApp,
    onTouchSession: () -> Boolean,
    onLog: (String, String, String, String) -> Unit
) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()

    var owner by remember { mutableStateOf("ganpatpurimnagar-hub") }
    var repo by remember { mutableStateOf("Jarvis") }
    var branch by remember { mutableStateOf("main") }
    var patInput by remember { mutableStateOf("") }
    var patNote by remember {
        mutableStateOf(
            if (app.keyVault.hasGithubPat()) "Encrypted PAT stored (${app.keyVault.maskedGithubPatHint()})."
            else "No PAT stored (public read works; PAT needed for private repo, branches, commits & PRs)."
        )
    }

    var status by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    var repoSummary by remember { mutableStateOf<GitHubRepoSummary?>(null) }
    var branches by remember { mutableStateOf<List<GitHubBranchInfo>>(emptyList()) }
    var contents by remember { mutableStateOf<List<GitHubContentEntry>>(emptyList()) }
    var remotePath by remember { mutableStateOf("") }
    var pulls by remember { mutableStateOf<List<GitHubPullRequestInfo>>(emptyList()) }
    var runs by remember { mutableStateOf<List<GitHubWorkflowRunInfo>>(emptyList()) }
    var artifacts by remember { mutableStateOf<List<GitHubArtifactInfo>>(emptyList()) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text("GitHub PAT (Android Keystore)", style = MaterialTheme.typography.titleSmall, color = theme.textPrimary)
            Text(patNote, style = MaterialTheme.typography.bodySmall, color = theme.textMuted)
            Spacer(Modifier.height(4.dp))
            OutlinedTextField(
                value = patInput,
                onValueChange = { patInput = it },
                placeholder = { Text("Fine-grained GitHub PAT") },
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(enabled = patInput.isNotBlank(), onClick = {
                    if (!onTouchSession()) return@Button
                    val ok = app.keyVault.saveGithubPat(patInput)
                    patInput = ""
                    patNote = if (ok) "Saved encrypted (${app.keyVault.maskedGithubPatHint()})." else "Failed to store PAT."
                    onLog("GITHUB_PAT_SAVE", "keyvault", if (ok) "SUCCESS" else "FAILED", "Updated encrypted GitHub PAT.")
                }) { Text("Save PAT") }
                OutlinedButton(onClick = {
                    if (!onTouchSession()) return@OutlinedButton
                    app.keyVault.clearGithubPat()
                    patNote = "GitHub PAT cleared."
                    onLog("GITHUB_PAT_CLEAR", "keyvault", "SUCCESS", "Cleared GitHub PAT.")
                }) { Text("Clear") }
            }
            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 6.dp))
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedTextField(value = owner, onValueChange = { owner = it }, label = { Text("Owner") }, modifier = Modifier.weight(1f), singleLine = true)
                OutlinedTextField(value = repo, onValueChange = { repo = it }, label = { Text("Repo") }, modifier = Modifier.weight(1f), singleLine = true)
            }
            Spacer(Modifier.height(6.dp))
            OutlinedTextField(value = branch, onValueChange = { branch = it }, label = { Text("Branch") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
            Spacer(Modifier.height(6.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(enabled = !loading, onClick = {
                    if (!onTouchSession()) return@Button
                    loading = true
                    scope.launch {
                        when (val res = app.developerGitHub.getRepository(owner, repo)) {
                            is GitHubResult.Ok -> {
                                repoSummary = res.value
                                status = "Loaded ${res.value.fullName}"
                                onLog("GITHUB_REPO", res.value.fullName, "SUCCESS", "Fetched repo summary.")
                            }
                            is GitHubResult.Err -> status = res.message
                        }
                        loading = false
                    }
                }) { Text("Repo") }
                OutlinedButton(enabled = !loading, onClick = {
                    if (!onTouchSession()) return@OutlinedButton
                    loading = true
                    scope.launch {
                        when (val res = app.developerGitHub.listBranches(owner, repo)) {
                            is GitHubResult.Ok -> { branches = res.value; status = "${res.value.size} branch(es)" }
                            is GitHubResult.Err -> status = res.message
                        }
                        loading = false
                    }
                }) { Text("Branches") }
                OutlinedButton(enabled = !loading, onClick = {
                    if (!onTouchSession()) return@OutlinedButton
                    loading = true
                    scope.launch {
                        when (val res = app.developerGitHub.listContents(owner, repo, remotePath, branch)) {
                            is GitHubResult.Ok -> { contents = res.value; status = "${res.value.size} item(s) at /$remotePath" }
                            is GitHubResult.Err -> status = res.message
                        }
                        loading = false
                    }
                }) { Text("Files") }
                OutlinedButton(enabled = !loading, onClick = {
                    if (!onTouchSession()) return@OutlinedButton
                    loading = true
                    scope.launch {
                        when (val res = app.developerGitHub.listPullRequests(owner, repo)) {
                            is GitHubResult.Ok -> { pulls = res.value; status = "${res.value.size} PR(s)" }
                            is GitHubResult.Err -> status = res.message
                        }
                        loading = false
                    }
                }) { Text("PRs") }
                OutlinedButton(enabled = !loading, onClick = {
                    if (!onTouchSession()) return@OutlinedButton
                    loading = true
                    scope.launch {
                        when (val res = app.developerGitHub.listWorkflowRuns(owner, repo)) {
                            is GitHubResult.Ok -> { runs = res.value; status = "${res.value.size} workflow run(s)" }
                            is GitHubResult.Err -> status = res.message
                        }
                        when (val art = app.developerGitHub.listArtifacts(owner, repo)) {
                            is GitHubResult.Ok -> artifacts = art.value
                            is GitHubResult.Err -> Unit
                        }
                        loading = false
                    }
                }) { Text("Actions & APK") }
            }
            if (loading) CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
            if (!status.isNullOrBlank()) {
                Text(status.orEmpty(), style = MaterialTheme.typography.bodySmall, color = theme.accentSecondary)
            }
        }

        repoSummary?.let { r ->
            item {
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(theme.surface).padding(12.dp)
                ) {
                    Text(r.fullName, fontWeight = FontWeight.Bold, color = theme.textPrimary)
                    Text("Default branch: ${r.defaultBranch} · Private: ${r.isPrivate} · Open issues: ${r.openIssues}", style = MaterialTheme.typography.bodySmall, color = theme.textSecondary)
                }
            }
        }

        if (branches.isNotEmpty()) {
            item { Text("Branches", fontWeight = FontWeight.SemiBold, color = theme.textPrimary) }
            items(branches, key = { it.name }) { b ->
                Text(
                    "${b.name} (${b.commitSha})${if (b.protectedBranch) " [protected]" else ""}",
                    style = MaterialTheme.typography.bodySmall,
                    color = theme.textSecondary,
                    modifier = Modifier.fillMaxWidth().clickable { branch = b.name; status = "Switched to $branch" }.padding(4.dp)
                )
            }
        }

        if (contents.isNotEmpty()) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Text("Remote: /$remotePath", fontWeight = FontWeight.SemiBold, color = theme.textPrimary)
                    if (remotePath.isNotBlank()) {
                        TextButton(onClick = {
                            remotePath = remotePath.substringBeforeLast('/', "")
                            scope.launch {
                                when (val res = app.developerGitHub.listContents(owner, repo, remotePath, branch)) {
                                    is GitHubResult.Ok -> contents = res.value
                                    is GitHubResult.Err -> status = res.message
                                }
                            }
                        }) { Text("Up") }
                    }
                }
            }
            items(contents, key = { it.path }) { entry ->
                Row(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(theme.surface).clickable {
                        if (entry.type == "dir") {
                            remotePath = entry.path
                            scope.launch {
                                when (val res = app.developerGitHub.listContents(owner, repo, remotePath, branch)) {
                                    is GitHubResult.Ok -> contents = res.value
                                    is GitHubResult.Err -> status = res.message
                                }
                            }
                        } else {
                            scope.launch {
                                when (val f = app.developerGitHub.getFile(owner, repo, entry.path, branch)) {
                                    is GitHubResult.Ok -> {
                                        val saved = withContext(Dispatchers.IO) {
                                            app.developerWorkspace.writeFile(entry.path, f.value.content, saveSnapshot = true)
                                        }
                                        status = when (saved) {
                                            is WorkspaceResult.Ok -> "Pulled ${entry.path} into local workspace."
                                            is WorkspaceResult.Err -> saved.message
                                        }
                                        onLog("GITHUB_PULL_FILE", entry.path, "SUCCESS", "Pulled from $branch")
                                    }
                                    is GitHubResult.Err -> status = f.message
                                }
                            }
                        }
                    }.padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("${if (entry.type == "dir") "[DIR]" else "[FILE]"} ${entry.name}", color = theme.textPrimary)
                    if (entry.type != "dir") Text("Pull", style = MaterialTheme.typography.bodySmall, color = theme.accentPrimary)
                }
            }
        }

        if (pulls.isNotEmpty()) {
            item { Text("Pull Requests", fontWeight = FontWeight.SemiBold, color = theme.textPrimary) }
            items(pulls, key = { it.number }) { pr ->
                Text(
                    "#${pr.number} [${pr.state}] ${pr.title} (${pr.headRef} -> ${pr.baseRef})",
                    style = MaterialTheme.typography.bodySmall,
                    color = theme.textSecondary
                )
            }
        }

        if (runs.isNotEmpty()) {
            item { Text("GitHub Actions Runs", fontWeight = FontWeight.SemiBold, color = theme.textPrimary) }
            items(runs, key = { it.id }) { run ->
                Text(
                    "${run.name} · ${run.branch} · ${run.status}/${run.conclusion}",
                    style = MaterialTheme.typography.bodySmall,
                    color = theme.textSecondary
                )
            }
        }

        if (artifacts.isNotEmpty()) {
            item { Text("Build Artifacts", fontWeight = FontWeight.SemiBold, color = theme.textPrimary) }
            items(artifacts, key = { it.id }) { art ->
                val kb = art.sizeBytes / 1024
                Text(
                    "${art.name} · ${kb} KB${if (art.expired) " [expired]" else ""}",
                    style = MaterialTheme.typography.bodySmall,
                    color = theme.textSecondary
                )
            }
        }
    }
}

@Composable
private fun DevVerifyPanel(
    app: JarvisApp,
    onTouchSession: () -> Boolean,
    onLog: (String, String, String, String) -> Unit
) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()
    var report by remember { mutableStateOf<StaticAuditReport?>(null) }
    var scanning by remember { mutableStateOf(false) }

    fun runScan() {
        if (!onTouchSession()) return
        scanning = true
        scope.launch {
            val res = withContext(Dispatchers.IO) { DeveloperStaticScanner.scan(app.developerWorkspace) }
            report = res
            onLog("STATIC_SCAN", "workspace", "SUCCESS", "${res.filesScanned} files, ${res.criticalCount} critical, ${res.warningCount} warnings.")
            scanning = false
        }
    }

    LaunchedEffect(Unit) { runScan() }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Build, Test & Security Verification", style = MaterialTheme.typography.titleSmall, color = theme.textPrimary)
                IconButton(enabled = !scanning, onClick = { runScan() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Re-scan", tint = theme.accentPrimary)
                }
            }
            Text(
                "Honest notice: On-device static security/permission/dependency scans run directly here. Full Gradle unit tests, Android Lint, and APK compilation require JDK 17 + Android SDK via GitHub Actions.",
                style = MaterialTheme.typography.bodySmall,
                color = theme.textMuted
            )
        }

        report?.let { r ->
            item {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(theme.surface).padding(12.dp)) {
                    Text("Files scanned: ${r.filesScanned}", color = theme.textPrimary, fontWeight = FontWeight.SemiBold)
                    Text("Critical: ${r.criticalCount} · Warnings: ${r.warningCount} · Permissions: ${r.permissions.size} · Dependencies: ${r.dependencies.size}", style = MaterialTheme.typography.bodySmall, color = theme.textSecondary)
                }
            }
            if (r.findings.isEmpty()) {
                item {
                    Text("Clean scan: zero hardcoded secrets, WebView shells, or cleartext HTTP violations detected in workspace.", color = theme.accentPrimary)
                }
            } else {
                items(r.findings) { f ->
                    val tint = when (f.severity) {
                        AuditSeverity.CRITICAL -> theme.accentSecondary
                        AuditSeverity.WARNING -> theme.accentPrimary
                        AuditSeverity.INFO -> theme.textMuted
                    }
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(theme.surface).padding(10.dp)) {
                        Text("[${f.severity}] ${f.rule} — ${f.filePath}:${f.lineNumber}", style = MaterialTheme.typography.labelMedium, color = tint)
                        Text(f.message, style = MaterialTheme.typography.bodySmall, color = theme.textSecondary)
                    }
                }
            }
        }
    }
}

@Composable
private fun DevAuditPanel(
    app: JarvisApp,
    onTouchSession: () -> Boolean,
    onLog: (String, String, String, String) -> Unit
) {
    val theme = LocalJarvisTheme.current
    val scope = rememberCoroutineScope()
    val logs by app.database.developerAuditDao().observeRecent(200).collectAsState(initial = emptyList())
    var confirmClear by remember { mutableStateOf(false) }
    val fmt = remember { SimpleDateFormat("MM-dd HH:mm:ss", Locale.US) }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear Developer Audit Log?") },
            text = { Text("Confirm clearing all stored developer audit entries.") },
            confirmButton = {
                TextButton(onClick = {
                    if (!onTouchSession()) return@TextButton
                    scope.launch(Dispatchers.IO) {
                        app.database.developerAuditDao().clearAll()
                    }
                    onLog("AUDIT_CLEAR", "developer_audit_logs", "INFO", "Audit log cleared by developer.")
                    confirmClear = false
                }) { Text("Clear") }
            },
            dismissButton = { TextButton(onClick = { confirmClear = false }) { Text("Cancel") } }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Developer Audit Log (${logs.size})", style = MaterialTheme.typography.titleSmall, color = theme.textPrimary)
                if (logs.isNotEmpty()) {
                    TextButton(onClick = { confirmClear = true }) { Text("Clear") }
                }
            }
        }
        items(logs, key = { it.id }) { entry ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(theme.surface)
                    .border(1.dp, theme.border, RoundedCornerShape(8.dp))
                    .padding(10.dp)
            ) {
                Text(
                    "${fmt.format(Date(entry.timestamp))} · ${entry.status} · ${entry.action}",
                    style = MaterialTheme.typography.labelMedium,
                    color = if (entry.status == "DENIED" || entry.status == "FAILED") theme.accentSecondary else theme.accentPrimary
                )
                Text("${entry.actor} -> ${entry.target}", style = MaterialTheme.typography.bodySmall, color = theme.textPrimary)
                Text(entry.detail, style = MaterialTheme.typography.bodySmall, color = theme.textMuted)
            }
        }
    }
}
