# JARVIS AI

**Official Name:** JARVIS AI  
**Project Owner:** Jishant Goswami  
**Branding:** Made in Rajasthan, India

JARVIS AI is a modular personal AI assistant featuring one central Hindi, Hinglish, and English chat experience, 20 distinct themes (plus Custom Studio), a searchable 20-category Settings Center (A–T), 25 specialized agents, and a deterministic 100-department × 500-slot (50,000-capability) machine-readable registry.

## Scope & Honest Platform Notes
- **No AI photo generation** and **no AI video generation** anywhere in the codebase or registry.
- **No hidden continuous microphone listening** — voice input is strictly manual and foreground-only.
- **This repository** runs the live React + Express command hub and carries the complete native Android Kotlin / Jetpack Compose architecture blueprint, Room DDL, ThemeEngine spec, and GitHub Actions workflow.
- **Native Android APK builds** require a separate Kotlin/Gradle Android project with JDK 17 and Android SDK (API 26+ target). No fake APK URLs or simulated builds are claimed here.

## Setup (Local Web Hub)
1. Install dependencies: `npm install`
2. Set `GEMINI_API_KEY` in your server environment (never commit real keys or expose them to client code).
3. Configure GitHub App OAuth as described below, if GitHub access is wanted.
4. Run development server: `npm run dev`
5. Type-check, test the GitHub integration, and build: `npm run lint && npm run test:github && npm run build`

### GitHub App connection
Create a **GitHub App** (not a classic OAuth App) and configure its user authorization callback as
`https://<your-app-host>/api/github/callback`. Use the same HTTPS origin for `APP_URL`. Grant only
the repository permissions needed by the user: **Metadata: read-only**, **Contents: read and write**,
and **Pull requests: read and write**. Install the App only on repositories that JARVIS should be
able to access; the Command Center then applies a second, session-specific repository selection.
The App's installation permissions remain the upper bound. Do not enable permissions for issues,
administration, workflows, or organization membership for this integration.

Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `APP_URL`, and a random
`SESSION_ENCRYPTION_KEY` of at least 32 characters in the server's environment/secrets manager.
For example, generate the encryption key with `openssl rand -base64 48`. Never put real values in
`.env.example`, frontend variables, logs, or commits. Configure the GitHub App callback URL to the
exact host used by `APP_URL`. Production must use HTTPS. The server stores access/refresh tokens
encrypted in its in-memory session store, and the browser receives only an expiring HttpOnly,
Secure, SameSite=Lax session cookie. Server restarts invalidate sessions; users can reconnect.

The GitHub tab provides repository browsing, source reading and code search, plus explicitly
confirmed branch creation, file commits on non-default branches, and pull request creation. Every
write is bound to a selected installed repository and rechecked against the App's installation
permissions. JARVIS does not merge pull requests or write to `main`/the repository default branch.

## Free vs Metered Dependencies
- **Free & Open Source:** React, Vite, Tailwind CSS, Express, Lucide Icons, browser Web Speech API (OS/browser dependent), localStorage / Android Room / DataStore.
- **Provider Quotas / Billing Possible:** Gemini API inference, Google Search grounding beyond free tier limits, YouTube Data API v3 (free daily quota capped).

## Machine-Readable Exports
- `GET /api/registry/export/departments`
- `GET /api/registry/export/agents`
- `GET /api/registry/export/permissions`
- `GET /api/registry/export/integrations`
- `GET /api/registry/export/api`
- `GET /api/registry/export/tests`
- `GET /api/registry/export/status`
- `GET /api/registry/export/themes`
- `GET /api/registry/export/dept-001` .. `dept-100`
