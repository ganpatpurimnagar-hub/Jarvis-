import { DepartmentDefinition } from './types.ts';

type RawDept = [
  number,
  string,
  DepartmentDefinition['tier'],
  string,
  string,
  DepartmentDefinition['apiTier'],
  boolean,
  number,
  string[]
];

const RAW_DEPARTMENTS: RawDept[] = [
  [1, 'Main AI Brain and Intelligence', 'Core 1-20', 'agent-orchestrator', 'Intent detection, task planning, context fusion, multi-step reasoning, and self-diagnostics.', 'FREE_TIER_API', false, 26, ['Intent Parsing', 'Task Planning', 'Context Fusion', 'Model Routing', 'Error Recovery']],
  [2, 'Google Search and Research', 'Core 1-20', 'agent-google-search', 'Query expansion, grounded web research, source comparison, citations, and fact verification.', 'FREE_TIER_API', false, 26, ['Query Expansion', 'Source Ranking', 'Fact Verification', 'Citation Builder', 'Research Reports']],
  [3, 'YouTube Intelligence', 'Core 1-20', 'agent-youtube', 'Video discovery, channel comparison, transcript review, SEO metadata, and content planning.', 'USER_KEY_REQUIRED', false, 26, ['Video Discovery', 'Transcript Analysis', 'Title & SEO', 'Content Calendar', 'Competitor Review']],
  [4, 'Voice Assistant', 'Core 1-20', 'agent-voice', 'Manual push-to-talk speech input, TTS playback, speed control, and multilingual Hindi/Hinglish/English flow.', 'FREE_LOCAL', true, 26, ['Push-to-Talk Input', 'Speech Synthesis', 'Speed & Voice Tuning', 'Voice Notes', 'Mic Diagnostics']],
  [5, 'Android Phone Control', 'Core 1-20', 'agent-phone', 'Permission-gated app launch, flashlight, volume, brightness, Wi-Fi/Bluetooth settings, and quick tiles.', 'FREE_LOCAL', true, 26, ['App Launch Intents', 'Audio & Brightness', 'Device Status', 'System Settings', 'Quick Settings Tile']],
  [6, 'Personal Assistant', 'Core 1-20', 'agent-productivity', 'Daily briefings, reminders, task organization, shopping lists, and conversational follow-ups.', 'FREE_LOCAL', true, 26, ['Daily Briefing', 'Reminders', 'Task Lists', 'Shopping Lists', 'Routine Planning']],
  [7, 'Memory and Knowledge', 'Core 1-20', 'agent-memory', 'Long-term user preferences, searchable history, personal knowledge graph, editing, and deletion.', 'FREE_LOCAL', true, 26, ['Long-Term Memory', 'Knowledge Graph', 'Chat Search', 'Preference Sync', 'Privacy Purge']],
  [8, 'Coding and Programming', 'Core 1-20', 'agent-coding', 'Kotlin, TypeScript, Python debugging, refactoring, architecture review, and test generation.', 'FREE_TIER_API', false, 26, ['Code Generation', 'Bug Diagnosis', 'Refactoring', 'Unit Test Writing', 'Algorithm Review']],
  [9, 'GitHub and Developer Tools', 'Core 1-20', 'agent-github', 'Repository audits, branch/PR inspection, build log analysis, APK monitoring, and release workflows.', 'USER_KEY_REQUIRED', false, 26, ['Repo Inspection', 'PR & Issue Triage', 'Actions Monitoring', 'APK Verification', 'Release Notes']],
  [10, 'Internet and Browser Assistant', 'Core 1-20', 'agent-browser', 'Safe URL reading, page summarization, bookmark indexing, and respectful robots-aware research.', 'FREE_TIER_API', false, 26, ['Page Summaries', 'Bookmark Organization', 'Form Preparation', 'Link Checks', 'Reading Mode']],
  [11, 'Education and Study Assistant', 'Core 1-20', 'agent-education', 'Study timetables, exam prep, concept breakdowns, flashcards, and Hindi/English explanations.', 'FREE_TIER_API', true, 26, ['Study Timetables', 'Concept Explaining', 'Quiz Generation', 'Revision Plans', 'Syllabus Tracking']],
  [12, 'Productivity and Office Tools', 'Core 1-20', 'agent-productivity', 'Meeting summaries, drafting notes, checklists, weekly reviews, and goal tracking.', 'FREE_LOCAL', true, 26, ['Meeting Summaries', 'Goal Tracking', 'Habit Logging', 'Weekly Reviews', 'Note Templates']],
  [13, 'File and Document Management', 'Core 1-20', 'agent-document', 'Local file search, TXT/CSV/JSON/PDF reading, duplicate checks, OCR planning, and backups.', 'FREE_LOCAL', true, 26, ['Text Extraction', 'File Search', 'Duplicate Detection', 'Document Diff', 'Backup Manifests']],
  [14, 'Communication Assistant', 'Core 1-20', 'agent-orchestrator', 'Drafting emails/messages with mandatory approval before any external sending action.', 'FREE_LOCAL', true, 26, ['Message Drafting', 'Tone Adjustment', 'Reply Suggestions', 'Translation', 'Approval Queue']],
  [15, 'Smart Automation', 'Core 1-20', 'agent-automation', 'Rule-based multi-step workflows, WorkManager scheduling, retry policies, and undo history.', 'FREE_LOCAL', true, 26, ['Workflow Rules', 'Trigger Scheduling', 'Retry Policies', 'State Checkpoints', 'Undo Actions']],
  [16, 'Security and Privacy', 'Core 1-20', 'agent-security', 'Keystore encryption, biometric/PIN lock, log redaction, permission auditing, and data export.', 'FREE_LOCAL', true, 26, ['Keystore Vault', 'Permission Audit', 'Log Redaction', 'Biometric Gate', 'Data Export & Wipe']],
  [17, 'System Monitoring and Diagnostics', 'Core 1-20', 'agent-diagnostic', 'Battery, storage, RAM, connectivity, API health checks, and crash recovery diagnostics.', 'FREE_LOCAL', true, 26, ['Battery Checks', 'Storage Telemetry', 'Network Checks', 'API Health', 'Crash Reports']],
  [18, 'Customization and Personalization', 'Core 1-20', 'agent-orchestrator', 'Light/dark themes, typography scale, Hindi/Hinglish/English defaults, and persona tone tuning.', 'FREE_LOCAL', true, 26, ['Theme Profiles', 'Language Defaults', 'Font Scaling', 'Layout Preferences', 'Shortcut Mapping']],
  [19, 'Multi-Agent Intelligence', 'Core 1-20', 'agent-orchestrator', 'Parallel delegation, agent handoffs, shared task board, result merging, and conflict checks.', 'FREE_TIER_API', false, 26, ['Task Delegation', 'Parallel Dispatch', 'Result Merging', 'Conflict Detection', 'Health Monitoring']],
  [20, 'Offline and Emergency Assistant', 'Core 1-20', 'agent-diagnostic', 'Offline notes, cached checklists, emergency contacts, battery-saver guidance, and local fallback.', 'FREE_LOCAL', true, 26, ['Offline Mode', 'Emergency Contacts', 'SOS Checklists', 'Cached Reference', 'Queue Replay']],

  [21, 'Advanced Web Intelligence', 'Intelligence 21-40', 'agent-browser', 'Deep cross-site synthesis, archival comparison, RSS tracking, and freshness detection.', 'FREE_TIER_API', false, 26, ['Multi-Source Synthesis', 'Freshness Audits', 'RSS Monitoring', 'Archive Lookup', 'Claim Tracking']],
  [22, 'Advanced YouTube Intelligence', 'Intelligence 21-40', 'agent-youtube', 'Shorts vs long-form benchmarks, retention hypotheses, comment themes, and keyword clusters.', 'USER_KEY_REQUIRED', false, 26, ['Shorts Analysis', 'Comment Clustering', 'Hook Ideas', 'Playlist Planning', 'Growth Audits']],
  [23, 'Advanced Voice Intelligence', 'Intelligence 21-40', 'agent-voice', 'Accent resilience, barge-in interruption, code-switched Hinglish parsing, and audio summaries.', 'FREE_LOCAL', true, 26, ['Code-Switch Parsing', 'Barge-In Control', 'Cadence Tuning', 'Dictation Cleanup', 'Audio Summaries']],
  [24, 'Smart Android Intelligence', 'Intelligence 21-40', 'agent-phone', 'Context-aware shortcuts, notification digest with consent, overlay assistant, and widget hooks.', 'FREE_LOCAL', true, 26, ['Notification Digest', 'Power-Button Hook', 'Overlay Trigger', 'Widget Actions', 'Focus Routines']],
  [25, 'Education Intelligence', 'Intelligence 21-40', 'agent-education', 'Adaptive mastery tracking, spaced repetition scheduling, and competitive exam strategies.', 'FREE_TIER_API', true, 26, ['Spaced Repetition', 'Weak-Topic Detection', 'Mock Tests', 'Formula Sheets', 'Progress Curves']],
  [26, 'Coding Intelligence', 'Intelligence 21-40', 'agent-coding', 'Multi-file architecture planning, performance profiling tips, security lint checks, and diff review.', 'FREE_TIER_API', false, 26, ['Architecture Review', 'Security Checks', 'Performance Audits', 'Dependency Mapping', 'Migration Plans']],
  [27, 'GitHub Intelligence', 'Intelligence 21-40', 'agent-github', 'Commit risk analysis, flaky test triage, CI bottleneck hints, and changelog automation.', 'USER_KEY_REQUIRED', false, 26, ['Commit Risk Audit', 'CI Failure Triage', 'Branch Hygiene', 'Issue Clustering', 'Changelog Drafting']],
  [28, 'Personal Productivity', 'Intelligence 21-40', 'agent-productivity', 'Time-blocking, priority scoring, energy-aware scheduling, and backlog pruning.', 'FREE_LOCAL', true, 26, ['Time Blocking', 'Priority Matrices', 'Energy Matching', 'Backlog Cleanup', 'Streak Insights']],
  [29, 'File and Document Intelligence', 'Intelligence 21-40', 'agent-document', 'Cross-document Q&A, structured table extraction, summary briefs, and citation pinning.', 'FREE_LOCAL', true, 26, ['Cross-Doc Search', 'Table Extraction', 'Clause Highlighting', 'Translation Pairs', 'Version Comparison']],
  [30, 'Communication Intelligence', 'Intelligence 21-40', 'agent-orchestrator', 'Conversation threads summary, follow-up reminders, formal/casual rewriting, and clarity checks.', 'FREE_LOCAL', true, 26, ['Thread Summary', 'Follow-Up Detection', 'Clarity Polish', 'Formal Rewriting', 'Language Bridge']],
  [31, 'Smart Automation', 'Intelligence 21-40', 'agent-automation', 'Conditional branching workflows, approval checkpoints, battery-aware schedules, and recovery.', 'FREE_LOCAL', true, 26, ['Branching Flows', 'Approval Gates', 'Battery Gating', 'Dead-Letter Queue', 'Dry-Run Mode']],
  [32, 'Security and Privacy', 'Intelligence 21-40', 'agent-security', 'Threat checklists, phishing link review, minimal-scope permission prompts, and audit logs.', 'FREE_LOCAL', true, 26, ['Link Risk Review', 'Permission Scopes', 'Audit Trails', 'Secret Scanning', 'Incident Checklists']],
  [33, 'Browser and Internet', 'Intelligence 21-40', 'agent-browser', 'Search intent disambiguation, documentation lookups, forum summaries, and safe downloads.', 'FREE_TIER_API', false, 26, ['Intent Correction', 'Doc Search', 'Forum Digests', 'Safe Link Check', 'Tab Summaries']],
  [34, 'News and Knowledge', 'Intelligence 21-40', 'agent-news', 'Verified news digests, bias comparison, timeline building, and Rajasthan/India regional updates.', 'FREE_TIER_API', false, 26, ['Daily Digest', 'Source Cross-Check', 'Event Timelines', 'Regional News', 'Explainer Briefs']],
  [35, 'Business and Planning', 'Intelligence 21-40', 'agent-business', 'Business plans, market sizing notes, SWOT drafts, SOP documentation, and proposal templates.', 'FREE_TIER_API', true, 26, ['Business Plans', 'Market Notes', 'SWOT Drafting', 'SOP Templates', 'Pitch Outlines']],
  [36, 'Travel and Navigation', 'Intelligence 21-40', 'agent-travel', 'Itineraries, route checklists, packing lists, weather-aware tips, and Rajasthan travel guides.', 'FREE_TIER_API', true, 26, ['Itineraries', 'Packing Lists', 'Transit Options', 'Budget Estimates', 'Safety Prep']],
  [37, 'System Monitoring', 'Intelligence 21-40', 'agent-diagnostic', 'Resource budgets, slow-startup checks, cache hygiene, and background job oversight.', 'FREE_LOCAL', true, 26, ['Memory Profiling', 'Startup Audits', 'Cache Control', 'WorkManager Health', 'Battery Impact']],
  [38, 'Personalization', 'Intelligence 21-40', 'agent-orchestrator', 'Adaptive response depth, preferred citation format, accessibility contrast, and quiet hours.', 'FREE_LOCAL', true, 26, ['Depth Controls', 'Citation Style', 'Quiet Hours', 'Contrast Tuning', 'Voice Profiles']],
  [39, 'Multi-Agent Collaboration', 'Intelligence 21-40', 'agent-orchestrator', 'Shared blackboard state, cross-verification passes, arbitration rules, and latency budgets.', 'FREE_TIER_API', false, 26, ['Shared Context', 'Cross-Verification', 'Conflict Arbitration', 'Timeout Guards', 'Agent Reports']],
  [40, 'Offline and Emergency', 'Intelligence 21-40', 'agent-diagnostic', 'Offline queue persistence, degraded-mode guidance, safe-mode recovery, and backup restore.', 'FREE_LOCAL', true, 26, ['Offline Queue', 'Degraded Mode', 'Safe Recovery', 'Local Knowledge', 'Emergency Playbooks']],

  [41, 'Mathematics and Advanced Calculations', 'Knowledge 41-60', 'agent-data', 'Algebra, calculus, statistics, unit conversions, step-by-step proofs, and financial math.', 'FREE_LOCAL', true, 26, ['Equation Solving', 'Calculus Steps', 'Statistics', 'Unit Conversion', 'Matrix Math']],
  [42, 'Science Research', 'Knowledge 41-60', 'agent-research', 'Physics, chemistry, biology explanations, experiment notes, and peer-reviewed source links.', 'FREE_TIER_API', false, 26, ['Concept Guides', 'Experiment Notes', 'Literature Search', 'Data Checks', 'Citation Format']],
  [43, 'Space and Astronomy', 'Knowledge 41-60', 'agent-research', 'Planetary facts, ISRO/NASA mission timelines, night-sky checklists, and orbital concepts.', 'FREE_TIER_API', false, 26, ['Mission Timelines', 'Solar System Data', 'Orbital Math', 'Observation Tips', 'Space News']],
  [44, 'Geography Intelligence', 'Knowledge 41-60', 'agent-research', 'Indian states, Rajasthan districts, world capitals, climate zones, and map reference guides.', 'FREE_LOCAL', true, 26, ['Regional Atlas', 'Terrain Profiles', 'River Systems', 'Demographics', 'Distance Guides']],
  [45, 'History Research', 'Knowledge 41-60', 'agent-research', 'World, Indian, and Rajputana historical timelines, primary source notes, and exam prep.', 'FREE_TIER_API', true, 26, ['Chronologies', 'Regional History', 'Event Comparison', 'Source Citations', 'Study Summaries']],
  [46, 'Language Learning', 'Knowledge 41-60', 'agent-education', 'Hindi, English, grammar coaching, vocabulary decks, pronunciation tips, and translation drills.', 'FREE_LOCAL', true, 26, ['Grammar Drills', 'Vocabulary Decks', 'Translation Practice', 'Pronunciation Guides', 'Conversation Roles']],
  [47, 'Legal Information Assistant', 'Knowledge 41-60', 'agent-research', 'General legal literacy, RTI templates, contract checklists (non-lawyer educational guidance).', 'FREE_TIER_API', true, 26, ['Rights Literacy', 'RTI Drafts', 'Contract Checklists', 'Case Summaries', 'Disclaimers']],
  [48, 'Government Services Guide', 'Knowledge 41-60', 'agent-research', 'Public scheme eligibility checklists, DigiLocker/portal navigation guides, and document lists.', 'FREE_TIER_API', false, 26, ['Scheme Overviews', 'Document Checklists', 'Portal Guides', 'Application Steps', 'Official Links']],
  [49, 'Public Information Research', 'Knowledge 41-60', 'agent-research', 'Open government data discovery, census summaries, policy briefs, and public record pointers.', 'FREE_TIER_API', false, 26, ['Open Data Search', 'Census Digests', 'Policy Summaries', 'Budget Reading', 'Fact Verification']],
  [50, 'Agriculture Assistant', 'Knowledge 41-60', 'agent-research', 'Crop calendars, soil health basics, Rajasthan dryland practices, and mandi/scheme guidance.', 'FREE_TIER_API', true, 26, ['Crop Calendars', 'Soil Care Basics', 'Water Saving', 'Pest Literacy', 'Agri Schemes']],
  [51, 'Weather and Climate Intelligence', 'Knowledge 41-60', 'agent-research', 'Forecast interpretation, monsoon trends, heatwave safety checklists, and travel alerts.', 'FREE_TIER_API', false, 26, ['Forecast Summaries', 'Monsoon Tracking', 'Heatwave Prep', 'Climate Basics', 'Air Quality Notes']],
  [52, 'Environment Monitoring', 'Knowledge 41-60', 'agent-research', 'AQI literacy, conservation practices, waste sorting guides, and sustainability checklists.', 'FREE_TIER_API', true, 26, ['AQI Guides', 'Water Audits', 'Waste Sorting', 'Solar Literacy', 'Local Ecology']],
  [53, 'Wildlife Knowledge', 'Knowledge 41-60', 'agent-research', 'National parks, endangered species, birding checklists, and Ranthambore/Thar biodiversity.', 'FREE_TIER_API', true, 26, ['Species Guides', 'Park Checklists', 'Habitat Notes', 'Conservation Status', 'Safety Etiquette']],
  [54, 'Automobile Assistant', 'Knowledge 41-60', 'agent-research', 'Vehicle comparisons, EV vs ICE ownership math, safety ratings, and feature checklists.', 'FREE_TIER_API', false, 26, ['Spec Comparison', 'EV Cost Math', 'Safety Checklists', 'Insurance Basics', 'Buying Guides']],
  [55, 'Vehicle Maintenance', 'Knowledge 41-60', 'agent-productivity', 'Service interval logs, tire pressure charts, warning-light explanations, and pre-trip checks.', 'FREE_LOCAL', true, 26, ['Service Logs', 'Warning Lights', 'Pre-Trip Checks', 'Fuel Tracking', 'Repair Checklists']],
  [56, 'Electronics Knowledge', 'Knowledge 41-60', 'agent-coding', 'Circuit fundamentals, component pinouts, microcontroller projects, and soldering safety.', 'FREE_LOCAL', true, 26, ['Resistor & Ohm Math', 'Pinout Guides', 'Arduino/ESP32', 'Power Sizing', 'ESD Safety']],
  [57, 'Hardware Diagnostics', 'Knowledge 41-60', 'agent-diagnostic', 'Android/PC troubleshooting flows, thermal checks, battery degradation guides, and port tests.', 'FREE_LOCAL', true, 26, ['Battery Health', 'Thermal Triage', 'Storage Checks', 'Display Checks', 'Sensor Guides']],
  [58, 'Networking Assistant', 'Knowledge 41-60', 'agent-developer', 'DNS, TCP/IP, subnet math, Wi-Fi channel tuning, and HTTPS troubleshooting guides.', 'FREE_LOCAL', true, 26, ['Subnet Calculator', 'DNS Checks', 'HTTP Debugging', 'Wi-Fi Tuning', 'Firewall Basics']],
  [59, 'Cybersecurity Education', 'Knowledge 41-60', 'agent-security', 'OWASP basics, password hygiene, 2FA setup guides, Android app hardening, and threat literacy.', 'FREE_LOCAL', true, 26, ['OWASP Learning', 'Password Hygiene', 'Phishing Drills', 'Android Hardening', 'Secure Coding']],
  [60, 'Database Intelligence', 'Knowledge 41-60', 'agent-developer', 'Room/SQLite schema design, SQL query optimization, indexing tips, and migration safety.', 'FREE_LOCAL', true, 26, ['Schema Modeling', 'Query Optimization', 'Room Migrations', 'Index Audits', 'Backup Plans']],

  [61, 'Cloud Services Manager', 'Engineering 61-80', 'agent-developer', 'Architecture trade-offs, free-tier quotas, deployment checklists, and cost-control plans.', 'FREE_TIER_API', false, 26, ['Quota Tracking', 'Service Selection', 'Deploy Checklists', 'Env Hygiene', 'Cost Estimates']],
  [62, 'Server Monitoring', 'Engineering 61-80', 'agent-diagnostic', 'Uptime checklists, structured log reading, alert thresholds, and incident runbooks.', 'FREE_LOCAL', true, 26, ['Log Triage', 'Alert Rules', 'Runbooks', 'Latency Budgets', 'SLA Notes']],
  [63, 'API Integration Center', 'Engineering 61-80', 'agent-developer', 'OpenAPI contracts, rate-limit backoff, retry patterns, auth headers, and payload validation.', 'FREE_LOCAL', true, 26, ['Contract Specs', 'Retry Logic', 'Auth Flows', 'Error Taxonomy', 'Rate Limiting']],
  [64, 'Software Testing', 'Engineering 61-80', 'agent-developer', 'Unit, integration, Compose UI, permission, offline, and regression test plans.', 'FREE_LOCAL', true, 26, ['Unit Test Plans', 'Integration Tests', 'UI Test Flows', 'Edge-Case Matrix', 'Regression Suites']],
  [65, 'UI/UX Analysis', 'Engineering 61-80', 'agent-developer', 'Accessibility contrast, touch-target audits, hierarchy critique, and responsive Compose layouts.', 'FREE_LOCAL', true, 26, ['Contrast Audits', 'Touch Targets', 'Copy Clarity', 'Empty States', 'Layout Flow']],
  [66, 'Game Development Assistant', 'Engineering 61-80', 'agent-coding', 'Game loop design, physics tuning, Godot/Unity scripting help, and level-design notes.', 'FREE_LOCAL', true, 26, ['Loop Architecture', 'Mechanics Tuning', 'Shader Basics', 'Audio Cue Lists', 'Playtest Notes']],
  [67, 'Open-Source Discovery', 'Engineering 61-80', 'agent-github', 'Finding maintained free open-source libraries, license checks, and contributor onboarding.', 'FREE_TIER_API', false, 26, ['Library Search', 'License Checks', 'Maintenance Audits', 'Self-Host Options', 'Alternative Finder']],
  [68, 'Data Analytics', 'Engineering 61-80', 'agent-data', 'CSV profiling, metric definitions, anomaly explanations, and clear chart selection advice.', 'FREE_LOCAL', true, 26, ['CSV Profiling', 'KPI Definitions', 'Trend Analysis', 'Data Cleaning', 'Summary Tables']],
  [69, 'Spreadsheet Intelligence', 'Engineering 61-80', 'agent-data', 'Formula generation, pivot planning, lookup debugging, and budget sheet structures.', 'FREE_LOCAL', true, 26, ['Formula Builder', 'Error Debugging', 'Sheet Templates', 'Data Validation', 'Pivot Advice']],
  [70, 'Presentation Assistant', 'Engineering 61-80', 'agent-productivity', 'Slide outlines, narrative arcs, speaker notes, and concise visual hierarchy checklists.', 'FREE_LOCAL', true, 26, ['Deck Outlines', 'Speaker Notes', 'Key Takeaways', 'Q&A Prep', 'Timing Plans']],
  [71, 'Research Paper Assistant', 'Engineering 61-80', 'agent-research', 'Paper structuring, methodology checklists, literature synthesis, and citation styles.', 'FREE_TIER_API', false, 26, ['Abstract Drafts', 'Literature Notes', 'Citation Styles', 'Methodology Review', 'Reading Guides']],
  [72, 'Career Guidance', 'Engineering 61-80', 'agent-education', 'Skill roadmaps, portfolio planning, resume critique, and role requirement breakdowns.', 'FREE_LOCAL', true, 26, ['Skill Roadmaps', 'Resume Review', 'Portfolio Ideas', 'Role Mapping', 'Certification Guides']],
  [73, 'Interview Preparation', 'Engineering 61-80', 'agent-education', 'DSA drills, Android/system design practice, behavioral STAR drafts, and mock prompts.', 'FREE_LOCAL', true, 26, ['DSA Practice', 'System Design', 'STAR Stories', 'Android Questions', 'Feedback Rubrics']],
  [74, 'Entrepreneurship Learning', 'Engineering 61-80', 'agent-business', 'Customer discovery, MVP scoping, unit economics literacy, and lean validation steps.', 'FREE_LOCAL', true, 26, ['MVP Scoping', 'Problem Interviews', 'Pricing Logic', 'Unit Economics', 'Launch Plans']],
  [75, 'Project Management', 'Engineering 61-80', 'agent-productivity', 'Milestone plans, risk registers, sprint checklists, dependency maps, and retrospective prompts.', 'FREE_LOCAL', true, 26, ['Milestones', 'Risk Registers', 'Sprint Planning', 'Dependencies', 'Retrospectives']],
  [76, 'Team Collaboration', 'Engineering 61-80', 'agent-productivity', 'Meeting agendas, decision logs, handoff briefs, and async update templates.', 'FREE_LOCAL', true, 26, ['Agenda Builder', 'Decision Logs', 'Handoff Docs', 'Async Updates', 'Role Clarity']],
  [77, 'Customer Support', 'Engineering 61-80', 'agent-business', 'Help-center articles, polite reply templates, FAQ clustering, and bug intake checklists.', 'FREE_LOCAL', true, 26, ['FAQ Drafting', 'Reply Templates', 'Escalation Flows', 'Issue Triage', 'Knowledge Articles']],
  [78, 'Inventory Management', 'Engineering 61-80', 'agent-data', 'SKU logs, reorder checklists, stock variance math, and supplier tracking sheets.', 'FREE_LOCAL', true, 26, ['Stock Logs', 'Reorder Math', 'Variance Audits', 'Supplier Notes', 'Batch Tracking']],
  [79, 'Personal Finance Education', 'Engineering 61-80', 'agent-data', 'Interest math, emergency fund literacy, tax term explanations (educational, non-advisory).', 'FREE_LOCAL', true, 26, ['Compound Math', 'Savings Literacy', 'Tax Basics', 'Debt Payoff Math', 'Risk Concepts']],
  [80, 'Budget Planning', 'Engineering 61-80', 'agent-data', 'Monthly budgets, category tracking, expense checklists, and goal-based saving schedules.', 'FREE_LOCAL', true, 26, ['Monthly Budgets', 'Expense Tracking', 'Savings Goals', 'Bill Reminders', 'Review Templates']],

  [81, 'Shopping Research', 'Lifestyle & Future 81-100', 'agent-research', 'Spec-based buyer guides, review synthesis, warranty checks, and need-vs-want checklists.', 'FREE_TIER_API', false, 26, ['Buyer Checklists', 'Spec Reading', 'Warranty Terms', 'Return Policies', 'Feature Filters']],
  [82, 'Price Comparison', 'Lifestyle & Future 81-100', 'agent-research', 'Total cost comparisons, free-tier vs paid analysis, bundle math, and value breakdowns.', 'FREE_TIER_API', false, 26, ['Total Cost Math', 'Tier Comparison', 'Bundle Checks', 'Free Alternatives', 'History Notes']],
  [83, 'Product Support', 'Lifestyle & Future 81-100', 'agent-diagnostic', 'Troubleshooting manuals, warranty claim checklists, care instructions, and support links.', 'FREE_LOCAL', true, 26, ['Setup Guides', 'Warranty Claims', 'Care Tips', 'Reset Steps', 'Official Contacts']],
  [84, 'Recipe and Cooking Assistant', 'Lifestyle & Future 81-100', 'agent-productivity', 'Indian/Rajasthani and global recipes, ingredient swaps, portion scaling, and prep checklists.', 'FREE_LOCAL', true, 26, ['Recipe Guides', 'Ingredient Swaps', 'Portion Scaling', 'Prep Timelines', 'Pantry Ideas']],
  [85, 'Nutrition Information', 'Lifestyle & Future 81-100', 'agent-research', 'Label reading, macronutrient literacy, hydration checklists, and balanced meal education.', 'FREE_LOCAL', true, 26, ['Label Literacy', 'Macro Basics', 'Meal Balance', 'Hydration Logs', 'Food Facts']],
  [86, 'Fitness Education', 'Lifestyle & Future 81-100', 'agent-productivity', 'Beginner mobility guides, workout logs, progressive overload basics, and recovery education.', 'FREE_LOCAL', true, 26, ['Workout Logs', 'Warm-Up Guides', 'Form Literacy', 'Rest Planning', 'Goal Tracking']],
  [87, 'Sleep Routine Assistant', 'Lifestyle & Future 81-100', 'agent-productivity', 'Bedtime checklists, wake-time consistency, screen-dimming reminders, and sleep logs.', 'FREE_LOCAL', true, 26, ['Bedtime Routines', 'Sleep Logs', 'Morning Checklists', 'Wind-Down Tips', 'Schedule Alignment']],
  [88, 'Mental Wellness Education', 'Lifestyle & Future 81-100', 'agent-productivity', 'Journaling prompts, breathing exercises, stress-management literacy, and support resources.', 'FREE_LOCAL', true, 26, ['Journaling Prompts', 'Breathing Timers', 'Focus Breaks', 'Habit Reflection', 'Helpline Directory']],
  [89, 'First Aid Information', 'Lifestyle & Future 81-100', 'agent-research', 'Standard offline first-aid reference checklists with clear emergency-service disclaimers.', 'FREE_LOCAL', true, 26, ['Basic Checklists', 'Emergency Numbers', 'Kit Inventory', 'Burns & Cuts Info', 'Preparedness Notes']],
  [90, 'Disaster Preparedness', 'Lifestyle & Future 81-100', 'agent-diagnostic', 'Go-bag checklists, power-outage prep, monsoon/heatwave plans, and emergency contact cards.', 'FREE_LOCAL', true, 26, ['Go-Bag Lists', 'Contact Cards', 'Heat & Flood Prep', 'Power Backup', 'Family Plans']],
  [91, 'Event Planning', 'Lifestyle & Future 81-100', 'agent-productivity', 'Schedules, guest checklists, vendor questions, budgets, and day-of run sheets.', 'FREE_LOCAL', true, 26, ['Run Sheets', 'Guest Lists', 'Vendor Questions', 'Budget Sheets', 'Checklist Timing']],
  [92, 'Sports Intelligence', 'Lifestyle & Future 81-100', 'agent-news', 'Rules guides, verified match recaps, training statistics, and tournament schedules.', 'FREE_TIER_API', false, 26, ['Match Recaps', 'Rule Guides', 'Player Stats', 'Schedule Lookup', 'Training Drills']],
  [93, 'Entertainment Research', 'Lifestyle & Future 81-100', 'agent-research', 'Release guides, non-spoiler summaries, watchlist organization, and genre recommendations.', 'FREE_TIER_API', false, 26, ['Watchlists', 'Non-Spoiler Briefs', 'Genre Guides', 'Release Calendars', 'Review Summaries']],
  [94, 'Book Intelligence', 'Lifestyle & Future 81-100', 'agent-education', 'Reading lists, chapter takeaways, note capture, and author bibliography lookup.', 'FREE_LOCAL', true, 26, ['Reading Lists', 'Chapter Notes', 'Key Ideas', 'Genre Discovery', 'Reading Plans']],
  [95, 'Music Information', 'Lifestyle & Future 81-100', 'agent-research', 'Music theory basics, practice logs, genre history, and instrument maintenance guides.', 'FREE_LOCAL', true, 26, ['Theory Basics', 'Practice Logs', 'Genre History', 'Chord Reference', 'Instrument Care']],
  [96, 'Art and Design Knowledge', 'Lifestyle & Future 81-100', 'agent-education', 'Color theory, typography principles, Indian craft history, and layout critique (no AI image gen).', 'FREE_LOCAL', true, 26, ['Color Theory', 'Typography Rules', 'Art History', 'Layout Critique', 'Craft Heritage']],
  [97, 'Public Transport Intelligence', 'Lifestyle & Future 81-100', 'agent-travel', 'Rail/bus checklists, station guides, route planning notes, and fare literacy.', 'FREE_TIER_API', false, 26, ['Rail Checklists', 'Bus Guides', 'Transfer Buffer', 'Ticket Terms', 'Station Notes']],
  [98, 'Energy Management', 'Lifestyle & Future 81-100', 'agent-data', 'Home watt math, solar payback basics, bill audit checklists, and conservation habits.', 'FREE_LOCAL', true, 26, ['Watt Calculations', 'Solar Basics', 'Bill Audits', 'Appliance Tips', 'Peak Saving']],
  [99, 'Smart Home Integration', 'Lifestyle & Future 81-100', 'agent-automation', 'Matter/open-source smart home guides, routine templates, and local-network safety rules.', 'FREE_LOCAL', true, 26, ['Device Guides', 'Routine Templates', 'Power Scenes', 'Local Control', 'Privacy Settings']],
  [100, 'Future Technology Research', 'Lifestyle & Future 81-100', 'agent-research', 'Emerging standards, robotics, edge AI, quantum computing literacy, and factual trend briefs.', 'FREE_TIER_API', false, 26, ['Edge AI Trends', 'Quantum Basics', 'Open Standards', 'Robotics Literacy', 'Fact-Checked Briefs']],
];

function computeStatusDistribution(deptId: number) {
  // Honest distribution reflecting what is live in this web hub vs designed/planned for native Android Kotlin
  if ([1, 2, 7, 8, 11, 12, 13, 16, 17, 18, 19].includes(deptId)) {
    return { implemented: 65, partiallySupported: 55, designed: 150, planned: 220, notSupported: 10 };
  }
  if ([3, 4, 5, 6, 9, 10, 14, 15, 20].includes(deptId)) {
    return { implemented: 35, partiallySupported: 65, designed: 160, planned: 220, notSupported: 20 };
  }
  if (deptId <= 40) {
    return { implemented: 15, partiallySupported: 40, designed: 120, planned: 310, notSupported: 15 };
  }
  if (deptId <= 80) {
    return { implemented: 10, partiallySupported: 25, designed: 95, planned: 365, notSupported: 5 };
  }
  return { implemented: 8, partiallySupported: 20, designed: 72, planned: 395, notSupported: 5 };
}

export const DEPARTMENTS: DepartmentDefinition[] = RAW_DEPARTMENTS.map(
  ([id, name, tier, primaryAgentId, summary, apiTier, offlineCapable, minAndroidApi, domains]) => ({
    id,
    code: `DEPT-${String(id).padStart(3, '0')}`,
    name,
    tier,
    primaryAgentId,
    slotCount: 500,
    summary,
    apiTier,
    offlineCapable,
    minAndroidApi,
    domains,
    defaultStatusCounts: computeStatusDistribution(id),
  })
);

export const REGISTRY_TOTAL_SLOTS = DEPARTMENTS.length * 500; // 50,000 exact slots

export function getDepartmentById(id: number): DepartmentDefinition | undefined {
  return DEPARTMENTS.find((d) => d.id === id);
}

export function getTotalStatusBreakdown() {
  return DEPARTMENTS.reduce(
    (acc, d) => {
      acc.implemented += d.defaultStatusCounts.implemented;
      acc.partiallySupported += d.defaultStatusCounts.partiallySupported;
      acc.designed += d.defaultStatusCounts.designed;
      acc.planned += d.defaultStatusCounts.planned;
      acc.notSupported += d.defaultStatusCounts.notSupported;
      return acc;
    },
    { implemented: 0, partiallySupported: 0, designed: 0, planned: 0, notSupported: 0 }
  );
}
