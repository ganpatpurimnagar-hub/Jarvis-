# Security Policy — JARVIS AI

## Credential Handling
- Never hardcode API keys, tokens, or signing secrets in source code or commits.
- Web hub: `GEMINI_API_KEY` stays strictly in server-side `process.env`.
- Native Android Kotlin blueprint: optional user-supplied keys are encrypted using Android Keystore (`EncryptedSharedPreferences`).

## Permissions & Privacy
- Microphone access is strictly user-triggered in the foreground.
- Sensitive and external actions (Class C/D: messaging, publishing, deleting data, code pushes, transactions) require explicit user approval.
- Logs must redact secrets and private credentials.

## Reporting Issues
Please contact the project owner directly rather than opening a public issue containing sensitive logs or tokens.
