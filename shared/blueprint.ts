import { AgentDefinition } from './types.ts';

export const AGENTS: AgentDefinition[] = [
  { id: 'agent-orchestrator', number: 1, name: 'Main JARVIS Orchestrator', role: 'Central planner, intent router, safety gate, and final summarizer.', departmentIds: [1, 14, 18, 19, 30, 38, 39], permissions: ['ORCHESTRATE_AGENTS', 'READ_MEMORY', 'PROPOSE_ACTIONS'], defaultEnabled: true, timeoutSeconds: 45, fallbackAgentId: 'agent-research', description: 'Coordinates all 24 specialized agents through one chat surface and enforces approval rules.' },
  { id: 'agent-research', number: 2, name: 'Research Agent', role: 'Autonomous multi-query synthesis and source comparison.', departmentIds: [42, 43, 44, 45, 47, 48, 49, 50, 51, 52, 53, 54, 71, 81, 82, 85, 89, 93, 95, 100], permissions: ['WEB_SEARCH_GROUNDING', 'READ_URL_CONTEXT'], defaultEnabled: true, timeoutSeconds: 40, fallbackAgentId: 'agent-google-search', description: 'Expands user objectives into structured research angles and compares multiple sources.' },
  { id: 'agent-google-search', number: 3, name: 'Google Search Agent', role: 'Real-time grounded Google Search and citation extraction.', departmentIds: [2], permissions: ['WEB_SEARCH_GROUNDING'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-research', description: 'Executes grounded Google Search queries via server-side Gemini tools and extracts real links.' },
  { id: 'agent-youtube', number: 4, name: 'YouTube Agent', role: 'Video discovery, metadata SEO, transcripts, and content calendars.', departmentIds: [3, 22], permissions: ['WEB_SEARCH_GROUNDING', 'YOUTUBE_DATA_API_OPTIONAL'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-google-search', description: 'Finds relevant tutorials and prepares titles, descriptions, hashtags, and study summaries without claiming unviewed playback.' },
  { id: 'agent-voice', number: 5, name: 'Voice Agent', role: 'Manual microphone input, speech synthesis, Hindi/Hinglish/English flow.', departmentIds: [4, 23], permissions: ['MICROPHONE_FOREGROUND', 'AUDIO_OUTPUT'], defaultEnabled: true, timeoutSeconds: 20, fallbackAgentId: 'agent-orchestrator', description: 'Handles user-triggered voice conversations with zero hidden background listening.' },
  { id: 'agent-phone', number: 6, name: 'Phone Control Agent', role: 'Android intents, brightness, volume, battery, settings shortcuts.', departmentIds: [5, 24], permissions: ['ANDROID_SYSTEM_SETTINGS', 'CAMERA_TORCH', 'ACCESSIBILITY_OPT_IN'], defaultEnabled: true, timeoutSeconds: 15, fallbackAgentId: 'agent-diagnostic', description: 'Maps commands to official permission-gated Android APIs. Reports unavailable browser APIs honestly.' },
  { id: 'agent-memory', number: 7, name: 'Memory Agent', role: 'Long-term preferences, notes lookup, and knowledge graph management.', departmentIds: [7], permissions: ['READ_MEMORY', 'WRITE_MEMORY_LOCAL'], defaultEnabled: true, timeoutSeconds: 15, fallbackAgentId: 'agent-orchestrator', description: 'Stores, edits, searches, and deletes user memories strictly on user-controlled storage.' },
  { id: 'agent-coding', number: 8, name: 'Coding Agent', role: 'Kotlin, TypeScript, Python code generation, debugging, and refactoring.', departmentIds: [8, 26, 56, 66], permissions: ['READ_ATTACHMENTS', 'ANALYZE_CODE'], defaultEnabled: true, timeoutSeconds: 45, fallbackAgentId: 'agent-developer', description: 'Designs clean code, finds bugs, writes unit tests, and reviews diffs without fabricating test runs.' },
  { id: 'agent-github', number: 9, name: 'GitHub Agent', role: 'Repository inspection, PR/issue triage, workflow & APK build checks.', departmentIds: [9, 27, 67], permissions: ['GITHUB_API_TOKEN_OPTIONAL', 'READ_URL_CONTEXT'], defaultEnabled: true, timeoutSeconds: 35, fallbackAgentId: 'agent-coding', description: 'Guides new GitHub repos, Actions workflows, Gradle lint checks, and APK verification honesty.' },
  { id: 'agent-education', number: 10, name: 'Education Agent', role: 'Study timetables, exam prep, spaced repetition, and language coaching.', departmentIds: [11, 25, 46, 72, 73, 94, 96], permissions: ['WRITE_LOCAL_PLANS', 'READ_MEMORY'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-productivity', description: 'Creates tailored timetables and explains concepts in Hindi, Hinglish, or English.' },
  { id: 'agent-productivity', number: 11, name: 'Productivity Agent', role: 'Notes, reminders, tasks, shopping lists, weekly reviews, and routines.', departmentIds: [6, 12, 28, 55, 70, 75, 76, 84, 86, 87, 88, 91], permissions: ['WRITE_LOCAL_TASKS', 'READ_MEMORY'], defaultEnabled: true, timeoutSeconds: 20, fallbackAgentId: 'agent-orchestrator', description: 'Executes reversible local updates to tasks, reminders, notes, and shopping lists from chat.' },
  { id: 'agent-browser', number: 12, name: 'Browser Agent', role: 'Safe web page reading, URL summaries, and bookmark management.', departmentIds: [10, 21, 33], permissions: ['WEB_SEARCH_GROUNDING', 'READ_URL_CONTEXT'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-google-search', description: 'Summarizes permitted public pages while respecting robots rules and authentication.' },
  { id: 'agent-file', number: 13, name: 'File Agent', role: 'File search, metadata inspection, duplicate checks, and backup manifests.', departmentIds: [13], permissions: ['READ_USER_SELECTED_FILES'], defaultEnabled: true, timeoutSeconds: 25, fallbackAgentId: 'agent-document', description: 'Reads only user-attached or user-selected files with clear size/type checks.' },
  { id: 'agent-document', number: 14, name: 'Document Agent', role: 'PDF/TXT/CSV/JSON/MD summarization, comparison, and extraction.', departmentIds: [13, 29], permissions: ['READ_USER_SELECTED_FILES'], defaultEnabled: true, timeoutSeconds: 35, fallbackAgentId: 'agent-file', description: 'Extracts structure, key takeaways, and comparisons from user-supplied documents.' },
  { id: 'agent-news', number: 15, name: 'News Agent', role: 'Verified news digests, timelines, regional Rajasthan/India briefings.', departmentIds: [34, 92], permissions: ['WEB_SEARCH_GROUNDING'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-google-search', description: 'Collects recent grounded updates and highlights source dates and reliability.' },
  { id: 'agent-business', number: 16, name: 'Business Agent', role: 'Business plans, SOPs, lean MVP scoping, and support playbooks.', departmentIds: [35, 74, 77], permissions: ['READ_MEMORY', 'WEB_SEARCH_GROUNDING'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-productivity', description: 'Assists with planning, proposals, customer support templates, and market checks.' },
  { id: 'agent-travel', number: 17, name: 'Travel Agent', role: 'Itineraries, packing lists, public transport notes, and route prep.', departmentIds: [36, 97], permissions: ['WEB_SEARCH_GROUNDING'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-research', description: 'Builds practical travel plans with realistic buffers and Rajasthan local insight.' },
  { id: 'agent-security', number: 18, name: 'Security Agent', role: 'Permission reviews, API-key hygiene, log redaction, and threat literacy.', departmentIds: [16, 32, 59], permissions: ['AUDIT_PERMISSIONS', 'BLOCK_UNSAFE_ACTION'], defaultEnabled: true, timeoutSeconds: 20, fallbackAgentId: 'agent-orchestrator', description: 'Reviews every sensitive Class C/D command and blocks unsafe bypass attempts.' },
  { id: 'agent-automation', number: 19, name: 'Automation Agent', role: 'Multi-step workflow rules, WorkManager jobs, retries, and undo state.', departmentIds: [15, 31, 99], permissions: ['PROPOSE_ACTIONS', 'WORKMANAGER_SCHEDULE'], defaultEnabled: true, timeoutSeconds: 25, fallbackAgentId: 'agent-productivity', description: 'Plans repeatable routines while respecting battery and approval rules.' },
  { id: 'agent-diagnostic', number: 20, name: 'Diagnostic Agent', role: 'Real browser/device checks, API health, storage, and emergency mode.', departmentIds: [17, 20, 37, 40, 57, 62, 83, 90], permissions: ['READ_DEVICE_STATUS'], defaultEnabled: true, timeoutSeconds: 20, fallbackAgentId: 'agent-orchestrator', description: 'Reports real battery/storage/network availability with zero fabricated telemetry.' },
  { id: 'agent-verification', number: 21, name: 'Verification Agent', role: 'Fact-checking, citation integrity, and hallucination checks.', departmentIds: [2, 19, 39], permissions: ['WEB_SEARCH_GROUNDING', 'READ_STEP_LOGS'], defaultEnabled: true, timeoutSeconds: 25, fallbackAgentId: 'agent-google-search', description: 'Cross-checks claims against grounded sources and flags unverified statements.' },
  { id: 'agent-planning', number: 22, name: 'Planning Agent', role: 'Goal decomposition, dependency ordering, and checkpointing.', departmentIds: [1, 19, 75], permissions: ['ORCHESTRATE_AGENTS'], defaultEnabled: true, timeoutSeconds: 25, fallbackAgentId: 'agent-orchestrator', description: 'Breaks broad requests into ordered, resumable subtasks with clear rollback notes.' },
  { id: 'agent-data', number: 23, name: 'Data Analysis Agent', role: 'Math proofs, CSV profiling, spreadsheets, budgets, and inventory math.', departmentIds: [41, 68, 69, 78, 79, 80, 98], permissions: ['READ_USER_SELECTED_FILES'], defaultEnabled: true, timeoutSeconds: 30, fallbackAgentId: 'agent-coding', description: 'Performs structured calculations, budget breakdowns, and spreadsheet formulas.' },
  { id: 'agent-developer', number: 24, name: 'Developer Agent', role: 'Networking, databases, API contracts, testing, and UI/UX audits.', departmentIds: [58, 60, 61, 63, 64, 65], permissions: ['READ_ATTACHMENTS', 'ANALYZE_CODE'], defaultEnabled: true, timeoutSeconds: 35, fallbackAgentId: 'agent-coding', description: 'Produces Room schemas, Retrofit contracts, Gradle configs, and QA checklists.' },
  { id: 'agent-accessibility', number: 25, name: 'Accessibility Agent', role: 'WCAG contrast, font sizing, TalkBack semantics, and assistive UX.', departmentIds: [5, 18, 65], permissions: ['ACCESSIBILITY_OPT_IN'], defaultEnabled: true, timeoutSeconds: 20, fallbackAgentId: 'agent-developer', description: 'Ensures accessible contrast, 44dp+ touch targets, and clear voice/text alternatives.' },
];

export const PERMISSION_REGISTRY = [
  { id: 'PERM_MICROPHONE', androidPermission: 'android.permission.RECORD_AUDIO', risk: 'CLASS_B_REVERSIBLE_LOCAL', trigger: 'User taps microphone button only', webSupport: 'Web Speech API (foreground)', status: 'Active (Foreground Only)' },
  { id: 'PERM_INTERNET', androidPermission: 'android.permission.INTERNET', risk: 'CLASS_A_READ_ONLY', trigger: 'Grounded search & AI backend requests', webSupport: 'Fetch to /api/*', status: 'Active' },
  { id: 'PERM_NETWORK_STATE', androidPermission: 'android.permission.ACCESS_NETWORK_STATE', risk: 'CLASS_A_READ_ONLY', trigger: 'Offline/online detection', webSupport: 'navigator.onLine / Connection API', status: 'Active' },
  { id: 'PERM_NOTIFICATIONS', androidPermission: 'android.permission.POST_NOTIFICATIONS', risk: 'CLASS_B_REVERSIBLE_LOCAL', trigger: 'Reminders & task progress (Android 13+)', webSupport: 'Optional Notification API', status: 'Planned Native' },
  { id: 'PERM_CAMERA_TORCH', androidPermission: 'android.permission.CAMERA', risk: 'CLASS_B_REVERSIBLE_LOCAL', trigger: 'Flashlight toggle shortcut only', webSupport: 'Unavailable in standard browser', status: 'Planned Native' },
  { id: 'PERM_WRITE_SETTINGS', androidPermission: 'android.permission.WRITE_SETTINGS', risk: 'CLASS_D_SENSITIVE', trigger: 'Brightness control via system dialog', webSupport: 'Unavailable in browser', status: 'Planned Native' },
  { id: 'PERM_ACCESSIBILITY', androidPermission: 'BIND_ACCESSIBILITY_SERVICE', risk: 'CLASS_D_SENSITIVE', trigger: 'Explicit opt-in UI assistance only', webSupport: 'Unavailable in browser', status: 'Partially Supported (OS Policy)' },
  { id: 'PERM_NOTIF_LISTENER', androidPermission: 'BIND_NOTIFICATION_LISTENER_SERVICE', risk: 'CLASS_D_SENSITIVE', trigger: 'Explicit opt-in notification digests', webSupport: 'Unavailable in browser', status: 'Planned Native' },
  { id: 'PERM_OVERLAY', androidPermission: 'SYSTEM_ALERT_WINDOW', risk: 'CLASS_D_SENSITIVE', trigger: 'Optional floating assistant panel', webSupport: 'Unavailable in browser', status: 'Planned Native' },
  { id: 'PERM_STORAGE_SAF', androidPermission: 'Storage Access Framework (ACTION_OPEN_DOCUMENT)', risk: 'CLASS_B_REVERSIBLE_LOCAL', trigger: 'User picks file to read/analyze', webSupport: 'HTML file input', status: 'Active' },
  { id: 'PERM_BIOMETRIC', androidPermission: 'android.permission.USE_BIOMETRIC', risk: 'CLASS_D_SENSITIVE', trigger: 'App unlock & sensitive approval', webSupport: 'WebAuthn (device-dependent)', status: 'Planned Native' },
  { id: 'PERM_HIDDEN_MIC', androidPermission: 'Continuous Background Audio', risk: 'CLASS_D_SENSITIVE', trigger: 'Strictly forbidden by JARVIS AI policy', webSupport: 'Blocked', status: 'NOT_SUPPORTED (By Policy)' },
];

export const GLOBAL_SYSTEMS = [
  { id: 1, name: 'Universal Plugin Loader', status: 'DESIGNED', note: 'Module manifest interface with strict permission validation.' },
  { id: 2, name: 'Dynamic Agent Registration', status: 'IMPLEMENTED', note: '25 agents registered via shared agent registry.' },
  { id: 3, name: 'Cross-Department Task Routing', status: 'IMPLEMENTED', note: 'Server orchestrator routes each prompt to matching department IDs.' },
  { id: 4, name: 'Multi-Agent Collaboration', status: 'IMPLEMENTED', note: 'Multi-agent handoff log displayed per conversation turn.' },
  { id: 5, name: 'Autonomous Research Planning', status: 'IMPLEMENTED', note: 'Query expansion and Google Search grounding active.' },
  { id: 6, name: 'Task Recovery and Resume', status: 'PARTIALLY_SUPPORTED', note: 'Conversation and local task state persist across refreshes.' },
  { id: 7, name: 'Smart Resource Scheduling', status: 'DESIGNED', note: 'Android WorkManager constraints spec for battery/network.' },
  { id: 8, name: 'Feature Compatibility Checker', status: 'IMPLEMENTED', note: 'Live browser API probe distinguishes web vs native Android.' },
  { id: 9, name: 'Automatic Regression Testing', status: 'PLANNED', note: 'CI test matrix configured in blueprint YAML.' },
  { id: 10, name: 'Versioned Module Updates', status: 'DESIGNED', note: 'Schema-versioned JSON registries and Room migrations.' },
  { id: 11, name: 'Universal Command Engine', status: 'IMPLEMENTED', note: 'Single chat handles text, voice, files, search, and local actions.' },
  { id: 12, name: 'Smart Decision Engine', status: 'IMPLEMENTED', note: 'Classifies risk A/B/C/D and selects tool paths.' },
  { id: 13, name: 'Cross-App Intelligence', status: 'PLANNED', note: 'Intent-based Android share sheets and deep links.' },
  { id: 14, name: 'Personal Knowledge Graph', status: 'PARTIALLY_SUPPORTED', note: 'Categorized searchable local memory store active.' },
  { id: 15, name: 'Agent Marketplace', status: 'PLANNED', note: 'Verified open-source agent packs roadmap.' },
  { id: 16, name: 'API Manager', status: 'IMPLEMENTED', note: 'Server-side Gemini proxy + Android Keystore vault blueprint.' },
  { id: 17, name: 'Model Intelligence', status: 'IMPLEMENTED', note: 'Uses gemini-helium server-side with graceful error reporting.' },
  { id: 18, name: 'Task Continuity', status: 'IMPLEMENTED', note: 'Persistent chat threads and local workspace state.' },
  { id: 19, name: 'Result Verification', status: 'IMPLEMENTED', note: 'Extracts real grounded citations and avoids fabricated visits.' },
  { id: 20, name: 'Smart Notifications', status: 'DESIGNED', note: 'NotificationChannel architecture for Android 8+.' },
  { id: 21, name: 'Multi-Device Handoff', status: 'PLANNED', note: 'Encrypted export/import JSON handoff first; cloud sync optional.' },
  { id: 22, name: 'Accessibility Intelligence', status: 'IMPLEMENTED', note: 'WCAG AA dual themes, keyboard focus, screen-reader labels.' },
  { id: 23, name: 'Data Portability', status: 'IMPLEMENTED', note: 'One-click JSON download for chats, memories, tasks, and registries.' },
  { id: 24, name: 'Developer Console', status: 'IMPLEMENTED', note: 'Registry explorer, agent logs, architecture & YAML specs.' },
  { id: 25, name: 'Permission Intelligence', status: 'IMPLEMENTED', note: 'Explicit permission registry + approval cards for Class C/D.' },
  { id: 26, name: 'Privacy Control Center', status: 'IMPLEMENTED', note: 'Delete memories, wipe chats, clear local state anytime.' },
  { id: 27, name: 'Knowledge Update Engine', status: 'IMPLEMENTED', note: 'Real-time Google Search grounding for current events.' },
  { id: 28, name: 'Resource Optimizer', status: 'IMPLEMENTED', note: 'Paginated 50,000-slot generator keeps bundle tiny and fast.' },
  { id: 29, name: 'Emergency Recovery', status: 'DESIGNED', note: 'Safe-mode fallback and offline queue replay architecture.' },
  { id: 30, name: 'Action Preview and Undo', status: 'IMPLEMENTED', note: 'Preview cards before local/external actions; editable/deletable records.' },
];

export const ROADMAP_STAGES = [
  { stage: 1, title: 'Requirements and architecture', status: 'DESIGNED', deliverable: 'Clean Architecture MVVM spec, dependency map, constraints' },
  { stage: 2, title: 'Complete feature registry', status: 'IMPLEMENTED', deliverable: '100 departments × 500 slots = 50,000 unique structured entries' },
  { stage: 3, title: 'Database and backend architecture', status: 'IMPLEMENTED', deliverable: 'Express /api/* proxy + Room SQLite & DataStore DDL blueprint' },
  { stage: 4, title: 'Main UI and unified chat', status: 'IMPLEMENTED', deliverable: 'Central JARVIS AI dark navy/light chat workspace' },
  { stage: 5, title: 'AI brain and orchestrator', status: 'IMPLEMENTED', deliverable: 'Server-side Gemini intent routing, steps & risk classification' },
  { stage: 6, title: 'Search and research integrations', status: 'IMPLEMENTED', deliverable: 'Real Google Search grounding with clickable citations' },
  { stage: 7, title: 'Voice assistant', status: 'PARTIALLY_SUPPORTED', deliverable: 'Manual mic & TTS active; native Android SpeechRecognizer pending' },
  { stage: 8, title: 'Android integration', status: 'DESIGNED', deliverable: 'Kotlin intents, Quick Settings tile, permission gates (native APK)' },
  { stage: 9, title: 'Memory and knowledge', status: 'IMPLEMENTED', deliverable: 'Persistent searchable memories, editing, and deletion' },
  { stage: 10, title: 'Developer and GitHub tools', status: 'DESIGNED', deliverable: 'GitHub Actions CI/CD, Gradle test/lint & APK workflow blueprint' },
  { stage: 11, title: 'YouTube and productivity', status: 'IMPLEMENTED', deliverable: 'Notes, tasks, reminders, shopping lists, timetables & YouTube research' },
  { stage: 12, title: 'Remaining departments', status: 'PLANNED', deliverable: 'Phased module builds for departments 21–100' },
  { stage: 13, title: 'Multi-agent integration', status: 'IMPLEMENTED', deliverable: '25-agent registry with live delegation traces and toggles' },
  { stage: 14, title: 'Security and optimization', status: 'IMPLEMENTED', deliverable: 'Server-only keys, safe rendering, approval gates, zero bloat' },
  { stage: 15, title: 'Automated testing', status: 'PLANNED', deliverable: '20-case JUnit/Compose/integration test plan ready for Android repo' },
  { stage: 16, title: 'APK build and installation verification', status: 'PENDING_ANDROID', deliverable: 'Requires native Android Gradle build & physical device install' },
  { stage: 17, title: 'Final audit and release', status: 'PLANNED', deliverable: 'Release signing, artifact checksum, and store/sideload checklist' },
];

export const TEST_REGISTRY = [
  { id: 'TST-01', area: 'First installation', target: 'Android APK', status: 'PENDING_ANDROID' },
  { id: 'TST-02', area: 'First launch', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-03', area: 'API key setup (Server / Keystore)', target: 'Server Proxy & Android', status: 'DESIGNED' },
  { id: 'TST-04', area: 'AI chat (Hindi / Hinglish / English)', target: 'Web Hub', status: 'DESIGNED' },
  { id: 'TST-05', area: 'Voice input (manual mic only)', target: 'Web Speech & Android', status: 'DESIGNED' },
  { id: 'TST-06', area: 'Voice output (TTS + speed + stop)', target: 'Web Speech & Android', status: 'DESIGNED' },
  { id: 'TST-07', area: 'Memory (add, search, edit, delete)', target: 'Web Hub', status: 'DESIGNED' },
  { id: 'TST-08', area: 'Google Search grounding & citations', target: 'Server Proxy', status: 'DESIGNED' },
  { id: 'TST-09', area: 'YouTube research honesty (no fake views)', target: 'Server Proxy', status: 'DESIGNED' },
  { id: 'TST-10', area: 'Phone actions (permission-gated)', target: 'Android Native', status: 'PENDING_ANDROID' },
  { id: 'TST-11', area: 'Database (Room / local persistence)', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-12', area: 'Network interruption & offline fallback', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-13', area: 'Backend failure propagation', target: 'Server Proxy', status: 'DESIGNED' },
  { id: 'TST-14', area: 'Model fallback transparency', target: 'Server Proxy', status: 'DESIGNED' },
  { id: 'TST-15', area: 'Task interruption handling', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-16', area: 'Task recovery & reload persistence', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-17', area: 'Permission denial graceful UX', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-18', area: 'API timeout handling', target: 'Server Proxy', status: 'DESIGNED' },
  { id: 'TST-19', area: 'App restart state retention', target: 'Web & Android', status: 'DESIGNED' },
  { id: 'TST-20', area: 'Debug APK install on Android 8+ (API 26+)', target: 'Android Native', status: 'PENDING_ANDROID' },
];

export const TECHNICAL_LIMITATIONS = [
  {
    title: 'Web Preview vs Native Android APK',
    detail: 'This workspace is the live React + Express command hub and complete architecture blueprint. Native Android APK compilation, Gradle tests, Quick Settings tiles, flashlight torch control, Bluetooth/Wi-Fi system panels, and physical device installation must run in a dedicated Kotlin + Jetpack Compose Android Studio / GitHub Actions repository.',
  },
  {
    title: 'Excluded by Explicit Specification',
    detail: 'AI photo generation and AI video generation are strictly excluded across the UI, backend, and all 50,000 registry slots per Rules 4 and 5.',
  },
  {
    title: 'No Hidden Background Listening or OS Bypass',
    detail: 'Android 8–15 restricts silent background microphone capture, arbitrary app automation without Accessibility consent, and modifying protected system settings. JARVIS AI strictly uses manual foreground voice triggers and official Android APIs.',
  },
  {
    title: 'Free vs Paid API Transparency',
    detail: 'Local tools (memory, notes, tasks, diagnostics, file inspection, browser Speech APIs) are free. Cloud AI inference, YouTube Data API beyond free quotas, and high-volume search APIs have provider limits or billing tiers — they are never misrepresented as unlimited free services.',
  },
  {
    title: 'API Key Management',
    detail: 'In this hosted web workspace, GEMINI_API_KEY is injected securely on the server side (process.env.GEMINI_API_KEY) and never exposed to client code or entered in the browser UI. The native Android Kotlin architecture stores optional user-supplied keys encrypted inside Android Keystore / EncryptedSharedPreferences.',
  },
];

export const INTEGRATION_REGISTRY = [
  { id: 'INT-01', name: 'Gemini Interactions API (Server Proxy)', costTier: 'Free tier limits / Paid scaling', status: 'IMPLEMENTED', endpoint: 'POST /api/jarvis/chat', note: 'Server-side @google/genai client with gemini-helium.' },
  { id: 'INT-02', name: 'Google Search Grounding Tool', costTier: 'Provider quota applies', status: 'IMPLEMENTED', endpoint: 'google_search tool via Gemini', note: 'Returns real url_citation links; never fabricates page visits.' },
  { id: 'INT-03', name: 'YouTube Data API v3', costTier: 'Free daily quota (10,000 units/day)', status: 'DESIGNED', endpoint: 'googleapis.com/youtube/v3', note: 'Optional user-supplied key in native Android build.' },
  { id: 'INT-04', name: 'GitHub App repository connector', costTier: 'GitHub API rate limits apply', status: 'IMPLEMENTED', endpoint: '/api/github/*', note: 'Server-side OAuth, selected installed repositories, source access, approved feature-branch writes, and pull requests.' },
  { id: 'INT-05', name: 'Web Speech API (STT / TTS)', costTier: 'Free (Browser/OS built-in)', status: 'IMPLEMENTED', endpoint: 'Browser native', note: 'Manual mic button only; language switch en-IN / hi-IN.' },
  { id: 'INT-06', name: 'Android Room + DataStore + Keystore', costTier: 'Free (Open Source)', status: 'DESIGNED', endpoint: 'Native Kotlin', note: 'Encrypted secrets + offline-first structured persistence.' },
  { id: 'INT-07', name: 'OpenAI Platform API adapter', costTier: 'Provider usage charges may apply', status: 'PARTIALLY_SUPPORTED', endpoint: '/api/integrations/openai-api/*', note: 'Optional server-side OPENAI_API_KEY; this is not ChatGPT consumer-account OAuth.' },
  { id: 'INT-08', name: 'ChatGPT consumer account connector', costTier: 'Unavailable', status: 'NOT_SUPPORTED', endpoint: 'None', note: 'No supported public account-login interface is implemented.' },
  { id: 'INT-09', name: 'GitHub Copilot external agent runtime', costTier: 'Unavailable', status: 'NOT_SUPPORTED', endpoint: 'None', note: 'No supported general-purpose external Copilot agent API is implemented.' },
  { id: 'INT-10', name: 'Persistent provider AI Store', costTier: 'Provider usage charges may apply', status: 'IMPLEMENTED', endpoint: '/api/integrations/*', note: 'AES-256-GCM encrypted server-side installation, connection, permission, and health state persisted on disk.' },
];

export const API_REGISTRY = [
  { method: 'POST', path: '/api/jarvis/chat', purpose: 'Unified central chat orchestrator (intent, risk class, agents, Gemini + search grounding, citations, local actions).' },
  { method: 'GET', path: '/api/integrations/catalog', purpose: 'Lists provider and GitHub integration status without exposing credentials.' },
  { method: 'POST', path: '/api/integrations/:providerId/install', purpose: 'Persists installation of the Gemini or OpenAI server adapter.' },
  { method: 'POST', path: '/api/integrations/:providerId/connect', purpose: 'Verifies provider credentials with a real server-side request and persists successful connection state.' },
  { method: 'POST', path: '/api/integrations/:providerId/disconnect', purpose: 'Clears provider connection and prompt permission while preserving installation state.' },
  { method: 'PUT', path: '/api/integrations/:providerId/permissions', purpose: 'Grants or revokes provider access to selected prompt and conversation history.' },
  { method: 'POST', path: '/api/integrations/run', purpose: 'Runs authorized Gemini/OpenAI provider adapters and compares responses.' },
  { method: 'GET', path: '/api/registry/summary', purpose: 'Returns 100 department definitions, total 50,000 slot counts, and honest status breakdowns.' },
  { method: 'GET', path: '/api/registry/features', purpose: 'Paginated machine-readable query across all 50,000 feature slots (?dept=&page=&limit=&status=&q=).' },
  { method: 'GET', path: '/api/registry/export/:artifact', purpose: 'Downloads JSON artifacts: departments, agents, permissions, integrations, api, tests, status, or dept-001..100.' },
  { method: 'GET', path: '/api/health', purpose: 'Honest server health check reporting whether server-side AI configuration is ready (without leaking keys).' },
];

export const KOTLIN_ROOM_BLUEPRINT = `// JARVIS AI — Native Android Room Schema Blueprint (Kotlin)
// Official App Name: JARVIS AI | Creator: Jishant Goswami | Made in Rajasthan, India

@Entity(tableName = "conversations", indices = [Index("updatedAt")])
data class ConversationEntity(
    @PrimaryKey val id: String,
    val title: String,
    val languageMode: String, // "auto", "hi", "hinglish", "en"
    val createdAt: Long,
    val updatedAt: Long
)

@Entity(
    tableName = "messages",
    foreignKeys = [ForeignKey(entity = ConversationEntity::class, parentColumns = ["id"], childColumns = ["conversationId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("conversationId"), Index("timestamp")]
)
data class MessageEntity(
    @PrimaryKey val id: String,
    val conversationId: String,
    val role: String, // "user" | "assistant"
    val content: String,
    val intent: String?,
    val riskClass: String?, // CLASS_A..CLASS_D
    val agentsJson: String,
    val citationsJson: String,
    val timestamp: Long
)

@Entity(tableName = "memories", indices = [Index("category"), Index("updatedAt")])
data class MemoryEntity(
    @PrimaryKey val id: String,
    val title: String,
    val content: String,
    val category: String,
    val updatedAt: Long
)

@Entity(tableName = "feature_registry", indices = [Index("departmentId"), Index("implementationStatus")])
data class FeatureRegistryEntity(
    @PrimaryKey val featureId: String, // DEPT-001-001 .. DEPT-100-500
    val departmentId: Int,
    val name: String,
    val description: String,
    val commandsJson: String,
    val permissionsJson: String,
    val apiRequirement: String,
    val offlineAvailability: String,
    val implementationStatus: String,
    val securityClass: String
)

@Entity(tableName = "tasks_queue", indices = [Index("status"), Index("dueAt")])
data class TaskQueueEntity(
    @PrimaryKey val id: String,
    val title: String,
    val kind: String, // "TASK" | "REMINDER" | "SHOPPING" | "STUDY" | "OFFLINE_ACTION"
    val status: String, // "PENDING" | "NEEDS_APPROVAL" | "DONE" | "FAILED"
    val checkpointJson: String,
    val dueAt: Long?
)`;

export const GITHUB_WORKFLOW_BLUEPRINT = `# .github/workflows/jarvis-android-ci.yml
# Fresh repository workflow for native JARVIS AI Android app (API 26+)
name: JARVIS AI Android CI

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  verify-and-build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
          cache: gradle

      - name: Verify Gradle Wrapper
        run: chmod +x ./gradlew && ./gradlew --version

      - name: Run Unit Tests
        run: ./gradlew testDebugUnitTest

      - name: Run Android Lint
        run: ./gradlew lintDebug

      - name: Assemble Debug APK
        run: ./gradlew assembleDebug

      - name: Verify APK Exists
        run: ls -lh app/build/outputs/apk/debug/app-debug.apk

      - name: Upload Debug APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: jarvis-ai-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          retention-days: 14`;
