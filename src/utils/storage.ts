import {
  AgentRunLog,
  ChatMessage,
  MemoryItem,
  NoteItem,
  SavedResearchItem,
  TaskItem,
} from '../../shared/types.ts';
import { ThemeDefinition } from '../../shared/themes.ts';

export interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface WorkspacePreferences {
  theme: 'dark' | 'light';
  themeId: string;
  customTheme: ThemeDefinition | null;
  amoledMode: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  fontFamilyOverride: 'theme' | 'jakarta' | 'manrope' | 'outfit' | 'mono';
  animationSpeedOverride: 'theme' | 'none' | 'calm' | 'normal' | 'snappy';
  bubbleStyleOverride: 'theme' | 'rounded' | 'sharp' | 'terminal' | 'minimal';
  messageSpacing: 'compact' | 'comfortable' | 'spacious';
  languagePref: 'Auto' | 'Hinglish' | 'Hindi' | 'English';
  greetingText: string;
  responseLength: 'concise' | 'balanced' | 'detailed';
  speechRate: number;
  autoSpeak: boolean;
  fontSize: 'standard' | 'large';
  showCitations: boolean;
  searchDepth: 'quick' | 'standard' | 'deep';
  autoVerifySources: boolean;
  memoryEnabled: boolean;
  externalActionApproval: boolean;
  quietHoursEnabled: boolean;
  offlineModeOnly: boolean;
  developerMode: boolean;
}

export interface RealDeviceSnapshot {
  checkedAt: string;
  online: boolean;
  platform: string;
  language: string;
  cpuCores: number | null;
  deviceMemoryGb: number | null;
  batteryLevelPercent: number | null;
  batteryCharging: boolean | null;
  batteryNote: string;
  storageUsedMb: number | null;
  storageQuotaMb: number | null;
  storageNote: string;
  networkType: string | null;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
}

const KEYS = {
  threads: 'jarvis_ai_threads_v1',
  memories: 'jarvis_ai_memories_v1',
  tasks: 'jarvis_ai_tasks_v1',
  notes: 'jarvis_ai_notes_v1',
  logs: 'jarvis_ai_agent_logs_v1',
  research: 'jarvis_ai_saved_research_v1',
  prefs: 'jarvis_ai_prefs_v1',
  agents: 'jarvis_ai_enabled_agents_v1',
  projects: 'jarvis_ai_projects_v1',
};

export function loadJson<T>(key: keyof typeof KEYS, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(KEYS[key]);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: keyof typeof KEYS, value: T): void {
  try {
    window.localStorage.setItem(KEYS[key], JSON.stringify(value));
  } catch {
    // Storage quota full or restricted environment
  }
}

export function clearAllWorkspaceData(): void {
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

export function exportAllWorkspaceData(payload: {
  threads: ConversationThread[];
  memories: MemoryItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  logs: AgentRunLog[];
  savedResearch: SavedResearchItem[];
  prefs: WorkspacePreferences;
}) {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          officialName: 'JARVIS AI',
          creator: 'Jishant Goswami',
          origin: 'Made in Rajasthan, India',
          exportedAt: new Date().toISOString(),
          projects: loadJson('projects', []),
          ...payload,
        },
        null,
        2
      ),
    ],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jarvis-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Honest probe of real browser APIs — never fabricates hardware metrics
export async function probeDeviceStatus(): Promise<RealDeviceSnapshot> {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
    connection?: { effectiveType?: string; type?: string };
  };

  let batteryLevelPercent: number | null = null;
  let batteryCharging: boolean | null = null;
  let batteryNote = 'Battery API not exposed by this browser (available via native Android BatteryManager).';

  if (typeof nav.getBattery === 'function') {
    try {
      const b = await nav.getBattery();
      batteryLevelPercent = Math.round(b.level * 100);
      batteryCharging = Boolean(b.charging);
      batteryNote = 'Read from live browser Battery API.';
    } catch {
      batteryNote = 'Battery API access blocked by browser policy.';
    }
  }

  let storageUsedMb: number | null = null;
  let storageQuotaMb: number | null = null;
  let storageNote = 'Storage Estimate API not exposed (available via native Android StatFs).';

  if (nav.storage && typeof nav.storage.estimate === 'function') {
    try {
      const est = await nav.storage.estimate();
      if (typeof est.usage === 'number') storageUsedMb = Math.round((est.usage / (1024 * 1024)) * 10) / 10;
      if (typeof est.quota === 'number') storageQuotaMb = Math.round(est.quota / (1024 * 1024));
      storageNote = 'Browser origin quota only (not total phone internal storage).';
    } catch {
      storageNote = 'Could not read browser storage estimate.';
    }
  }

  const win = window as Window & {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };

  return {
    checkedAt: new Date().toISOString(),
    online: navigator.onLine,
    platform: navigator.platform || 'Unknown platform',
    language: navigator.language || 'Unknown',
    cpuCores: typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null,
    deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    batteryLevelPercent,
    batteryCharging,
    batteryNote,
    storageUsedMb,
    storageQuotaMb,
    storageNote,
    networkType: nav.connection?.effectiveType ?? nav.connection?.type ?? null,
    speechRecognitionSupported: Boolean(win.SpeechRecognition || win.webkitSpeechRecognition),
    speechSynthesisSupported: 'speechSynthesis' in window,
  };
}
