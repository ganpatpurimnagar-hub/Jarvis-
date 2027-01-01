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
**Pull requests: read and write**, and **Actions: read-only** when workflow runs, job logs, or
artifacts are needed. Install the App only on repositories that JARVIS should be
able to access; the Command Center then applies a second, session-specific repository selection.
The App's installation permissions remain the upper bound. Do not enable permissions for issues,
administration, workflow management, or organization membership for this integration.

Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `APP_URL`, and a random
`SESSION_ENCRYPTION_KEY` of at least 32 characters in the server's environment/secrets manager.
For example, generate the encryption key with `openssl rand -base64 48`. Never put real values in
`.env.example`, frontend variables, logs, or commits. Configure the GitHub App callback URL to the
exact host used by `APP_URL`. Production must use HTTPS. The server stores access/refresh tokens
and session metadata in an AES-256-GCM encrypted file at `GITHUB_SESSION_STORE_PATH` (default
`.data/github-sessions.json`); the directory and file are restricted to the server user. The browser
receives only an expiring HttpOnly, Secure, SameSite=Lax session cookie. Sessions survive server
restarts while their tokens remain valid, provided the same encryption key and persistent storage
are retained. Expired or revoked sessions must reconnect.

The GitHub tab provides repository browsing, source reading and code search, explicitly confirmed
branch creation, file commits on non-default branches, and pull request creation. With Actions:
read-only permission, it lists workflows and runs, displays job status/logs, and streams available
artifacts to the browser. Every write is bound to a selected installed repository and rechecked
against the App's installation permissions. JARVIS does not merge pull requests or write to
`main`/the repository default branch.

### Project workspaces
The **Projects** tab creates local workspace metadata and a confirmed development branch in an
authorized repository. It can also request creation of a public or private repository under the
authenticated GitHub account, then verifies the repository through GitHub before proceeding.
Repository creation depends on the connected GitHub App/user authorization; if GitHub denies it,
configure the App's account authorization as needed. The App must be installed on a new repository
before JARVIS can create its branch and source files.

Technology stacks generate Kotlin/Compose Android, React/Vite, Next.js, static web, Express API,
React PWA, or Godot starter files. The scaffold endpoint checks all target paths before writing,
never replaces differing existing files, and is safe to retry when generated files already match.
Changes are committed on the project's feature branch; the repository default branch is not
modified. Workspaces retain project type, stack, description, branch, tasks, and build history in
browser local storage. Requirement analysis, architecture review, test planning, and failure fixing
are assigned to the existing 25 agents through JARVIS chat; connected external providers are
available for comparison/review only after explicit prompt permission. Branch builds, run status,
job logs, and artifacts are actual GitHub Actions data; a project-specific build runs only if the
repository has a workflow configured for that branch.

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

Exact GitHub App setup:
1. On GitHub, open **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Set the homepage URL to `APP_URL` and set `Callback URL` to exactly
   `${APP_URL}/api/github/callback` (for example, `https://jarvis.example.com/api/github/callback`).
3. Enable **Request user authorization (OAuth) during installation** or equivalent user-authorization
   settings supported by GitHub for your GitHub App.
4. Use minimal repository permissions: **Metadata: Read-only**, **Contents: Read & write**,
   **Pull requests: Read & write**, and **Actions: Read-only** for workflow visibility, job logs,
   and artifact downloads. Do not grant Administration, Secrets, Workflows, Packages, Issues, or
   organization administration.
5. Install the App on only the test and intended repositories, then complete JARVIS authorization
   through `/api/github/connect`.
6. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_ENCRYPTION_KEY`, and `APP_URL` only in
   the server/deployment secret manager. `APP_URL` must be the exact HTTPS origin without a path,
   query string, fragment, or credential.
7. Generate `SESSION_ENCRYPTION_KEY` with `openssl rand -base64 48`, but configure the result only
   as a deployment secret.

Live verification checklist:
- Confirm the GitHub App callback is the exact callback URL above.
- Confirm `/api/github/status` reports `configured: true` and `callbackUrl` without exposing secrets.
- Complete `/api/github/connect` in a browser and confirm `/api/github/status` reports
  `connected: true` with the genuine GitHub login.
- Confirm `/api/github/available-repositories` returns only repositories where the App is installed.
- Read a file and run code search.
- Create `feature/jarvis-live-verification`, create a disposable test file, commit it, and open a PR.
- Attempt unauthorized access without a JARVIS session and with an unselected or unrelated
  repository ID; both must be denied.
- Disconnect, confirm the browser session cookie is removed, verify `revoked` is true where GitHub
  confirms revocation, then reconnect and repeat status and repository checks.

The live account CLI check is separate from JARVIS OAuth: a GitHub CLI login confirms account/API
access, but it does not prove JARVIS OAuth callback, app installation, token exchange, or user
session. Live JARVIS OAuth is complete only after a browser authorization callback and successful
server status/repository checks using real app credentials.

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
