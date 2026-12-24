package ai.jarvis.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import ai.jarvis.JarvisApp
import ai.jarvis.core.database.MemoryEntity
import ai.jarvis.core.database.MessageEntity
import ai.jarvis.core.database.TaskEntity
import ai.jarvis.core.designsystem.JarvisThemes
import ai.jarvis.core.device.DeviceActionResult
import ai.jarvis.core.device.NativeDeviceReport
import ai.jarvis.core.preferences.JarvisSettings
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class RootTab(val label: String) {
    CHAT("Chat"),
    TASKS("Tasks"),
    DIAGNOSTICS("Device"),
    DEVELOPER("Dev"),
    SETTINGS("Settings")
}

class JarvisViewModel(application: Application) : AndroidViewModel(application) {
    val app: JarvisApp = application as JarvisApp

    private val _currentTab = MutableStateFlow(RootTab.CHAT)
    val currentTab: StateFlow<RootTab> = _currentTab.asStateFlow()

    private val _inputText = MutableStateFlow("")
    val inputText: StateFlow<String> = _inputText.asStateFlow()

    private val _isSending = MutableStateFlow(false)
    val isSending: StateFlow<Boolean> = _isSending.asStateFlow()

    private val _isListening = MutableStateFlow(false)
    val isListening: StateFlow<Boolean> = _isListening.asStateFlow()

    private val _voiceStatus = MutableStateFlow<String?>(null)
    val voiceStatus: StateFlow<String?> = _voiceStatus.asStateFlow()

    private val _deviceReport = MutableStateFlow<NativeDeviceReport?>(null)
    val deviceReport: StateFlow<NativeDeviceReport?> = _deviceReport.asStateFlow()

    private val _deviceRefreshing = MutableStateFlow(false)
    val deviceRefreshing: StateFlow<Boolean> = _deviceRefreshing.asStateFlow()

    private val _deviceActionStatus = MutableStateFlow<String?>(null)
    val deviceActionStatus: StateFlow<String?> = _deviceActionStatus.asStateFlow()

    private val _torchOn = MutableStateFlow(false)
    val torchOn: StateFlow<Boolean> = _torchOn.asStateFlow()

    val settings: StateFlow<JarvisSettings> = app.settingsStore.settingsFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), JarvisSettings())

    val messages: StateFlow<List<MessageEntity>> = app.database.messageDao().observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val memories: StateFlow<List<MemoryEntity>> = app.database.memoryDao().observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val tasks: StateFlow<List<TaskEntity>> = app.database.taskDao().observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private var activeChatJob: Job? = null

    init {
        refreshDeviceReport()
    }

    fun selectTab(tab: RootTab) {
        _currentTab.value = tab
        if (tab == RootTab.DIAGNOSTICS && _deviceReport.value == null) {
            refreshDeviceReport()
        }
    }

    fun updateInput(value: String) {
        _inputText.value = value
    }

    fun appendVoiceText(spoken: String) {
        val clean = spoken.trim()
        if (clean.isEmpty()) return
        _inputText.update { current ->
            if (current.isBlank()) clean else "${current.trimEnd()} $clean"
        }
    }

    fun setListening(active: Boolean) {
        _isListening.value = active
    }

    fun setVoiceStatus(message: String?) {
        _voiceStatus.value = message
    }

    fun sendChat(raw: String, onSpeakReply: (String, Float, Boolean) -> Unit) {
        val text = raw.trim()
        if (text.isBlank() || _isSending.value) return

        _inputText.value = ""
        _voiceStatus.value = null
        val currentSettings = settings.value

        activeChatJob = viewModelScope.launch {
            _isSending.value = true
            try {
                val now = System.currentTimeMillis()
                val lower = text.lowercase()

                if (lower == "clear chat") {
                    app.database.messageDao().clearAll()
                    _voiceStatus.value = "Chat history cleared."
                    return@launch
                }

                // Read recent history before inserting current turn
                val recentHistory = app.database.messageDao().getRecent(10)

                app.database.messageDao().insert(
                    MessageEntity(
                        id = UUID.randomUUID().toString(),
                        role = "user",
                        content = text,
                        intent = "User Input",
                        timestamp = now
                    )
                )

                val matchedTheme = if (lower.contains("theme")) JarvisThemes.find(lower) else null
                val replyPair: Pair<String, String> = when {
                    matchedTheme != null -> {
                        app.settingsStore.setTheme(matchedTheme.id)
                        "Theme turant ${matchedTheme.name} par switch kar diya gaya hai." to "Theme Switch"
                    }
                    lower.contains("battery") || lower.contains("storage") || lower.contains("device info") -> {
                        val report = app.deviceDiagnostics.readReportAsync()
                        _deviceReport.value = report
                        report.toDisplaySummary() to "Native Diagnostics"
                    }
                    lower.startsWith("remember ") || lower.contains("yaad rakho") -> {
                        val clean = text.replace(Regex("^(remember|yaad rakho)\\s*", RegexOption.IGNORE_CASE), "").trim()
                        if (clean.isBlank()) {
                            "Kripya batayein ki kya yaad rakhna hai." to "Memory Hint"
                        } else {
                            app.database.memoryDao().upsert(
                                MemoryEntity(
                                    id = UUID.randomUUID().toString(),
                                    title = clean.take(40),
                                    content = clean,
                                    category = "Preference",
                                    updatedAt = now
                                )
                            )
                            "Memory mein save kar diya: $clean" to "Memory Saved"
                        }
                    }
                    lower.startsWith("add task ") || lower.startsWith("task: ") -> {
                        val title = text.replace(Regex("^(add task|task:)\\s*", RegexOption.IGNORE_CASE), "").trim()
                        if (title.isBlank()) {
                            "Kripya task ka naam likhein." to "Task Hint"
                        } else {
                            app.database.taskDao().upsert(
                                TaskEntity(
                                    id = UUID.randomUUID().toString(),
                                    title = title,
                                    category = "Task",
                                    done = false,
                                    createdAt = now
                                )
                            )
                            "Task add kar diya: $title" to "Task Added"
                        }
                    }
                    else -> {
                        val out = app.orchestrator.respond(
                            userMessage = text,
                            languagePref = currentSettings.languagePref,
                            offlineOnly = currentSettings.offlineOnly,
                            history = recentHistory
                        )
                        out.text to out.intent
                    }
                }

                app.database.messageDao().insert(
                    MessageEntity(
                        id = UUID.randomUUID().toString(),
                        role = "assistant",
                        content = replyPair.first,
                        intent = replyPair.second,
                        timestamp = System.currentTimeMillis()
                    )
                )

                if (currentSettings.autoSpeak) {
                    onSpeakReply(
                        replyPair.first,
                        currentSettings.speechRate,
                        currentSettings.languagePref == "Hindi"
                    )
                }
            } catch (_: CancellationException) {
                _voiceStatus.value = "Request cancelled."
            } catch (err: Exception) {
                _voiceStatus.value = "Unexpected error: ${err.javaClass.simpleName}"
            } finally {
                _isSending.value = false
                activeChatJob = null
            }
        }
    }

    fun cancelActiveRequest() {
        activeChatJob?.cancel()
        activeChatJob = null
        _isSending.value = false
    }

    fun clearChat() {
        viewModelScope.launch {
            app.database.messageDao().clearAll()
            _voiceStatus.value = "Chat history cleared."
        }
    }

    fun addTask(rawTitle: String) {
        val title = rawTitle.trim()
        if (title.isBlank()) return
        viewModelScope.launch {
            app.database.taskDao().upsert(
                TaskEntity(
                    id = UUID.randomUUID().toString(),
                    title = title,
                    category = "Task",
                    done = false,
                    createdAt = System.currentTimeMillis()
                )
            )
        }
    }

    fun toggleTask(taskId: String, done: Boolean) {
        viewModelScope.launch {
            app.database.taskDao().setDone(taskId, done)
        }
    }

    fun deleteTask(taskId: String) {
        viewModelScope.launch {
            app.database.taskDao().deleteById(taskId)
        }
    }

    fun updateMemory(memory: MemoryEntity, newTitle: String, newContent: String) {
        val title = newTitle.trim()
        val content = newContent.trim()
        if (content.isBlank()) return
        viewModelScope.launch {
            app.database.memoryDao().upsert(
                memory.copy(
                    title = if (title.isBlank()) content.take(40) else title,
                    content = content,
                    updatedAt = System.currentTimeMillis()
                )
            )
        }
    }

    fun deleteMemory(memoryId: String) {
        viewModelScope.launch {
            app.database.memoryDao().deleteById(memoryId)
        }
    }

    fun refreshDeviceReport() {
        if (_deviceRefreshing.value) return
        viewModelScope.launch {
            _deviceRefreshing.value = true
            try {
                _deviceReport.value = app.deviceDiagnostics.readReportAsync()
            } finally {
                _deviceRefreshing.value = false
            }
        }
    }

    fun toggleTorch() {
        val next = !_torchOn.value
        when (val result = app.deviceDiagnostics.toggleTorch(next)) {
            is DeviceActionResult.Success -> {
                _torchOn.value = next
                _deviceActionStatus.value = result.message
            }
            is DeviceActionResult.Failure -> {
                _deviceActionStatus.value = result.message
            }
        }
    }

    fun openWifiSettings() {
        val result = app.deviceDiagnostics.openWifiSettings()
        _deviceActionStatus.value = when (result) {
            is DeviceActionResult.Success -> result.message
            is DeviceActionResult.Failure -> result.message
        }
    }

    fun openBluetoothSettings() {
        val result = app.deviceDiagnostics.openBluetoothSettings()
        _deviceActionStatus.value = when (result) {
            is DeviceActionResult.Success -> result.message
            is DeviceActionResult.Failure -> result.message
        }
    }

    fun setTheme(themeId: String) {
        viewModelScope.launch { app.settingsStore.setTheme(themeId) }
    }

    fun setThemeColors(
        buttonHex: String,
        buttonTextHex: String,
        iconHex: String,
        buttonBorderHex: String
    ) {
        viewModelScope.launch {
            app.settingsStore.setThemeColors(
                buttonHex = buttonHex,
                buttonTextHex = buttonTextHex,
                iconHex = iconHex,
                buttonBorderHex = buttonBorderHex
            )
        }
    }

    fun resetThemeColors() {
        viewModelScope.launch { app.settingsStore.resetThemeColors() }
    }

    fun setAmoled(enabled: Boolean) {
        viewModelScope.launch { app.settingsStore.setAmoled(enabled) }
    }

    fun setLargeText(enabled: Boolean) {
        viewModelScope.launch { app.settingsStore.setLargeText(enabled) }
    }

    fun setReduceMotion(enabled: Boolean) {
        viewModelScope.launch { app.settingsStore.setReduceMotion(enabled) }
    }

    fun setLanguage(language: String) {
        viewModelScope.launch { app.settingsStore.setLanguage(language) }
    }

    fun setSpeechRate(rate: Float) {
        viewModelScope.launch { app.settingsStore.setSpeechRate(rate) }
    }

    fun setAutoSpeak(enabled: Boolean) {
        viewModelScope.launch { app.settingsStore.setAutoSpeak(enabled) }
    }

    fun setOfflineOnly(enabled: Boolean) {
        viewModelScope.launch { app.settingsStore.setOfflineOnly(enabled) }
    }

    fun saveGeminiApiKey(key: String): Boolean = app.keyVault.saveGeminiApiKey(key)
    fun clearGeminiApiKey(): Boolean = app.keyVault.clearGeminiApiKey()
    fun hasGeminiApiKey(): Boolean = app.keyVault.hasGeminiApiKey()
    fun maskedKeyHint(): String = app.keyVault.maskedKeyHint()
    fun keyVaultLastError(): String? = app.keyVault.lastError

    override fun onCleared() {
        super.onCleared()
        activeChatJob?.cancel()
    }
}
