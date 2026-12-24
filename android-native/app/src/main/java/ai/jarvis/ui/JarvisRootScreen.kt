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
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import ai.jarvis.core.database.MemoryEntity
import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.designsystem.LocalJarvisTheme
import ai.jarvis.core.designsystem.isValidThemeHex
import ai.jarvis.core.designsystem.parseThemeColor
import ai.jarvis.core.preferences.JarvisSettings
import ai.jarvis.feature.voice.VoiceController
import java.util.Locale

private val LANGUAGE_OPTIONS = listOf("Auto", "Hinglish", "Hindi", "English")

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun JarvisRootScreen(viewModel: JarvisViewModel, settings: JarvisSettings) {
    val theme = LocalJarvisTheme.current
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val currentTab by viewModel.currentTab.collectAsState()
    val inputText by viewModel.inputText.collectAsState()
    val isSending by viewModel.isSending.collectAsState()
    val isListening by viewModel.isListening.collectAsState()
    val voiceStatus by viewModel.voiceStatus.collectAsState()
    val messages by viewModel.messages.collectAsState()
    val memories by viewModel.memories.collectAsState()
    val tasks by viewModel.tasks.collectAsState()
    val deviceReport by viewModel.deviceReport.collectAsState()
    val deviceRefreshing by viewModel.deviceRefreshing.collectAsState()
    val deviceActionStatus by viewModel.deviceActionStatus.collectAsState()
    val torchOn by viewModel.torchOn.collectAsState()

    var showClearChatDialog by remember { mutableStateOf(false) }
    var editingMemory by remember { mutableStateOf<MemoryEntity?>(null) }

    val voiceController = remember(context) {
        VoiceController(
            context = context,
            onResult = { spoken -> viewModel.appendVoiceText(spoken) },
            onError = { msg -> viewModel.setVoiceStatus(msg) },
            onListeningChanged = { active -> viewModel.setListening(active) }
        )
    }

    // Immediately stop microphone and TTS whenever the app goes to background or screen locks
    DisposableEffect(lifecycleOwner, voiceController) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_STOP) {
                voiceController.stopListening()
                voiceController.stopSpeaking()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            voiceController.release()
        }
    }

    val micPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            voiceController.startListening(settings.languagePref == "Hindi")
        } else {
            viewModel.setVoiceStatus("Microphone permission denied. Type your command instead.")
        }
    }

    if (showClearChatDialog) {
        AlertDialog(
            onDismissRequest = { showClearChatDialog = false },
            title = { Text("Clear Chat History?") },
            text = { Text("Sabhi saved chat messages device se delete ho jayenge. Tasks aur Memories safe rahenge.") },
            confirmButton = {
                TextButton(onClick = {
                    showClearChatDialog = false
                    viewModel.clearChat()
                }) { Text("Clear") }
            },
            dismissButton = {
                TextButton(onClick = { showClearChatDialog = false }) { Text("Cancel") }
            }
        )
    }

    editingMemory?.let { target ->
        var editTitle by remember(target.id) { mutableStateOf(target.title) }
        var editContent by remember(target.id) { mutableStateOf(target.content) }
        AlertDialog(
            onDismissRequest = { editingMemory = null },
            title = { Text("Edit Memory") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = editTitle,
                        onValueChange = { editTitle = it },
                        label = { Text("Title") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editContent,
                        onValueChange = { editContent = it },
                        label = { Text("Content") },
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 4
                    )
                }
            },
            confirmButton = {
                TextButton(
                    enabled = editContent.isNotBlank(),
                    onClick = {
                        viewModel.updateMemory(target, editTitle, editContent)
                        editingMemory = null
                    }
                ) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { editingMemory = null }) { Text("Cancel") }
            }
        )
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
                        Text(
                            "JARVIS AI",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "${theme.name} · Made in Rajasthan, India",
                            style = MaterialTheme.typography.bodySmall,
                            color = theme.textMuted
                        )
                    }
                },
                actions = {
                    if (currentTab == RootTab.CHAT && messages.isNotEmpty()) {
                        IconButton(onClick = { showClearChatDialog = true }) {
                            Icon(
                                Icons.Default.Delete,
                                contentDescription = "Clear Chat",
                                tint = theme.textSecondary
                            )
                        }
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
                        RootTab.DEVELOPER -> Icons.Default.Code
                        RootTab.SETTINGS -> Icons.Default.Settings
                    }
                    NavigationBarItem(
                        selected = currentTab == tab,
                        onClick = { viewModel.selectTab(tab) },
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
                    val listState = rememberLazyListState()
                    LaunchedEffect(messages.size) {
                        if (messages.isNotEmpty()) {
                            listState.animateScrollToItem(messages.lastIndex)
                        }
                    }

                    Column(modifier = Modifier.fillMaxSize()) {
                        LazyColumn(
                            state = listState,
                            modifier = Modifier.weight(1f).fillMaxWidth(),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (messages.isEmpty()) {
                                item {
                                    Text(
                                        "Namaste! Ek hi chat se sab control karein — Hindi, Hinglish ya English mein.\n\nTry:\n• \"Theme change karke Desert Gold kar do\"\n• \"Battery aur storage check karo\"\n• \"Remember I prefer concise Hinglish answers\"\n• \"Add task Review Android release checklist\"",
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
                                                onClick = {
                                                    voiceController.speak(
                                                        msg.content,
                                                        settings.speechRate,
                                                        settings.languagePref == "Hindi"
                                                    )
                                                },
                                                modifier = Modifier.size(24.dp)
                                            ) {
                                                Icon(
                                                    Icons.Default.VolumeUp,
                                                    contentDescription = "Speak",
                                                    tint = theme.accentSecondary
                                                )
                                            }
                                        }
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    Text(msg.content, color = theme.textPrimary, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                            if (isSending) {
                                item(key = "sending-indicator") {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                            .background(theme.surface)
                                            .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                            .padding(12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(18.dp),
                                            strokeWidth = 2.dp,
                                            color = theme.accentPrimary
                                        )
                                        Text(
                                            "JARVIS AI soch raha hai…",
                                            color = theme.textSecondary,
                                            style = MaterialTheme.typography.bodySmall
                                        )
                                    }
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
                                onValueChange = { viewModel.updateInput(it) },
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
                                    tint = theme.accentSecondary
                                )
                            }
                            if (isSending) {
                                IconButton(onClick = { viewModel.cancelActiveRequest() }) {
                                    Icon(
                                        Icons.Default.Stop,
                                        contentDescription = "Cancel Request",
                                        tint = theme.accentSecondary
                                    )
                                }
                            } else {
                                IconButton(
                                    onClick = {
                                        viewModel.sendChat(inputText) { reply, rate, hindi ->
                                            voiceController.speak(reply, rate, hindi)
                                        }
                                    },
                                    enabled = inputText.isNotBlank()
                                ) {
                                    Icon(
                                        Icons.AutoMirrored.Filled.Send,
                                        contentDescription = "Send",
                                        tint = theme.accentSecondary
                                    )
                                }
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
                            Text(
                                "Tasks & Reminders (${tasks.size})",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                            Spacer(Modifier.height(8.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                OutlinedTextField(
                                    value = newTask,
                                    onValueChange = { newTask = it },
                                    placeholder = { Text("New task...") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(Modifier.width(8.dp))
                                Button(
                                    enabled = newTask.isNotBlank(),
                                    onClick = {
                                        viewModel.addTask(newTask)
                                        newTask = ""
                                    }
                                ) { Text("Add") }
                            }
                        }
                        if (tasks.isEmpty()) {
                            item {
                                Text(
                                    "Abhi koi task nahi hai. Upar add karein ya chat mein \"Add task ...\" likhein.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = theme.textMuted
                                )
                            }
                        }
                        items(tasks, key = { it.id }) { task ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .background(theme.surface)
                                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .clickable { viewModel.toggleTask(task.id, !task.done) }
                                    .padding(start = 14.dp, top = 8.dp, bottom = 8.dp, end = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        task.title,
                                        color = if (task.done) theme.textMuted else theme.textPrimary
                                    )
                                    Text(
                                        if (task.done) "Done · tap to reopen" else "Open · tap to complete",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (task.done) theme.accentSecondary else theme.textMuted
                                    )
                                }
                                IconButton(onClick = { viewModel.deleteTask(task.id) }) {
                                    Icon(
                                        Icons.Default.Delete,
                                        contentDescription = "Delete Task",
                                        tint = theme.textMuted
                                    )
                                }
                            }
                        }
                        item {
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                            Text(
                                "Saved Memories (${memories.size})",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                        }
                        if (memories.isEmpty()) {
                            item {
                                Text(
                                    "Abhi koi memory saved nahi hai. Chat mein \"Remember ...\" ya \"Yaad rakho ...\" bolein.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = theme.textMuted
                                )
                            }
                        }
                        items(memories, key = { it.id }) { memory ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .background(theme.surface)
                                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .padding(start = 12.dp, top = 10.dp, bottom = 10.dp, end = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(memory.title, fontWeight = FontWeight.SemiBold, color = theme.textPrimary)
                                    Text(memory.content, style = MaterialTheme.typography.bodySmall, color = theme.textSecondary)
                                }
                                IconButton(onClick = { editingMemory = memory }) {
                                    Icon(
                                        Icons.Default.Edit,
                                        contentDescription = "Edit Memory",
                                        tint = theme.textSecondary
                                    )
                                }
                                IconButton(onClick = { viewModel.deleteMemory(memory.id) }) {
                                    Icon(
                                        Icons.Default.Delete,
                                        contentDescription = "Delete Memory",
                                        tint = theme.textMuted
                                    )
                                }
                            }
                        }
                    }
                }

                RootTab.DIAGNOSTICS -> {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "Native Android Diagnostics",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                            IconButton(
                                onClick = { viewModel.refreshDeviceReport() },
                                enabled = !deviceRefreshing
                            ) {
                                if (deviceRefreshing) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(18.dp),
                                        strokeWidth = 2.dp,
                                        color = theme.accentPrimary
                                    )
                                } else {
                                    Icon(
                                        Icons.Default.Refresh,
                                        contentDescription = "Refresh Diagnostics",
                                        tint = theme.accentSecondary
                                    )
                                }
                            }
                        }

                        val report = deviceReport
                        if (report == null) {
                            Text("Reading device sensors…", color = theme.textMuted)
                        } else {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .background(theme.surface)
                                    .border(1.dp, theme.border, RoundedCornerShape(theme.cornerRadiusDp.dp))
                                    .padding(14.dp)
                            ) {
                                Text(
                                    report.toDisplaySummary(),
                                    color = theme.textSecondary,
                                    style = MaterialTheme.typography.bodyMedium
                                )
                            }
                        }

                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(onClick = { viewModel.toggleTorch() }) {
                                Text(if (torchOn) "Flashlight Off" else "Flashlight On")
                            }
                            OutlinedButton(onClick = { viewModel.openWifiSettings() }) { Text("Wi-Fi") }
                            OutlinedButton(onClick = { viewModel.openBluetoothSettings() }) { Text("Bluetooth") }
                        }

                        if (!deviceActionStatus.isNullOrBlank()) {
                            Text(
                                deviceActionStatus.orEmpty(),
                                color = theme.accentSecondary,
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                }

                RootTab.DEVELOPER -> {
                    DeveloperModeScreen(
                        app = viewModel.app,
                        settings = settings
                    )
                }

                RootTab.SETTINGS -> {
                    var apiKeyInput by remember { mutableStateOf("") }
                    var themeSearch by remember { mutableStateOf("") }
                    var themeButtonHex by remember(settings.customAccentHex) { mutableStateOf(settings.customAccentHex) }
                    var themeButtonTextHex by remember(settings.customButtonTextHex) { mutableStateOf(settings.customButtonTextHex) }
                    var themeIconHex by remember(settings.customIconHex) { mutableStateOf(settings.customIconHex) }
                    var themeBorderHex by remember(settings.customButtonBorderHex) { mutableStateOf(settings.customButtonBorderHex) }
                    var themeStudioMessage by remember { mutableStateOf("") }

                    val previewButtonColor = parseThemeColor(themeButtonHex) ?: theme.accentPrimary
                    val previewButtonTextColor = parseThemeColor(themeButtonTextHex) ?: theme.onAccent
                    val previewIconColor = parseThemeColor(themeIconHex) ?: theme.accentSecondary
                    val previewBorderColor = parseThemeColor(themeBorderHex) ?: theme.border
                    var keySavedNote by remember {
                        mutableStateOf(
                            viewModel.keyVaultLastError()
                                ?: if (viewModel.hasGeminiApiKey()) {
                                    "Encrypted key stored (${viewModel.maskedKeyHint()}) in Android Keystore."
                                } else {
                                    "No API key stored yet."
                                }
                        )
                    }

                    val filteredThemes = remember(themeSearch) {
                        val q = themeSearch.trim().lowercase()
                        if (q.isEmpty()) JarvisThemes.all
                        else JarvisThemes.all.filter {
                            it.name.lowercase().contains(q) ||
                                it.tagline.lowercase().contains(q) ||
                                it.number.toString() == q
                        }
                    }

                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        item {
                            Text(
                                "API Key Vault (Android Keystore)",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                            Text(keySavedNote, style = MaterialTheme.typography.bodySmall, color = theme.textMuted)
                            Spacer(Modifier.height(6.dp))
                            OutlinedTextField(
                                value = apiKeyInput,
                                onValueChange = { apiKeyInput = it },
                                visualTransformation = PasswordVisualTransformation(),
                                placeholder = { Text("Enter your Gemini API key") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    enabled = apiKeyInput.isNotBlank(),
                                    onClick = {
                                        val ok = viewModel.saveGeminiApiKey(apiKeyInput)
                                        if (ok) {
                                            apiKeyInput = ""
                                            keySavedNote = "Saved encrypted (${viewModel.maskedKeyHint()}) with AES-256-GCM."
                                        } else {
                                            keySavedNote = viewModel.keyVaultLastError()
                                                ?: "Failed to store key in Android Keystore."
                                        }
                                    }
                                ) { Text("Save Key") }
                                OutlinedButton(onClick = {
                                    val ok = viewModel.clearGeminiApiKey()
                                    keySavedNote = if (ok) {
                                        "API key cleared from Android Keystore."
                                    } else {
                                        viewModel.keyVaultLastError() ?: "Could not clear key."
                                    }
                                }) { Text("Clear") }
                            }
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                        }

                        item {
                            Text("Assistant Language", style = MaterialTheme.typography.titleMedium, color = theme.textPrimary)
                            Spacer(Modifier.height(6.dp))
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                LANGUAGE_OPTIONS.forEach { lang ->
                                    FilterChip(
                                        selected = settings.languagePref == lang,
                                        onClick = { viewModel.setLanguage(lang) },
                                        label = { Text(lang) }
                                    )
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            Text(
                                "Speech Rate: ${String.format(Locale.US, "%.1fx", settings.speechRate)}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = theme.textPrimary
                            )
                            Slider(
                                value = settings.speechRate,
                                onValueChange = { viewModel.setSpeechRate(it) },
                                valueRange = 0.7f..1.5f
                            )
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                        }

                        item {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("AMOLED Pure Black", color = theme.textPrimary)
                                Switch(checked = settings.amoledMode, onCheckedChange = viewModel::setAmoled)
                            }
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Large Text", color = theme.textPrimary)
                                Switch(checked = settings.largeText, onCheckedChange = viewModel::setLargeText)
                            }
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Reduce Motion", color = theme.textPrimary)
                                Switch(checked = settings.reduceMotion, onCheckedChange = viewModel::setReduceMotion)
                            }
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Auto-Speak Replies", color = theme.textPrimary)
                                Switch(checked = settings.autoSpeak, onCheckedChange = viewModel::setAutoSpeak)
                            }
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Offline-Only Mode", color = theme.textPrimary)
                                Switch(checked = settings.offlineOnly, onCheckedChange = viewModel::setOfflineOnly)
                            }
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                            Text(
                                "Theme Studio",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                            Text(
                                "Keep the clean JARVIS Ultra Pro Max look. Customize every app button together, plus button text, icons and outlines. Use HEX colours such as #3B82F6.",
                                style = MaterialTheme.typography.bodySmall,
                                color = theme.textMuted
                            )
                            OutlinedTextField(
                                value = themeButtonHex,
                                onValueChange = { themeButtonHex = it },
                                label = { Text("All button backgrounds") },
                                placeholder = { Text("Theme default") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = themeButtonTextHex,
                                onValueChange = { themeButtonTextHex = it },
                                label = { Text("Button text colour") },
                                placeholder = { Text("Theme default") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = themeIconHex,
                                onValueChange = { themeIconHex = it },
                                label = { Text("Button and action icon colour") },
                                placeholder = { Text("Theme default") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = themeBorderHex,
                                onValueChange = { themeBorderHex = it },
                                label = { Text("Button and outline colour") },
                                placeholder = { Text("Theme default") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(44.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(previewButtonColor)
                                        .border(1.dp, previewBorderColor, RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("Button preview", color = previewButtonTextColor, fontWeight = FontWeight.SemiBold)
                                }
                                Icon(
                                    Icons.Default.Settings,
                                    contentDescription = "Theme icon preview",
                                    tint = previewIconColor,
                                    modifier = Modifier.size(26.dp)
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = {
                                    val values = listOf(themeButtonHex, themeButtonTextHex, themeIconHex, themeBorderHex)
                                    if (values.any { it.isNotBlank() && !isValidThemeHex(it) }) {
                                        themeStudioMessage = "Invalid HEX value. Use #RRGGBB or #AARRGGBB."
                                    } else {
                                        viewModel.setThemeColors(
                                            buttonHex = themeButtonHex.trim(),
                                            buttonTextHex = themeButtonTextHex.trim(),
                                            iconHex = themeIconHex.trim(),
                                            buttonBorderHex = themeBorderHex.trim()
                                        )
                                        themeStudioMessage = "Theme colours saved."
                                    }
                                }) { Text("Save Colours") }
                                OutlinedButton(onClick = {
                                    viewModel.resetThemeColors()
                                    themeButtonHex = ""
                                    themeButtonTextHex = ""
                                    themeIconHex = ""
                                    themeBorderHex = ""
                                    themeStudioMessage = "Using selected theme defaults."
                                }) { Text("Reset") }
                            }
                            if (themeStudioMessage.isNotBlank()) {
                                Text(themeStudioMessage, color = theme.textSecondary, style = MaterialTheme.typography.bodySmall)
                            }
                            HorizontalDivider(color = theme.border, modifier = Modifier.padding(vertical = 8.dp))
                            Text(
                                "All 20 Native Themes (${filteredThemes.size}/20)",
                                style = MaterialTheme.typography.titleMedium,
                                color = theme.textPrimary
                            )
                            Spacer(Modifier.height(6.dp))
                            OutlinedTextField(
                                value = themeSearch,
                                onValueChange = { themeSearch = it },
                                placeholder = { Text("Search themes (e.g. Desert Gold, Matrix)...") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        items(filteredThemes, key = { it.id }) { spec ->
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
                                    .clickable { viewModel.setTheme(spec.id) }
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        "${spec.number}. ${spec.name}",
                                        fontWeight = FontWeight.SemiBold,
                                        color = spec.textPrimary
                                    )
                                    Text(
                                        spec.tagline,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = spec.textSecondary
                                    )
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
