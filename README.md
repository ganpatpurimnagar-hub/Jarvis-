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
5. Type-check, test integrations, and build: `npm run lint && npm test && npm run build`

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

#### GitHub OAuth verification
Live verification requires real `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `APP_URL`, and
`SESSION_ENCRYPTION_KEY` values in the server environment. Start by opening
`https://<app-host>/api/github/connect`, complete the official GitHub App authorization page, and
confirm `/api/github/status` reports `connected: true`. Then install the App on a disposable test
repository, select it, and verify repository listing, file read, code search, branch creation, file
commit, and PR creation through the UI. A write must be attempted only on an explicitly created
feature branch. Revoke/disconnect and confirm the session and repository selection are cleared.
These steps require credentials supplied through the deployment secret manager; they must not be
sent in chat or committed to source. Automated tests cover these flows with a mock GitHub API;
they do not claim a real OAuth callback succeeded unless a live callback was observed.

### AI Store and provider adapters
The **AI Store** tab uses bundled server adapters; it does not download proprietary models. The
Gemini adapter uses the existing `GEMINI_API_KEY` and Gemini Interactions API. The optional OpenAI
adapter uses `OPENAI_API_KEY` and the official OpenAI Chat Completions API; it is separate from
ChatGPT consumer-account login. The UI's Connect action makes a real provider request before
marking that adapter connected. Once connected, these provider adapters can be selected as
additional agents individually or together for response comparison, with model and multi-turn
history support where listed.

Provider API keys are configured only in the server's environment/secrets manager; there is no
browser key-entry or key-storage UI. The integration endpoints never return the keys. Configure
`OPENAI_API_KEY` only when OpenAI API use is intended; provider usage may incur charges. Bundled
adapter installation/connection state is AES-256-GCM encrypted and atomically persisted at
`AI_STORE_STATE_PATH` (default `.data/ai-store-state.json`) using `SESSION_ENCRYPTION_KEY`. State
survives server restarts and is never written as plaintext. The directory and state file are
permission-restricted. Removing or changing the encryption key makes existing encrypted state
unrecoverable and it must be removed/restored together with the key.
Disconnect disables the provider agent but does not revoke or erase its environment-managed key.
ChatGPT account login and a general-purpose GitHub Copilot external agent runtime are marked
unavailable because those are not supported public authentication/API interfaces for this app.
The existing GitHub App repository connector remains separately managed in the **GitHub** tab and
is surfaced in AI Store management. This release's additional AI adapters do not implement
provider tool/function calling.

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
