package ai.jarvis

import android.app.Application
import ai.jarvis.core.ai.JarvisOrchestrator
import ai.jarvis.core.database.JarvisDatabase
import ai.jarvis.core.device.DeviceDiagnostics
import ai.jarvis.core.preferences.SettingsStore
import ai.jarvis.core.security.KeyVault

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

    override fun onCreate() {
        super.onCreate()
        database = JarvisDatabase.getInstance(this)
        settingsStore = SettingsStore(this)
        keyVault = KeyVault(this)
        deviceDiagnostics = DeviceDiagnostics(this)
        orchestrator = JarvisOrchestrator(keyVault)
    }
}
