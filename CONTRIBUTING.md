# Contributing to JARVIS AI

Thank you for helping improve **JARVIS AI** (owned by Jishant Goswami, Made in Rajasthan, India).

## Rules
1. Keep the official app name strictly `JARVIS AI` (no Ultra, Pro, Max, or numeric suffixes).
2. Do not add AI photo generation, AI video generation, or hidden background microphone capture.
3. Do not commit API keys, signing keystores, `local.properties`, or personal credentials.
4. Do not mark features `VERIFIED` or tests passed unless actually executed.
5. Respect central theme design tokens — never hardcode one-off surface or text colors inside feature modules.

## Verification Before Pull Request
- Run `npm run lint` and `npm run build` for the web command hub.
- Run `./gradlew testDebugUnitTest lintDebug assembleDebug` for the native Android Kotlin repository.
