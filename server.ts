import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  DEPARTMENTS,
  getDepartmentById,
  getTotalStatusBreakdown,
  REGISTRY_TOTAL_SLOTS,
} from './shared/departments.ts';
import {
  AGENTS,
  API_REGISTRY,
  GLOBAL_SYSTEMS,
  INTEGRATION_REGISTRY,
  PERMISSION_REGISTRY,
  ROADMAP_STAGES,
  TECHNICAL_LIMITATIONS,
  TEST_REGISTRY,
} from './shared/blueprint.ts';
import {
  exportDepartmentRegistry,
  queryFeatureRegistry,
} from './shared/featureGenerator.ts';
import {
  ExecutionStep,
  GroundedSource,
  LocalActionCommand,
  SecurityClass,
} from './shared/types.ts';
import { THEMES } from './shared/themes.ts';
import { createGitHubRouter } from './server/githubRoutes.ts';
import { SessionStore } from './server/sessionStore.ts';
import { createAiIntegrationsRouter } from './server/aiIntegrations.ts';
import { AiStoreStore } from './server/aiStoreStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
const githubSessions = new SessionStore(
  process.env.SESSION_ENCRYPTION_KEY,
  process.env.GITHUB_SESSION_STORE_PATH?.trim() ||
    path.resolve(__dirname, '.data/github-sessions.json')
);
const aiStore = new AiStoreStore(
  process.env.SESSION_ENCRYPTION_KEY,
  process.env.AI_STORE_STATE_PATH?.trim() || path.resolve(__dirname, '.data/ai-store-state.json')
);
app.use(
  '/api/integrations',
  createAiIntegrationsRouter({
    config: {
      geminiApiKey,
      openAiApiKey: process.env.OPENAI_API_KEY?.trim(),
      appUrl: process.env.APP_URL?.trim(),
    },
    sessions: githubSessions,
    gemini: ai,
    store: aiStore,
  })
);
app.use(
  '/api/github',
  createGitHubRouter({
    config: {
      clientId: process.env.GITHUB_CLIENT_ID?.trim(),
      clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim(),
      appUrl: process.env.APP_URL?.trim(),
    },
    sessions: githubSessions,
  })
);

// Simple safe URL validator to prevent javascript: or data: links
function sanitizeHttpUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function classifySourceKind(url: string): GroundedSource['kind'] {
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('github.com') || lower.includes('gitlab.com')) return 'repo';
  if (
    lower.includes('developer.android.com') ||
    lower.includes('kotlinlang.org') ||
    lower.includes('docs.') ||
    lower.includes('mdn') ||
    lower.includes('stackoverflow.com')
  ) {
    return 'docs';
  }
  if (
    lower.includes('reuters.com') ||
    lower.includes('bbc.') ||
    lower.includes('thehindu.com') ||
    lower.includes('indianexpress.com') ||
    lower.includes('news.')
  ) {
    return 'news';
  }
  return 'web';
}

function detectLanguage(text: string): 'English' | 'Hinglish' | 'Hindi' {
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
  const hinglishTokens =
    /\b(karo|kya|kaise|mera|meri|mere|batao|banao|khojo|mein|hai|hain|nahi|chahiye|aaj|kal|par|aur|bhi|dost|check|bhai|yaar|pe|ko|ka|ki|ke|se|wala|wale|hoga|raha|rahe|sakta)\b/i;
  if (hinglishTokens.test(text)) return 'Hinglish';
  return 'English';
}

interface RoutingPlan {
  intent: string;
  departmentIds: number[];
  agentIds: string[];
  riskClass: SecurityClass;
  needsSearch: boolean;
  blockedMediaRequest: boolean;
}

function planRouting(
  prompt: string,
  enabledAgentIds: string[],
  assignedAgentId?: string
): RoutingPlan {
  const p = prompt.toLowerCase();
  const enabled = new Set(enabledAgentIds.length > 0 ? enabledAgentIds : AGENTS.map((a) => a.id));

  // Explicit rule 4 & 5 check: AI photo or video generation banned (English + Hindi/Hinglish)
  const blockedMediaRequest =
    /\b(generate|create|make|banao|banado|bana\s+do|draw)\b.{0,24}\b(image|photo|picture|pic|video|reel|animation|art|wallpaper|tasveer|chitra)\b/i.test(
      p
    );

  let riskClass: SecurityClass = 'CLASS_A_READ_ONLY';
  let intent = 'General Orchestration & Reasoning';
  const departmentIds = new Set<number>([1]);
  const agentIds = new Set<string>(['agent-orchestrator', 'agent-planning']);
  let needsSearch = false;

  // Sensitive / external action checks (Class C / D)
  if (
    /\b(send\s+(email|message|sms|whatsapp)|publish|upload|post\s+to|delete\s+all|wipe\s+data|buy|purchase|pay\s+|transfer\s+money|push\s+code|force\s+push|drop\s+table|factory\s+reset)\b/i.test(
      p
    )
  ) {
    riskClass = 'CLASS_D_SENSITIVE';
    intent = 'Sensitive / External Action (Approval Required)';
    departmentIds.add(14);
    departmentIds.add(16);
    agentIds.add('agent-security');
  } else if (
    /\b(add|save|remember|yaad|remind|reminder|timetable|schedule|note|shopping|list|task|todo|create\s+plan)\b/i.test(
      p
    )
  ) {
    riskClass = 'CLASS_B_REVERSIBLE_LOCAL';
    intent = 'Local Workspace Action';
    departmentIds.add(6);
    agentIds.add('agent-productivity');
  }

  // Search / Research / News / YouTube
  if (
    /\b(search|google|research|khojo|find|latest|today|2026|2025|news|price|compare|verify|fact[\s-]?check|best\s+free|review|tutorial|course|official|source)\b/i.test(
      p
    )
  ) {
    needsSearch = true;
    departmentIds.add(2);
    agentIds.add('agent-google-search');
    agentIds.add('agent-research');
    agentIds.add('agent-verification');
    intent = 'Autonomous Grounded Research';
  }

  if (/\b(youtube|video|videos|channel|shorts|transcript|seo|hashtag|thumbnail)\b/i.test(p)) {
    needsSearch = true;
    departmentIds.add(3);
    agentIds.add('agent-youtube');
    intent = 'YouTube Intelligence & Discovery';
  }

  if (/\b(battery|storage|ram|network|wifi|wi-fi|bluetooth|phone|device|diagnostic|brightness|volume|flashlight|torch|screenshot)\b/i.test(p)) {
    departmentIds.add(5);
    departmentIds.add(17);
    agentIds.add('agent-phone');
    agentIds.add('agent-diagnostic');
    intent = 'Device Status & Diagnostics';
  }

  if (/\b(github|repo|repository|commit|branch|pull\s+request|pr\b|issue|apk|gradle|workflow|actions|build\s+status|ci\b)\b/i.test(p)) {
    departmentIds.add(9);
    agentIds.add('agent-github');
    agentIds.add('agent-developer');
    intent = 'GitHub & APK Engineering';
  }

  if (/\b(code|kotlin|compose|typescript|react|python|bug|debug|error|sql|room|database|api|refactor|test)\b/i.test(p)) {
    departmentIds.add(8);
    agentIds.add('agent-coding');
    agentIds.add('agent-developer');
    if (intent === 'General Orchestration & Reasoning') intent = 'Coding & Architecture Assistance';
  }

  if (/\b(study|timetable|exam|syllabus|padhai|notes|quiz|learn|course|career|interview)\b/i.test(p)) {
    departmentIds.add(11);
    agentIds.add('agent-education');
    if (intent === 'General Orchestration & Reasoning') intent = 'Education & Study Planning';
  }

  if (/\b(memory|remember|yaad|preference|know\s+about\s+me|forget)\b/i.test(p)) {
    departmentIds.add(7);
    agentIds.add('agent-memory');
  }

  if (/\b(file|document|pdf|docx|csv|xlsx|pptx|attachment|summary|summarize|compare)\b/i.test(p)) {
    departmentIds.add(13);
    agentIds.add('agent-file');
    agentIds.add('agent-document');
  }

  if (/\b(news|rajasthan|india|jaipur|headline|current\s+affairs|match|cricket|sports)\b/i.test(p)) {
    needsSearch = true;
    departmentIds.add(34);
    agentIds.add('agent-news');
  }

  if (/\b(travel|trip|itinerary|jaipur|udaipur|jodhpur|train|bus|flight|route|pack)\b/i.test(p)) {
    departmentIds.add(36);
    agentIds.add('agent-travel');
  }

  if (/\b(security|permission|privacy|encrypt|keystore|pin|biometric|phishing|owasp)\b/i.test(p)) {
    departmentIds.add(16);
    agentIds.add('agent-security');
  }

  if (/\b(business|startup|mvp|budget|expense|finance|inventory|calculate|math|csv|spreadsheet)\b/i.test(p)) {
    departmentIds.add(35);
    departmentIds.add(80);
    agentIds.add('agent-business');
    agentIds.add('agent-data');
  }

  if (assignedAgentId && enabled.has(assignedAgentId)) agentIds.add(assignedAgentId);
  const finalAgentIds = Array.from(agentIds).filter(
    (id) => enabled.has(id) || id === 'agent-orchestrator'
  );

  return {
    intent,
    departmentIds: Array.from(departmentIds).slice(0, 6),
    agentIds: finalAgentIds,
    riskClass,
    needsSearch,
    blockedMediaRequest,
  };
}

function buildSystemInstruction(
  languagePref: string,
  memoriesText: string,
  tasksText: string,
  deviceText: string,
  plan: RoutingPlan
): string {
  return `You are JARVIS AI — an advanced personal AI assistant created by Jishant Goswami (Made in Rajasthan, India).
Official name: ALWAYS "JARVIS AI". Never append Ultra, Pro, Max, 2.0, or any suffix.

CORE OPERATING RULES:
1. Language: Match the user naturally in Hindi, Hinglish, or English (user preference: ${languagePref}).
2. Strict Prohibitions:
   - AI photo generation is NOT included. Refuse politely and clearly.
   - AI video generation is NOT included. Refuse politely and clearly.
   - Never pretend you visited a website, watched a video, ran a Gradle build, compiled an APK, sent a message, or controlled Android system hardware when you only read metadata or planned steps.
   - Never describe paid APIs or metered quotas as unlimited free services.
   - Never bypass Android permissions or privacy rules; never propose hidden background microphone monitoring.
3. Honesty & Verification:
   - When using grounded search results, summarize accurately and clearly note what came from search results versus general knowledge.
   - If a request requires native Android permissions (flashlight, Bluetooth/Wi-Fi settings, Accessibility, Quick Settings tile, APK build), clearly explain whether it can run in this web hub vs the native Kotlin/Jetpack Compose Android app.
   - For sensitive/external actions (sending messages, publishing, deleting data, purchases, pushing code), NEVER claim you executed it. Prepare a preview and explicitly ask for user approval.
4. Concise, structured formatting: Use clean headings, bullet points, or Markdown tables where helpful. Be practical, accurate, and warm without roleplay jargon or hype.

ACTIVE ROUTING CONTEXT:
- Intent: ${plan.intent}
- Risk Class: ${plan.riskClass}
- Departments: ${plan.departmentIds.map((id) => getDepartmentById(id)?.name ?? id).join(', ')}
- Assigned Agents: ${plan.agentIds.join(', ')}

SAVED USER MEMORIES (may be empty):
${memoriesText || 'None saved yet.'}

CURRENT LOCAL TASKS/REMINDERS (may be empty):
${tasksText || 'None saved yet.'}

CURRENT BROWSER/DEVICE SNAPSHOT (real reported values only):
${deviceText || 'No snapshot sent.'}

OPTIONAL LOCAL ACTION PROPOSALS:
Available 20 theme names: ${THEMES.map((t) => `${t.name} (${t.id})`).join(', ')}.
If the user explicitly asks to remember a fact, add a task/reminder/shopping item, save a note, build a study timetable, switch the app theme, update a setting, open a view (chat/activity/registry/architecture/settings), or perform a sensitive/external action requiring approval, append a single block at the VERY END of your reply in this exact format (valid JSON array, max 5 items):
<<<JARVIS_ACTIONS>>>
[
  {
    "type": "ADD_MEMORY" | "ADD_TASK" | "ADD_NOTE" | "ADD_SHOPPING_ITEM" | "ADD_REMINDER" | "CREATE_TIMETABLE" | "CHECK_DEVICE" | "SET_THEME" | "UPDATE_SETTING" | "NAVIGATE_TAB" | "REQUEST_APPROVAL",
    "title": "Short clear title",
    "payload": { "content": "Details", "themeId": "optional theme id for SET_THEME", "tab": "optional tab for NAVIGATE_TAB", "category": "Preference|Fact|Goal|Project|Study|Task|Reminder|Shopping", "dueLabel": "Optional time/date" },
    "riskClass": "CLASS_A_READ_ONLY" | "CLASS_B_REVERSIBLE_LOCAL" | "CLASS_C_EXTERNAL_ACTION" | "CLASS_D_SENSITIVE",
    "requiresApproval": true | false
  }
]
<<<END_JARVIS_ACTIONS>>>
Only emit <<<JARVIS_ACTIONS>>> when the user genuinely wants to record something, create a timetable/note/list, change theme/setting, navigate, check device status, or requested a sensitive/external action needing approval. Omit the block for pure Q&A or research.`;
}

const VALID_ACTION_TYPES = new Set([
  'ADD_MEMORY',
  'ADD_TASK',
  'ADD_NOTE',
  'ADD_SHOPPING_ITEM',
  'ADD_REMINDER',
  'CREATE_TIMETABLE',
  'CHECK_DEVICE',
  'SET_THEME',
  'UPDATE_SETTING',
  'NAVIGATE_TAB',
  'REQUEST_APPROVAL',
]);

const VALID_RISK_CLASSES = new Set<SecurityClass>([
  'CLASS_A_READ_ONLY',
  'CLASS_B_REVERSIBLE_LOCAL',
  'CLASS_C_EXTERNAL_ACTION',
  'CLASS_D_SENSITIVE',
]);

function extractActions(rawText: string): {
  cleanText: string;
  actions: LocalActionCommand[];
} {
  const startTag = '<<<JARVIS_ACTIONS>>>';
  const endTag = '<<<END_JARVIS_ACTIONS>>>';
  const sIdx = rawText.indexOf(startTag);
  const eIdx = rawText.indexOf(endTag);

  if (sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
    return { cleanText: rawText.trim(), actions: [] };
  }

  const cleanText = `${rawText.slice(0, sIdx)}${rawText.slice(eIdx + endTag.length)}`.trim();
  const jsonBody = rawText.slice(sIdx + startTag.length, eIdx).trim();

  try {
    const parsed = JSON.parse(jsonBody);
    if (!Array.isArray(parsed)) return { cleanText, actions: [] };

    const actions: LocalActionCommand[] = [];
    for (let i = 0; i < Math.min(parsed.length, 5); i++) {
      const item = parsed[i];
      if (!item || typeof item !== 'object') continue;
      if (!VALID_ACTION_TYPES.has(String(item.type))) continue;
      const risk: SecurityClass = VALID_RISK_CLASSES.has(item.riskClass)
        ? item.riskClass
        : 'CLASS_B_REVERSIBLE_LOCAL';
      const title = String(item.title ?? '').trim().slice(0, 140);
      if (!title) continue;

      const safePayload: Record<string, string | string[] | number | boolean> = {};
      if (item.payload && typeof item.payload === 'object') {
        for (const [k, v] of Object.entries(item.payload)) {
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            safePayload[k] = typeof v === 'string' ? v.slice(0, 2000) : v;
          } else if (Array.isArray(v)) {
            safePayload[k] = v.filter((x) => typeof x === 'string').slice(0, 20);
          }
        }
      }

      actions.push({
        id: `act-${Date.now()}-${i}`,
        type: item.type,
        title,
        payload: safePayload,
        riskClass: risk,
        requiresApproval: Boolean(
          item.requiresApproval ||
            item.type === 'REQUEST_APPROVAL' ||
            risk === 'CLASS_C_EXTERNAL_ACTION' ||
            risk === 'CLASS_D_SENSITIVE'
        ),
      });
    }
    return { cleanText, actions };
  } catch {
    return { cleanText, actions: [] };
  }
}

// ---------- API ROUTES ----------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'JARVIS AI',
    aiConfigured: Boolean(ai),
    model: 'gemini-helium',
    totalDepartments: DEPARTMENTS.length,
    totalRegistrySlots: REGISTRY_TOTAL_SLOTS,
    totalAgents: AGENTS.length,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/registry/summary', (_req: Request, res: Response) => {
  res.json({
    officialName: 'JARVIS AI',
    creator: 'Jishant Goswami',
    origin: 'Made in Rajasthan, India',
    totalDepartments: DEPARTMENTS.length,
    totalSlots: REGISTRY_TOTAL_SLOTS,
    slotsPerDepartment: 500,
    statusBreakdown: getTotalStatusBreakdown(),
    departments: DEPARTMENTS,
    agents: AGENTS,
  });
});

app.get('/api/registry/features', (req: Request, res: Response) => {
  const deptParam = req.query.dept ? Number(req.query.dept) : undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 25;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;

  if (deptParam !== undefined && (!Number.isInteger(deptParam) || deptParam < 1 || deptParam > 100)) {
    res.status(400).json({ error: 'Department ID must be an integer between 1 and 100.' });
    return;
  }

  const result = queryFeatureRegistry({
    departmentId: deptParam,
    status,
    query: q,
    page: Number.isFinite(page) ? page : 1,
    limit: Number.isFinite(limit) ? limit : 25,
  });
  res.json(result);
});

app.get('/api/registry/export/:artifact', (req: Request, res: Response) => {
  const artifact = String(req.params.artifact ?? '').toLowerCase();

  let filename = '';
  let data: unknown = null;

  if (artifact === 'departments') {
    filename = 'departments.json';
    data = { officialName: 'JARVIS AI', totalDepartments: DEPARTMENTS.length, departments: DEPARTMENTS };
  } else if (artifact === 'agents') {
    filename = 'agent_registry.json';
    data = { officialName: 'JARVIS AI', totalAgents: AGENTS.length, agents: AGENTS };
  } else if (artifact === 'permissions') {
    filename = 'permission_registry.json';
    data = { officialName: 'JARVIS AI', permissions: PERMISSION_REGISTRY };
  } else if (artifact === 'integrations') {
    filename = 'integration_registry.json';
    data = { officialName: 'JARVIS AI', integrations: INTEGRATION_REGISTRY };
  } else if (artifact === 'api') {
    filename = 'api_registry.json';
    data = { officialName: 'JARVIS AI', endpoints: API_REGISTRY };
  } else if (artifact === 'tests') {
    filename = 'test_registry.json';
    data = { officialName: 'JARVIS AI', tests: TEST_REGISTRY };
  } else if (artifact === 'status') {
    filename = 'implementation_status.json';
    data = {
      officialName: 'JARVIS AI',
      totalSlots: REGISTRY_TOTAL_SLOTS,
      statusBreakdown: getTotalStatusBreakdown(),
      roadmap: ROADMAP_STAGES,
      limitations: TECHNICAL_LIMITATIONS,
    };
  } else if (artifact === 'global-systems') {
    filename = 'global_systems.json';
    data = { officialName: 'JARVIS AI', systems: GLOBAL_SYSTEMS };
  } else if (artifact === 'themes') {
    filename = 'themes_registry.json';
    data = { officialName: 'JARVIS AI', totalThemes: THEMES.length, themes: THEMES };
  } else if (/^dept-\d{1,3}$/.test(artifact)) {
    const id = Number(artifact.replace('dept-', ''));
    if (id < 1 || id > 100) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    const features = exportDepartmentRegistry(id);
    filename = `feature_registry_dept_${String(id).padStart(3, '0')}.json`;
    data = {
      officialName: 'JARVIS AI',
      department: getDepartmentById(id),
      slotCount: features.length,
      features,
    };
  } else {
    res.status(404).json({ error: 'Unknown registry artifact requested.' });
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(data, null, 2));
});

app.post('/api/jarvis/chat', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const body = req.body ?? {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 12000) {
      res.status(400).json({ error: 'Please provide a valid message (up to 12,000 characters).' });
      return;
    }

    const languagePref = typeof body.languagePref === 'string' ? body.languagePref : 'Auto';
    const enabledAgentIds: string[] = Array.isArray(body.enabledAgentIds)
      ? body.enabledAgentIds.filter((id: unknown) => typeof id === 'string')
      : AGENTS.map((a) => a.id);
    const assignedAgentId =
      typeof body.assignedAgentId === 'string' ? body.assignedAgentId : undefined;
    if (
      body.assignedAgentId !== undefined &&
      (!assignedAgentId ||
        !AGENTS.some((agent) => agent.id === assignedAgentId) ||
        !enabledAgentIds.includes(assignedAgentId))
    ) {
      res.status(400).json({ error: 'Choose an enabled JARVIS agent for this task.' });
      return;
    }

    const historyInput: Array<{ role: string; content: string }> = Array.isArray(body.history)
      ? body.history
          .filter(
            (m: unknown): m is { role: string; content: string } =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof (m as { role?: unknown }).role === 'string' &&
              typeof (m as { content?: unknown }).content === 'string'
          )
          .slice(-10)
      : [];

    const memoriesInput: Array<{ title: string; content: string; category: string }> = Array.isArray(body.memories)
      ? body.memories
          .filter((m: unknown): m is Record<string, unknown> => Boolean(m) && typeof m === 'object' && !Array.isArray(m))
          .slice(0, 20)
          .map((m: Record<string, unknown>) => ({
            title: String(m.title ?? ''),
            content: String(m.content ?? ''),
            category: String(m.category ?? 'General'),
          }))
      : [];

    const tasksInput: Array<{ title: string; category: string; done: boolean; dueLabel?: string }> = Array.isArray(body.tasks)
      ? body.tasks
          .filter((t: unknown): t is Record<string, unknown> => Boolean(t) && typeof t === 'object' && !Array.isArray(t))
          .slice(0, 20)
          .map((t: Record<string, unknown>) => ({
            title: String(t.title ?? ''),
            category: String(t.category ?? 'Task'),
            done: Boolean(t.done),
            dueLabel: t.dueLabel !== undefined ? String(t.dueLabel) : undefined,
          }))
      : [];

    const attachmentsInput: Array<{ name: string; mimeType: string; size: number; textContent?: string }> = Array.isArray(
      body.attachments
    )
      ? body.attachments
          .filter((a: unknown): a is Record<string, unknown> => Boolean(a) && typeof a === 'object' && !Array.isArray(a))
          .slice(0, 4)
          .map((a: Record<string, unknown>) => ({
            name: String(a.name ?? 'attachment'),
            mimeType: String(a.mimeType ?? 'application/octet-stream'),
            size: Number(a.size) || 0,
            textContent: typeof a.textContent === 'string' ? a.textContent : undefined,
          }))
      : [];

    const deviceSnapshot =
      body.deviceSnapshot && typeof body.deviceSnapshot === 'object'
        ? JSON.stringify(body.deviceSnapshot).slice(0, 1200)
        : '';

    const languageDetected = detectLanguage(message);
    const plan = planRouting(message, enabledAgentIds, assignedAgentId);

    // Handle explicit policy block (AI photo/video generation) immediately and honestly
    if (plan.blockedMediaRequest) {
      const reply =
        languageDetected === 'Hinglish' || languageDetected === 'Hindi'
          ? 'JARVIS AI specification ke mutabik **AI photo generation aur AI video generation** is app mein shamil nahi hain (Rules 4 & 5).\n\nMain aapki in kaamon mein madad kar sakta hoon:\n- Design layout, color palette, typography, ya UI/UX critique\n- Free open-source tools aur tutorials ki grounded research\n- Android Jetpack Compose code ya workflow planning'
          : 'Per the JARVIS AI specification, **AI photo generation and AI video generation** are strictly excluded from this app (Rules 4 & 5).\n\nI can help instead with:\n- UI/UX layout critique, typography, and color theory\n- Grounded research for free open-source creative tools and tutorials\n- Android Jetpack Compose code, planning, or documentation';

      const steps: ExecutionStep[] = [
        {
          id: 'step-policy',
          label: 'Policy Verification',
          agentId: 'agent-security',
          agentName: 'Security Agent',
          status: 'completed',
          detail: 'Blocked AI image/video generation per specification Rules 4 & 5.',
        },
      ];

      res.json({
        content: reply,
        languageDetected,
        intent: 'Policy Enforcement (Excluded Feature)',
        riskClass: 'CLASS_A_READ_ONLY',
        departmentIds: [1, 16],
        agentsUsed: ['agent-orchestrator', 'agent-security'],
        steps,
        sources: [],
        proposedActions: [],
        verificationSummary: 'Enforced specification exclusion without calling external generation tools.',
        durationMs: Date.now() - startedAt,
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error:
          'Server-side AI is not configured yet (missing GEMINI_API_KEY in server environment). Local tools—Registry, Memory, Notes, Tasks, Diagnostics, and JSON Exports—remain fully available offline.',
      });
      return;
    }

    const memoriesText = memoriesInput
      .map((m) => `- [${String(m.category).slice(0, 30)}] ${String(m.title).slice(0, 80)}: ${String(m.content).slice(0, 300)}`)
      .join('\n');

    const tasksText = tasksInput
      .map(
        (t) =>
          `- [${t.done ? 'DONE' : 'OPEN'} · ${String(t.category).slice(0, 20)}] ${String(t.title).slice(0, 120)}${
            t.dueLabel ? ` (${String(t.dueLabel).slice(0, 40)})` : ''
          }`
      )
      .join('\n');

    const systemInstruction = buildSystemInstruction(
      languagePref,
      memoriesText,
      tasksText,
      deviceSnapshot,
      plan
    );

    const attachmentContext = attachmentsInput
      .map((att) => {
        const header = `Attached file: ${String(att.name).slice(0, 120)} (${String(att.mimeType).slice(0, 80)}, ${Number(att.size) || 0} bytes)`;
        if (att.textContent && typeof att.textContent === 'string') {
          return `${header}\nContent excerpt:\n${att.textContent.slice(0, 8000)}`;
        }
        return `${header}\n(Binary content not extracted in browser; analyze based on filename/type or ask for text paste.)`;
      })
      .join('\n\n');

    const historyTranscript = historyInput
      .map((m) => `${m.role === 'assistant' ? 'JARVIS AI' : 'User'}: ${m.content.slice(0, 1600)}`)
      .join('\n\n');

    const composedPrompt = [
      historyTranscript ? `CONVERSATION HISTORY:\n${historyTranscript}` : '',
      attachmentContext ? `ATTACHMENTS:\n${attachmentContext}` : '',
      `CURRENT USER REQUEST:\n${message}`,
    ]
      .filter(Boolean)
      .join('\n\n---\n\n');

    const tools = plan.needsSearch ? [{ type: 'google_search' as const }] : undefined;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: composedPrompt,
      system_instruction: systemInstruction,
      ...(tools ? { tools } : {}),
      store: false,
    });

    const rawOutput = interaction.output_text ?? '';
    if (!rawOutput.trim()) {
      res.status(502).json({
        error: 'The AI backend returned an empty response. Please rephrase or try again.',
      });
      return;
    }

    // Extract real grounded citations
    const sourceMap = new Map<string, GroundedSource>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                const safeUrl = sanitizeHttpUrl(ann.url);
                if (safeUrl && !sourceMap.has(safeUrl)) {
                  sourceMap.set(safeUrl, {
                    title: String(ann.title || new URL(safeUrl).hostname).slice(0, 120),
                    url: safeUrl,
                    kind: classifySourceKind(safeUrl),
                    verificationNote: 'Returned via grounded Google Search metadata (not directly browsed).',
                  });
                }
              }
            }
          }
        }
      }
    }
    const sources = Array.from(sourceMap.values()).slice(0, 12);

    const { cleanText, actions } = extractActions(rawOutput);

    // Build honest execution trace for UI
    const agentLookup = new Map(AGENTS.map((a) => [a.id, a.name]));
    const steps: ExecutionStep[] = [
      {
        id: 'step-intent',
        label: 'Intent & Language Detection',
        agentId: 'agent-orchestrator',
        agentName: agentLookup.get('agent-orchestrator') ?? 'Main JARVIS Orchestrator',
        status: 'completed',
        detail: `Detected ${languageDetected} · ${plan.intent} · ${plan.riskClass.replace(/_/g, ' ')}.`,
      },
      {
        id: 'step-route',
        label: 'Department & Agent Routing',
        agentId: 'agent-planning',
        agentName: agentLookup.get('agent-planning') ?? 'Planning Agent',
        status: 'completed',
        detail: `Routed to ${plan.departmentIds.length} department(s) and ${plan.agentIds.length} active agent(s).`,
      },
    ];

    if (plan.needsSearch) {
      steps.push({
        id: 'step-search',
        label: 'Google Search Grounding',
        agentId: 'agent-google-search',
        agentName: agentLookup.get('agent-google-search') ?? 'Google Search Agent',
        status: 'completed',
        detail:
          sources.length > 0
            ? `Retrieved ${sources.length} unique grounded source link(s).`
            : 'Grounded search enabled; no external citation links returned for this answer.',
      });
    }

    if (plan.riskClass === 'CLASS_D_SENSITIVE' || actions.some((a) => a.requiresApproval)) {
      steps.push({
        id: 'step-approval',
        label: 'Security Approval Gate',
        agentId: 'agent-security',
        agentName: agentLookup.get('agent-security') ?? 'Security Agent',
        status: 'needs_approval',
        detail: 'Sensitive or external action paused until you explicitly approve it below.',
      });
    }

    steps.push({
      id: 'step-verify',
      label: 'Response Verification',
      agentId: 'agent-verification',
      agentName: agentLookup.get('agent-verification') ?? 'Verification Agent',
      status: 'completed',
      detail:
        sources.length > 0
          ? `Citations attached (${sources.length}). Note: only search metadata was read unless explicitly pasted.`
          : 'No unverified external browsing or fake device execution claimed.',
    });

    const verificationSummary =
      sources.length > 0
        ? `${sources.length} grounded web source(s) attached`
        : plan.needsSearch
        ? 'Search grounding checked; review dates manually'
        : 'Local reasoning and context response';

    res.json({
      content: cleanText,
      languageDetected,
      intent: plan.intent,
      riskClass: plan.riskClass,
      departmentIds: plan.departmentIds,
      agentsUsed: plan.agentIds,
      steps,
      sources,
      proposedActions: actions,
      verificationSummary,
      durationMs: Date.now() - startedAt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    const isQuota = /429|RESOURCE_EXHAUSTED/i.test(message);
    const isAuth = /401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(message);

    res.status(isQuota ? 429 : isAuth ? 403 : 502).json({
      error: isQuota
        ? 'AI provider rate limit or quota reached (429). Please retry shortly or check quota configuration.'
        : isAuth
        ? 'Server-side AI key validation failed. Please verify GEMINI_API_KEY in Settings > Secrets.'
        : 'Upstream AI request failed. Please try again in a moment.',
    });
  }
});

// Mount Vite in dev or serve static dist in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api/')) {
          res.sendFile(path.join(distDir, 'index.html'));
          return;
        }
        next();
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JARVIS AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JARVIS AI server:', err);
  process.exit(1);
});
