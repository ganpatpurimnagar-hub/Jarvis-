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
3. Run development server: `npm run dev`
4. Type-check and build: `npm run lint && npm run build`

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
