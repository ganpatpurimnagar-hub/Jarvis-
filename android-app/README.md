# JARVIS AI — Native Android starter

This is a separate native Kotlin + Jetpack Compose app under `android-app/`. The existing React/Express web app remains untouched.

- Application ID: `com.jishantgoswami.jarvisai`
- Minimum Android: 8.0 (API 26)
- Build: `gradle assembleDebug` from this directory
- AI photo/video generation: intentionally excluded.

Important: this first native build is a UI/build foundation. Live Gemini/API calls, encrypted key storage, and the broader feature set are not implemented yet. Do not treat the API key field as secure storage.
