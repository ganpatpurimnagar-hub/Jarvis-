package ai.jarvis

import android.app.Application
import ai.jarvis.core.ai.JarvisOrchestrator
import ai.jarvis.core.database.JarvisDatabase
import ai.jarvis.core.device.DeviceDiagnostics
import ai.jarvis.core.preferences.SettingsStore
import ai.jarvis.core.security.KeyVault
import ai.jarvis.developer.DeveloperAuthManager
import ai.jarvis.developer.DeveloperCodeAssistant
import ai.jarvis.developer.DeveloperGitHubClient
import ai.jarvis.developer.DeveloperWorkspace
import java.io.File

class JarvisApp : Application() {
    lateinit var database: JarvisDatabase
        private set
    lateinit var settingsStore: SettingsStore
        private set
    lateinit var keyVault: KeyVault
        private set
    lateinit var deviceDiagnostics: DeviceDiagnostics
        private set
    lateinit var orchestrator: JarvisOrchestrator
        private set
    lateinit var developerAuth: DeveloperAuthManager
        private set
    lateinit var developerWorkspace: DeveloperWorkspace
        private set
    lateinit var developerGitHub: DeveloperGitHubClient
        private set
    lateinit var developerAssistant: DeveloperCodeAssistant
        private set

    override fun onCreate() {
        super.onCreate()
        database = JarvisDatabase.getInstance(this)
        settingsStore = SettingsStore(this)
        keyVault = KeyVault(this)
        deviceDiagnostics = DeviceDiagnostics(this)
        orchestrator = JarvisOrchestrator(
            keyVault = keyVault,
            isOnlineProvider = deviceDiagnostics::isOnline
        )
        developerAuth = DeveloperAuthManager(this)
        developerWorkspace = DeveloperWorkspace(
            workspaceRoot = File(filesDir, "developer_workspace"),
            historyRoot = File(filesDir, "developer_workspace_history")
        )
        developerGitHub = DeveloperGitHubClient(keyVault)
        developerAssistant = DeveloperCodeAssistant(
            workspace = developerWorkspace,
            orchestrator = orchestrator
        )
    }
}
