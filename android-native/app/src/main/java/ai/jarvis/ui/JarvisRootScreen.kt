package ai.jarvis.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import ai.jarvis.JarvisApp
import ai.jarvis.core.database.MemoryEntity
import ai.jarvis.core.database.MessageEntity
import ai.jarvis.core.database.TaskEntity
import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.designsystem.LocalJarvisTheme
import ai.jarvis.core.preferences.JarvisSettings
import ai.jarvis.feature.voice.VoiceController
import kotlinx.coroutines.launch
import java.util.UUID

private enum class RootTab(val label: String) {
    CHAT("Chat"),
    TASKS("Tasks"),
    DIAGNOSTICS("Device"),
    SETTINGS("Settings")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JarvisRootScreen(app: JarvisApp, settings: JarvisSettings) {
    val theme = LocalJarvisTheme.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var currentTab by remember { mutableStateOf(RootTab.CHAT) }
    var inputText by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }
    var isListening by remember { mutableStateOf(false) }
    var voiceStatus by remember { mutableStateOf<String?>(null) }
    var torchOn by remember { mutableStateOf(false) }

    val messages by app.database.messageDao().observeAll().collectAsState(initial = emptyList())
    val memories by app.database.memoryDao().observeAll().collectAsState(initial = emptyList())
    val tasks by app.database.taskDao().observeAll().collectAsState(initial = emptyList())

    val voiceController = remember {
        VoiceController(
            context = context,
            onResult = { spoken -> inputText = if (inputText.isBlank()) spoken else "$inputText $spoken" },
            onError = { msg -> voiceStatus = msg },
            onListeningChanged = { active -> isListening = active }
        )
    }
    DisposableEffect(Unit) {
        onDispose { voiceController.release() }
    }

    val micPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            voiceController.startListening(settings.languagePref == "Hindi")
        } else {
            voiceStatus = "Microphone permission denied. Type your command instead."
        }
    }

    val cameraPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            torchOn = app.deviceDiagnostics.toggleTorch(true)
            if (!torchOn) voiceStatus = "No compatible flashlight is available on this device."
        } else {
            voiceStatus = "Camera permission denied. Flashlight was not enabled."
        }
    }

    fun sendChat(raw: String) {
        val text = raw.trim()
        if (text.isBlank() || isSending) return
        inputText = ""
        voiceStatus = null

        scope.launch {
            isSending = true
            try {
                val now = System.currentTimeMillis()
                app.database.messageDao().insert(
                    MessageEntity(UUID.randomUUID().toString(), "user", text, "User Input", now)
                )

                // Instant local one-chat controls (zero latency, works offline!)
                val lower = text.lowercase()
                val matchedTheme = if (lower.contains("theme")) JarvisThemes.find(lower) else null
                val replyPair = when {
                    matchedTheme != null -> {
                        app.settingsStore.setTheme(matchedTheme.id)
                        "Theme turant ${matchedTheme.name} par switch kar diya gaya hai." to "Theme Switch"
                    }
                    lower.contains("battery") || lower.contains("storage") -> {
                        val report = app.deviceDiagnostics.readReport()
                        "Device: ${report.model}\nOS: ${report.androidVersion}\nBattery: ${report.batteryPercent}% (${if (report.isCharging) "Charging" else "Not charging"})\nFree Storage: ${report.freeStorageGb} GB / ${report.totalStorageGb} GB\nNetwork: ${report.networkStatus}" to "Native Diagnostics"
                    }
                    lower.startsWith("remember ") || lower.contains("yaad rakho") -> {
                        val clean = text.replace(Regex("^(remember|yaad rakho)\\s*", RegexOption.IGNORE_CASE), "")
                        app.database.memoryDao().upsert(
                            MemoryEntity(UUID.randomUUID().toString(), clean.take(40), clean, "Preference", now)
                        )
                        "Memory mein save kar diya: $clean" to "Memory Saved"
                    }
                    else -> {
                        val out = app.orchestrator.respond(text, settings.languagePref, settings.offlineOnly)
                        out.text to out.intent
                    }
                }

                app.database.messageDao().insert(
                    MessageEntity(UUID.randomUUID().toString(), "assistant", replyPair.first, replyPair.second, System.currentTimeMillis())
                )
                if (settings.autoSpeak) {
                    voiceController.speak(replyPair.first, settings.speechRate, settings.languagePref == "Hindi")
                }
            } catch (error: Exception) {
                if (error is kotlinx.coroutines.CancellationException) throw error
                val safeMessage = error.message?.take(180)?.takeIf { it.isNotBlank() }
                    ?: "Please check the device state and try again."
                runCatching {
                    app.database.messageDao().insert(
                        MessageEntity(
                            UUID.randomUUID().toString(),
                            "assistant",
                            "JARVIS could not complete that request: $safeMessage",
                            "Runtime Error",
                            System.currentTimeMillis()
                        )
                    )
                }
            } finally {
                isSending = false
            }
        }
    }

    Scaffold(
        containerColor = theme.canvas,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = theme.surface,
                    titleContentColor = theme.textPrimary
                ),
                title = {
                    Column {
                        Text("JARVIS AI", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(
                            "${theme.name} · Made in Rajasthan, India",
                            style = MaterialTheme.typography.bodySmall,
                            color = theme.textMuted
                        )
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = theme.surface) {
                RootTab.entries.forEach { tab ->
                    val icon = when (tab) {
                        RootTab.CHAT -> Icons.Default.Chat
                        RootTab.TASKS -> Icons.Default.Checklist
                        RootTab.DIAGNOSTICS -> Icons.Default.Build
                        RootTab.SETTINGS -> Icons.Default.Settings
                    }
                    NavigationBarItem(
                        selected = currentTab == tab,
                        onClick = { currentTab = tab },
                        icon = { Icon(icon, contentDescription = tab.label) },
                        label = { Text(tab.label) }
                    )
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .imePadding()
        ) {
            when (currentTab) {
                RootTab.CHAT -> {
                    Column(modifier = Modifier.fillMaxSize()) {
                        LazyColumn(
                            modifier = Modifier.weight(1f).fillMaxWidth(),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (messages.isEmpty()) {
                                item {
                                    Text(
                                        "Namaste! Ek hi chat se sab control karein — Hindi, Hinglish ya English mein.\n\nTry:\n• \"Theme change karke Desert Gold kar do\"\n• \"Battery aur storage check karo\"\n• \"Remember I prefer concise Hinglish answers\"",
                                        color = theme.textSecondary,
                                        style = MaterialTheme.typography.bodyMedium
                                    )
                                }
                            }
                            items(messages, key = { it.id }) { msg ->
                                val isUser = msg.role == "user"
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                        .background(if (isUser) theme.surfaceSubtle else theme.surface)
                                        .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                        .padding(12.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            if (isUser) "You" else "JARVIS AI · ${msg.intent}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = theme.textMuted
                                        )
                                        if (!isUser) {
                                            IconButton(
                                                onClick = { voiceController.speak(msg.content, settings.speechRate) },
                                                modifier = Modifier.size(24.dp)
                                            ) {
                                                Icon(Icons.Default.VolumeUp, contentDescription = "Speak", tint = theme.accentPrimary)
                                            }
                                        }
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(msg.content, color = theme.textPrimary, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }

                        if (!voiceStatus.isNullOrBlank()) {
                            Text(
                                voiceStatus.orEmpty(),
                                color = theme.accentSecondary,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                            )
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(theme.surface)
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = inputText,
                                onValueChange = { inputText = it },
                                placeholder = { Text("Ask JARVIS AI...") },
                                modifier = Modifier.weight(1f),
                                maxLines = 3
                            )
                            Spacer(Modifier.width(6.dp))
                            IconButton(onClick = {
                                if (isListening) {
                                    voiceController.stopListening()
                                } else {
                                    val granted = ContextCompat.checkSelfPermission(
                                        context, Manifest.permission.RECORD_AUDIO
                                    ) == PackageManager.PERMISSION_GRANTED
                                    if (granted) voiceController.startListening(settings.languagePref == "Hindi")
                                    else micPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                }
                            }) {
                                Icon(
                                    if (isListening) Icons.Default.MicOff else Icons.Default.Mic,
                                    contentDescription = "Voice Input",
                                    tint = if (isListening) theme.accentSecondary else theme.accentPrimary
                                )
                            }
                            IconButton(onClick = { sendChat(inputText) }, enabled = !isSending && inputText.isNotBlank()) {
                                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send", tint = theme.accentPrimary)
                            }
                        }
                    }
                }

                RootTab.TASKS -> {
                    var newTask by remember { mutableStateOf("") }
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        item {
                            Text("Tasks & Reminders (${tasks.size})", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                            Spacer(Modifier.height(8.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = newTask,
                                    onValueChange = { newTask = it },
                                    placeholder = { Text("New task...") },
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(Modifier.width(8.dp))
                                Button(onClick = {
                                    if (newTask.isNotBlank()) {
                                        val title = newTask.trim()
                                        newTask = ""
                                        scope.launch {
                                            app.database.taskDao().upsert(
                                                TaskEntity(UUID.randomUUID().toString(), title, "Task", false, System.currentTimeMillis())
                                            )
                                        }
                                    }
                                }) { Text("Add") }
                            }
                        }
                        items(tasks, key = { it.id }) { task ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .background(theme.surface)
                                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .clickable { scope.launch { app.database.taskDao().setDone(task.id, !task.done) } }
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(task.title, color = if (task.done) theme.textMuted else theme.textPrimary)
                                Text(if (task.done) "Done" else "Open", color = theme.accentSecondary)
                            }
                        }
                        item {
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                            Text("Saved Memories (${memories.size})", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                        }
                        items(memories, key = { it.id }) { m ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .background(theme.surface)
                                    .padding(12.dp)
                            ) {
                                Text(m.title, fontWeight = FontWeight.SemiBold, color = theme.textPrimary)
                                Text(m.content, style = MaterialTheme.typography.bodySmall, color = theme.textSecondary)
                            }
                        }
                    }
                }

                RootTab.DIAGNOSTICS -> {
                    val report = remember { app.deviceDiagnostics.readReport() }
                    Column(
                        modifier = Modifier.fillMaxSize().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text("Native Android Diagnostics", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                        Text("Device: ${report.model}\nOS: ${report.androidVersion}\nBattery: ${report.batteryPercent}% (${if (report.isCharging) "Charging" else "Discharging"})\nFree Storage: ${report.freeStorageGb} GB / ${report.totalStorageGb} GB\nNetwork: ${report.networkStatus}", color = theme.textSecondary)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = {
                                if (torchOn) {
                                    if (app.deviceDiagnostics.toggleTorch(false)) {
                                        torchOn = false
                                    } else {
                                        voiceStatus = "Could not switch the flashlight off."
                                    }
                                } else if (ContextCompat.checkSelfPermission(
                                        context, Manifest.permission.CAMERA
                                    ) == PackageManager.PERMISSION_GRANTED
                                ) {
                                    torchOn = app.deviceDiagnostics.toggleTorch(true)
                                    if (!torchOn) voiceStatus = "No compatible flashlight is available on this device."
                                } else {
                                    cameraPermLauncher.launch(Manifest.permission.CAMERA)
                                }
                            }) { Text(if (torchOn) "Flashlight Off" else "Flashlight On") }
                            OutlinedButton(onClick = { app.deviceDiagnostics.openWifiSettings() }) { Text("Wi-Fi") }
                            OutlinedButton(onClick = { app.deviceDiagnostics.openBluetoothSettings() }) { Text("Bluetooth") }
                        }
                    }
                }

                RootTab.SETTINGS -> {
                    var apiKeyInput by remember { mutableStateOf("") }
                    var keySavedNote by remember { mutableStateOf(if (app.keyVault.hasGeminiApiKey()) "Encrypted key stored in Android Keystore." else "No API key stored yet.") }

                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        item {
                            Text("API Key Vault (Android Keystore)", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                            Text(keySavedNote, style = MaterialTheme.typography.bodySmall, color = theme.textMuted)
                            Spacer(Modifier.height(6.dp))
                            OutlinedTextField(
                                value = apiKeyInput,
                                onValueChange = { apiKeyInput = it },
                                visualTransformation = PasswordVisualTransformation(),
                                placeholder = { Text("Enter your Gemini API key") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = {
                                    if (apiKeyInput.isNotBlank()) {
                                        app.keyVault.saveGeminiApiKey(apiKeyInput)
                                        apiKeyInput = ""
                                        keySavedNote = "Saved encrypted with AES-256-GCM."
                                    }
                                }) { Text("Save Key") }
                                OutlinedButton(onClick = {
                                    app.keyVault.clearGeminiApiKey()
                                    keySavedNote = "API key cleared."
                                }) { Text("Clear") }
                            }
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                        }

                        item {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("AMOLED Pure Black", color = theme.textPrimary)
                                Switch(checked = settings.amoledMode, onCheckedChange = { v -> scope.launch { app.settingsStore.setAmoled(v) } })
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("Large Text", color = theme.textPrimary)
                                Switch(checked = settings.largeText, onCheckedChange = { v -> scope.launch { app.settingsStore.setLargeText(v) } })
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("Auto-Speak Replies", color = theme.textPrimary)
                                Switch(checked = settings.autoSpeak, onCheckedChange = { v -> scope.launch { app.settingsStore.setAutoSpeak(v) } })
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("Offline-Only Mode", color = theme.textPrimary)
                                Switch(checked = settings.offlineOnly, onCheckedChange = { v -> scope.launch { app.settingsStore.setOfflineOnly(v) } })
                            }
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                            Text("All 20 Native Themes", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                        }

                        items(JarvisThemes.all, key = { it.id }) { spec ->
                            val selected = settings.themeId == spec.id
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(spec.cornerRadiusDp.dp))
                                    .background(spec.surface)
                                    .border(
                                        if (selected) 2.dp else 1.dp,
                                        if (selected) spec.accentPrimary else spec.border,
                                        RoundedCornerShape(spec.cornerRadiusDp.dp)
                                    )
                                    .clickable { scope.launch { app.settingsStore.setTheme(spec.id) } }
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${spec.number}. ${spec.name}", fontWeight = FontWeight.SemiBold, color = spec.textPrimary)
                                    Text(spec.tagline, style = MaterialTheme.typography.bodySmall, color = spec.textSecondary)
                                }
                                Box(
                                    modifier = Modifier
                                        .size(22.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(spec.accentPrimary)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
