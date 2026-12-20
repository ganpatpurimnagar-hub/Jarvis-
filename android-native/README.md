# JARVIS AI — Pure Native Android Project (Kotlin + Jetpack Compose)

**Official Name:** JARVIS AI  
**Creator:** Jishant Goswami  
**Branding:** Made in Rajasthan, India  
**Zero WebView:** 100% native Jetpack Compose + Material 3 + Room + DataStore + Android Keystore.

## Honest Build Note
This AI Studio workspace runs a **Node.js / Web preview container** without Android SDK or Gradle installed, so the `.apk` cannot be compiled inside this preview. All native Kotlin source files inside `android-native/` are real, clean project files ready to open in **Android Studio** or compile via **GitHub Actions**.

## How to Build the Real APK
1. Copy the `android-native/` folder into a fresh GitHub repository or open it directly in **Android Studio (Ladybug / 2024.2+)**.
2. Sync Gradle (JDK 17, compileSdk 35, minSdk 26 / Android 8.0+).
3. Build Debug APK:
   - In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
   - Or CLI: `./gradlew assembleDebug`
4. Output APK path: `app/build/outputs/apk/debug/app-debug.apk`
5. First launch: Open **Settings → API Key Vault** to store your own Gemini API key encrypted inside **Android Keystore (AES-256-GCM)**.

## Included Real Native Features
- **One-Chat Control** (`JarvisRootScreen.kt`) with Hindi/Hinglish/English support.
- **20 Distinct Native Compose Themes** (`ThemeEngine.kt`) with instant switching & DataStore persistence.
- **AMOLED pure black mode**, large text accessibility, auto-speak toggle, and offline-only mode.
- **Room Database** (`JarvisDatabase.kt`) persisting chats, memories, and tasks offline.
- **Android Keystore Vault** (`KeyVault.kt`) encrypting user-supplied API keys.
- **Foreground-Only Voice** (`VoiceController.kt`) using `SpeechRecognizer` & `TextToSpeech` (no hidden background listening).
- **Official Android Diagnostics** (`DeviceDiagnostics.kt`): real battery (`BatteryManager`), storage (`StatFs`), network (`ConnectivityManager`), flashlight torch (`CameraManager`), Wi-Fi & Bluetooth system panels.
- **Strictly Excluded:** No AI photo generation, no AI video generation, no WebView, no hardcoded API keys.
