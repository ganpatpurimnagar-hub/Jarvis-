import { useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AgentRunLog,
  MemoryItem,
  NoteItem,
  SavedResearchItem,
  TaskItem,
} from '../../shared/types.ts';
import { AGENTS, PERMISSION_REGISTRY } from '../../shared/blueprint.ts';
import { ThemeDefinition } from '../../shared/themes.ts';
import { RealDeviceSnapshot, WorkspacePreferences } from '../utils/storage.ts';
import { ThemeStudioPanel } from './ThemeStudioPanel.tsx';
import { BrandLogo } from './BrandLogo.tsx';

type SettingsSectionId =
  | 'A' | 'B' | 'C' | 'D' | 'E'
  | 'F' | 'G' | 'H' | 'I' | 'J'
  | 'K' | 'L' | 'M' | 'N' | 'O'
  | 'P' | 'Q' | 'R' | 'S' | 'T';

const SETTINGS_CATEGORIES: Array<{
  id: SettingsSectionId;
  title: string;
  keywords: string;
  scope: 'Active (Web & Spec)' | 'Web + Android Spec' | 'Android Native Spec';
}> = [
  { id: 'A', title: 'A. General', keywords: 'language hindi hinglish english greeting response length startup version about creator rajasthan reset', scope: 'Active (Web & Spec)' },
  { id: 'B', title: 'B. Appearance & 20 Themes', keywords: 'themes 20 custom studio colors font radius amoled dark light animation bubble spacing jarvis classic cyber blue desert gold iron man matrix', scope: 'Active (Web & Spec)' },
  { id: 'C', title: 'C. AI Brain', keywords: 'gemini model provider fallback routing personality verification token quota health', scope: 'Web + Android Spec' },
  { id: 'D', title: 'D. One-Chat Control', keywords: 'central chat command intent planning handoff approval history resume preview', scope: 'Active (Web & Spec)' },
  { id: 'E', title: 'E. Voice', keywords: 'microphone manual push to talk tts speech speed language interrupt privacy diagnostics', scope: 'Web + Android Spec' },
  { id: 'F', title: 'F. Search & Research', keywords: 'google youtube search depth citations verify sources saved research cache', scope: 'Active (Web & Spec)' },
  { id: 'G', title: 'G. YouTube', keywords: 'youtube channel analytics transcript comments seo upload planner approval', scope: 'Android Native Spec' },
  { id: 'H', title: 'H. Phone Control', keywords: 'flashlight brightness volume battery storage wifi bluetooth notification accessibility screenshot overlay quick tile', scope: 'Android Native Spec' },
  { id: 'I', title: 'I. Memory & Knowledge', keywords: 'memory preferences facts categories edit delete search export saved research', scope: 'Active (Web & Spec)' },
  { id: 'J', title: 'J. Agents', keywords: '25 agents orchestrator toggle permissions timeout logs health', scope: 'Active (Web & Spec)' },
  { id: 'K', title: 'K. Automation & Tasks', keywords: 'tasks reminders shopping lists notes routines schedules retry workflows', scope: 'Web + Android Spec' },
  { id: 'L', title: 'L. Developer & GitHub', keywords: 'github repository actions gradle apk lint commits pull requests build diagnostics', scope: 'Android Native Spec' },
  { id: 'M', title: 'M. Security & Privacy', keywords: 'pin biometric encryption keystore permission privacy redaction approval wipe', scope: 'Web + Android Spec' },
  { id: 'N', title: 'N. Backend & API', keywords: 'backend url health offline timeout retry rate limits api proxy', scope: 'Web + Android Spec' },
  { id: 'O', title: 'O. Notifications', keywords: 'quiet hours reminders briefing alerts categories priority', scope: 'Web + Android Spec' },
  { id: 'P', title: 'P. Performance & Diagnostics', keywords: 'battery ram storage network probe cpu speech diagnostics cache optimize', scope: 'Active (Web & Spec)' },
  { id: 'Q', title: 'Q. File & Document', keywords: 'pdf txt csv json markdown ocr indexing attachments size limits', scope: 'Web + Android Spec' },
  { id: 'R', title: 'R. Accessibility', keywords: 'large text high contrast screen reader reduce motion keyboard navigation', scope: 'Active (Web & Spec)' },
  { id: 'S', title: 'S. Backup & Restore', keywords: 'export json local backup restore reset wipe themes registry', scope: 'Active (Web & Spec)' },
  { id: 'T', title: 'T. Advanced', keywords: 'developer mode feature registry compatibility recovery logs', scope: 'Active (Web & Spec)' },
];

interface SettingsViewProps {
  initialSection?: SettingsSectionId;
  prefs: WorkspacePreferences;
  activeTheme: ThemeDefinition;
  onUpdatePrefs: (patch: Partial<WorkspacePreferences>) => void;
  memories: MemoryItem[];
  onAddMemory: (item: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteMemory: (id: string) => void;
  tasks: TaskItem[];
  onAddTask: (item: Omit<TaskItem, 'id' | 'createdAt'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  notes: NoteItem[];
  onAddNote: (title: string, body: string) => void;
  onDeleteNote: (id: string) => void;
  savedResearch: SavedResearchItem[];
  onDeleteResearch: (id: string) => void;
  enabledAgentIds: string[];
  onToggleAgent: (id: string) => void;
  agentLogs: AgentRunLog[];
  deviceSnapshot: RealDeviceSnapshot | null;
  onRefreshDevice: () => Promise<void>;
  healthState: { ok: boolean; aiConfigured: boolean; model?: string; checkedAt?: string } | null;
  onCheckHealth: () => Promise<void>;
  onExportBackup: () => void;
  onResetWorkspace: () => void;
  onNavigateTab: (tab: 'chat' | 'activity' | 'registry' | 'architecture') => void;
}

function ToggleRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[var(--border-hairline)] last:border-b-0">
      <div className="space-y-0.5 min-w-0">
        <div className="text-xs font-semibold text-[var(--text-primary)]">{label}</div>
        <div className="text-xs text-[var(--text-secondary)]">{description}</div>
      </div>
      <button
        type="button"
        aria-pressed={value}
        onClick={() => onChange(!value)}
        className={`shrink-0 rounded-md px-3 py-1 text-xs font-semibold border transition-colors min-w-[54px] ${
          value
            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--accent-on-primary)]'
            : 'border-[var(--border-hairline)] bg-[var(--canvas)] text-[var(--text-muted)]'
        }`}
      >
        {value ? 'On' : 'Off'}
      </button>
    </div>
  );
}

export function SettingsView({
  initialSection = 'B',
  prefs,
  activeTheme,
  onUpdatePrefs,
  memories,
  onAddMemory,
  onDeleteMemory,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  notes,
  onAddNote,
  onDeleteNote,
  savedResearch,
  onDeleteResearch,
  enabledAgentIds,
  onToggleAgent,
  agentLogs,
  deviceSnapshot,
  onRefreshDevice,
  healthState,
  onCheckHealth,
  onExportBackup,
  onResetWorkspace,
  onNavigateTab,
}: SettingsViewProps) {
  const [activeCat, setActiveCat] = useState<SettingsSectionId>(initialSection);
  const [search, setSearch] = useState('');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memCategory, setMemCategory] = useState<MemoryItem['category']>('Preference');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskItem['category']>('Task');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const visibleCats = SETTINGS_CATEGORIES.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.title.toLowerCase().includes(q) || c.keywords.includes(q);
  });

  const currentMeta =
    SETTINGS_CATEGORIES.find((c) => c.id === activeCat) ?? SETTINGS_CATEGORIES[0];

  const enabledSet = new Set(enabledAgentIds);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Settings Center
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            20 categorized configuration sections (A–T), 20 instant themes, Custom Studio, memory, agents, diagnostics, and backups.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all 20 settings sections..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-blue)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category sidebar (A–T) */}
        <aside className="lg:col-span-3 jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <div className="max-h-[640px] overflow-y-auto divide-y divide-[var(--border-hairline)]">
            {visibleCats.length === 0 ? (
              <div className="p-4 text-xs text-[var(--text-muted)]">No matching category.</div>
            ) : (
              visibleCats.map((cat) => {
                const selected = activeCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors flex flex-col gap-0.5 ${
                      selected
                        ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]/50'
                    }`}
                  >
                    <span className="truncate">{cat.title}</span>
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {cat.scope}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active category panel */}
        <section className="lg:col-span-9 space-y-5 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {currentMeta.title}
            </h2>
            <span className="text-xs text-[var(--text-muted)]">{currentMeta.scope}</span>
          </div>

          {activeCat === 'A' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1 block">
                  <span className="text-[var(--text-muted)]">Assistant Language</span>
                  <select
                    value={prefs.languagePref}
                    onChange={(e) =>
                      onUpdatePrefs({
                        languagePref: e.target.value as WorkspacePreferences['languagePref'],
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                  >
                    <option value="Auto">Auto-detect (Hindi / Hinglish / English)</option>
                    <option value="Hinglish">Hinglish</option>
                    <option value="Hindi">Hindi</option>
                    <option value="English">English</option>
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-[var(--text-muted)]">Default Response Length</span>
                  <select
                    value={prefs.responseLength}
                    onChange={(e) =>
                      onUpdatePrefs({
                        responseLength: e.target.value as WorkspacePreferences['responseLength'],
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                  >
                    <option value="concise">Concise</option>
                    <option value="balanced">Balanced</option>
                    <option value="detailed">Detailed</option>
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-[var(--text-muted)]">Default Greeting Line</span>
                <input
                  type="text"
                  value={prefs.greetingText}
                  onChange={(e) => onUpdatePrefs({ greetingText: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                />
              </label>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex items-start gap-3.5 text-[var(--text-secondary)]">
                <BrandLogo size={44} />
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">About JARVIS AI</div>
                  <p>Official Name: JARVIS AI · Project Owner: Jishant Goswami · Brand Identity: Made in Rajasthan, India.</p>
                  <p className="text-[var(--text-muted)]">
                    Target Android Minimum: API 26 (Android 8.0+) · Excluded by rule: AI photo generation, AI video generation, hidden background microphone capture.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeCat === 'B' && (
            <ThemeStudioPanel
              prefs={prefs}
              activeTheme={activeTheme}
              onUpdatePrefs={onUpdatePrefs}
            />
          )}

          {activeCat === 'C' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Server-Side Gemini Proxy
                  </div>
                  <div className="text-[var(--text-secondary)] mt-0.5">
                    Status:{' '}
                    {healthState
                      ? healthState.aiConfigured
                        ? `Ready (${healthState.model ?? 'gemini-helium'})`
                        : 'Missing server GEMINI_API_KEY'
                      : 'Not checked'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onCheckHealth()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)]"
                >
                  <RefreshCw size={12} />
                  <span>Check Health</span>
                </button>
              </div>

              <p className="text-[var(--text-secondary)] leading-relaxed">
                In this web workspace, API credentials are managed strictly via server-side environment variables (`process.env.GEMINI_API_KEY`) and are never entered or stored in the browser UI. In the native Android Kotlin blueprint, optional user-supplied keys are encrypted using Android Keystore (`EncryptedSharedPreferences`).
              </p>

              <ToggleRow
                label="Automatic source verification"
                description="Cross-check grounded claims and always note when only search metadata was read."
                value={prefs.autoVerifySources}
                onChange={(v) => onUpdatePrefs({ autoVerifySources: v })}
              />
            </div>
          )}

          {activeCat === 'D' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5">
              <ToggleRow
                label="External & sensitive action approval"
                description="Pause before Class C/D actions (sending messages, publishing, deleting data, code pushes) until explicitly approved."
                value={prefs.externalActionApproval}
                onChange={(v) => onUpdatePrefs({ externalActionApproval: v })}
              />
              <ToggleRow
                label="Show citations under grounded answers"
                description="Display clickable verified source URLs extracted from Google Search grounding."
                value={prefs.showCitations}
                onChange={(v) => onUpdatePrefs({ showCitations: v })}
              />
              <div className="pt-3 text-xs text-[var(--text-secondary)]">
                Try chat commands directly: &ldquo;theme change karke Cyber Blue kar do&rdquo;, &ldquo;Desert Gold theme lagao&rdquo;, &ldquo;open Settings&rdquo;, &ldquo;show Registry&rdquo;.
              </div>
            </div>
          )}

          {activeCat === 'E' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Speaking speed</span>
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {prefs.speechRate.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  value={prefs.speechRate}
                  onChange={(e) => onUpdatePrefs({ speechRate: Number(e.target.value) })}
                  className="w-full accent-[var(--accent-blue)]"
                />
              </div>
              <ToggleRow
                label="Auto-speak replies"
                description="Automatically read assistant replies aloud using your browser/OS voice engine."
                value={prefs.autoSpeak}
                onChange={(v) => onUpdatePrefs({ autoSpeak: v })}
              />
              <p className="text-[var(--text-muted)]">
                Privacy Guarantee: Manual foreground microphone trigger only. Hidden continuous background listening is strictly excluded.
              </p>
            </div>
          )}

          {activeCat === 'F' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4 text-xs">
              <label className="space-y-1 block">
                <span className="text-[var(--text-muted)]">Default Search Depth</span>
                <select
                  value={prefs.searchDepth}
                  onChange={(e) =>
                    onUpdatePrefs({
                      searchDepth: e.target.value as WorkspacePreferences['searchDepth'],
                    })
                  }
                  className="w-full sm:w-64 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                >
                  <option value="quick">Quick Summary</option>
                  <option value="standard">Standard Multi-Source</option>
                  <option value="deep">Deep Comparison</option>
                </select>
              </label>
              <ToggleRow
                label="Always display clickable citations"
                description="Keep grounded web and YouTube metadata links visible beneath search answers."
                value={prefs.showCitations}
                onChange={(v) => onUpdatePrefs({ showCitations: v })}
              />
              <ToggleRow
                label="Offline-first mode"
                description="Keep local memory, tasks, notes, and registry available without sending cloud queries."
                value={prefs.offlineModeOnly}
                onChange={(v) => onUpdatePrefs({ offlineModeOnly: v })}
              />
            </div>
          )}

          {(activeCat === 'G' || activeCat === 'H' || activeCat === 'L') && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3 text-xs text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)]">
                Native Android Configuration Blueprint
              </div>
              <p className="leading-relaxed">
                {activeCat === 'G' &&
                  'YouTube account authorization, analytics interpretation, transcript fetching, and publishing approval gates run with the optional YouTube Data API v3 (10,000 free units/day quota) in the native Kotlin app. Never uploads without explicit confirmation.'}
                {activeCat === 'H' &&
                  'Flashlight torch toggle, system brightness dialog, Bluetooth/Wi-Fi Settings intents, Quick Settings tile, optional overlay, and Accessibility opt-in require official Android APIs inside the native Kotlin APK.'}
                {activeCat === 'L' &&
                  'GitHub repository inspection, branch/PR triage, Gradle unit tests, Android Lint, and APK artifact uploads run through GitHub Actions CI workflows. Check Architecture → Kotlin & GitHub CI for the ready YAML workflow.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('architecture')}
                className="rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 font-semibold text-[var(--accent-on-primary)]"
              >
                Open Architecture Blueprint
              </button>
            </div>
          )}

          {activeCat === 'I' && (
            <div className="space-y-4">
              <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4">
                <ToggleRow
                  label="Enable local memory in chat context"
                  description="Include saved preferences and facts when orchestrating chat replies."
                  value={prefs.memoryEnabled}
                  onChange={(v) => onUpdatePrefs({ memoryEnabled: v })}
                />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!memTitle.trim() || !memContent.trim()) return;
                  onAddMemory({ title: memTitle.trim(), content: memContent.trim(), category: memCategory });
                  setMemTitle('');
                  setMemContent('');
                }}
                className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
              >
                <input
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Memory title"
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                />
                <input
                  value={memContent}
                  onChange={(e) => setMemContent(e.target.value)}
                  placeholder="What should JARVIS AI remember?"
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                />
                <div className="flex gap-2">
                  <select
                    value={memCategory}
                    onChange={(e) => setMemCategory(e.target.value as MemoryItem['category'])}
                    className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-2 py-2 text-[var(--text-primary)]"
                  >
                    <option value="Preference">Preference</option>
                    <option value="Fact">Fact</option>
                    <option value="Goal">Goal</option>
                    <option value="Project">Project</option>
                    <option value="Study">Study</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-blue)] px-3 py-2 font-semibold text-[var(--accent-on-primary)]"
                  >
                    <Plus size={13} />
                    <span>Save</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {memories.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No memories saved yet.</p>
                ) : (
                  memories.map((m) => (
                    <div
                      key={m.id}
                      className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">
                          {m.title} <span className="font-normal text-[var(--text-muted)]">· {m.category}</span>
                        </div>
                        <p className="text-[var(--text-secondary)] mt-0.5">{m.content}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(m.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-red-500"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {savedResearch.length > 0 && (
                <div className="pt-2 space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    Saved Research ({savedResearch.length})
                  </h3>
                  {savedResearch.map((sr) => (
                    <div
                      key={sr.id}
                      className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{sr.query}</span>
                        <button onClick={() => onDeleteResearch(sr.id)} className="text-[var(--text-muted)] hover:text-red-500">
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {sr.sources.slice(0, 3).map((s) => (
                          <a
                            key={s.url}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent-blue)] hover:underline"
                          >
                            <span>{s.title.slice(0, 28)}</span>
                            <ExternalLink size={10} />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeCat === 'J' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {AGENTS.map((agent) => {
                const isCore = agent.id === 'agent-orchestrator';
                const enabled = isCore || enabledSet.has(agent.id);
                const runs = agentLogs.filter((l) => l.agentId === agent.id).length;
                return (
                  <div
                    key={agent.id}
                    className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {agent.number}. {agent.name}
                      </div>
                      <div className="text-[var(--text-secondary)] line-clamp-2">{agent.role}</div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {agent.timeoutSeconds}s timeout · {runs} run{runs === 1 ? '' : 's'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isCore}
                      onClick={() => onToggleAgent(agent.id)}
                      className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
                        isCore
                          ? 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                          : enabled
                          ? 'border-[var(--accent-green)]/40 bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      {isCore ? 'Core' : enabled ? 'Active' : 'Paused'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeCat === 'K' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!taskTitle.trim()) return;
                    onAddTask({ title: taskTitle.trim(), category: taskCategory, done: false });
                    setTaskTitle('');
                  }}
                  className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex gap-2"
                >
                  <input
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Add task / reminder / item..."
                    className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                  />
                  <select
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value as TaskItem['category'])}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-2 text-[var(--text-primary)]"
                  >
                    <option value="Task">Task</option>
                    <option value="Reminder">Reminder</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Study">Study</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--accent-blue)] px-3 py-2 font-semibold text-[var(--accent-on-primary)]"
                  >
                    Add
                  </button>
                </form>

                <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] divide-y divide-[var(--border-hairline)]">
                  {tasks.length === 0 ? (
                    <div className="p-4 text-[var(--text-muted)]">No tasks yet.</div>
                  ) : (
                    tasks.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleTask(t.id)}
                          className="flex items-center gap-2 text-left flex-1 min-w-0"
                        >
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              t.done
                                ? 'border-[var(--accent-green)] bg-[var(--accent-green)] text-white'
                                : 'border-[var(--border-hairline)]'
                            }`}
                          >
                            {t.done && <Check size={11} />}
                          </span>
                          <span className={t.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}>
                            {t.title} · {t.category}
                          </span>
                        </button>
                        <button onClick={() => onDeleteTask(t.id)} className="text-[var(--text-muted)] hover:text-red-500">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!noteTitle.trim() || !noteBody.trim()) return;
                    onAddNote(noteTitle.trim(), noteBody.trim());
                    setNoteTitle('');
                    setNoteBody('');
                  }}
                  className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-2"
                >
                  <input
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note title"
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                  />
                  <textarea
                    rows={2}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Write note..."
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 font-semibold text-[var(--accent-on-primary)]"
                  >
                    Save Note
                  </button>
                </form>

                <div className="space-y-2">
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 space-y-1"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{n.title}</span>
                        <button onClick={() => onDeleteNote(n.id)} className="text-[var(--text-muted)] hover:text-red-500">
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <p className="text-[var(--text-secondary)] whitespace-pre-wrap">{n.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeCat === 'M' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3 text-xs">
              <div className="font-semibold text-[var(--text-primary)]">Permission Dashboard ({PERMISSION_REGISTRY.length})</div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {PERMISSION_REGISTRY.map((p) => (
                  <div key={p.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <span className="font-mono text-[var(--text-primary)]">{p.id}</span>
                      <span className="text-[var(--text-muted)]"> — {p.trigger}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">{p.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeCat === 'N' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-primary)]">Live API Proxy Status</span>
                <button
                  type="button"
                  onClick={() => void onCheckHealth()}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] px-2.5 py-1 text-[var(--text-primary)]"
                >
                  <RefreshCw size={12} />
                  <span>Ping /api/health</span>
                </button>
              </div>
              <div className="font-mono text-[var(--text-secondary)]">
                ok: {String(healthState?.ok ?? 'unknown')} · aiConfigured: {String(healthState?.aiConfigured ?? 'unknown')} · model: {healthState?.model ?? 'gemini-helium'}
              </div>
              <ToggleRow
                label="Offline-only mode"
                description="Prevent outbound AI queries when conserving data or working offline."
                value={prefs.offlineModeOnly}
                onChange={(v) => onUpdatePrefs({ offlineModeOnly: v })}
              />
            </div>
          )}

          {activeCat === 'O' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5">
              <ToggleRow
                label="Quiet hours"
                description="Silence non-urgent reminders and briefings during rest hours (full channel scheduling in Android 8+)."
                value={prefs.quietHoursEnabled}
                onChange={(v) => onUpdatePrefs({ quietHoursEnabled: v })}
              />
            </div>
          )}

          {activeCat === 'P' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => void onRefreshDevice()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-4 py-2 text-xs font-semibold text-[var(--accent-on-primary)]"
              >
                <RefreshCw size={13} />
                <span>Probe Real Device APIs</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4">
                  <div className="text-[var(--text-muted)]">Battery</div>
                  <div className="font-mono text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {deviceSnapshot?.batteryLevelPercent !== null && deviceSnapshot?.batteryLevelPercent !== undefined
                      ? `${deviceSnapshot.batteryLevelPercent}%${deviceSnapshot.batteryCharging ? ' charging' : ''}`
                      : 'Unavailable in browser'}
                  </div>
                </div>
                <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4">
                  <div className="text-[var(--text-muted)]">Origin Storage Quota</div>
                  <div className="font-mono text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {deviceSnapshot?.storageUsedMb !== null && deviceSnapshot?.storageUsedMb !== undefined
                      ? `${deviceSnapshot.storageUsedMb} / ${deviceSnapshot.storageQuotaMb ?? '?'} MB`
                      : 'Unavailable in browser'}
                  </div>
                </div>
                <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4">
                  <div className="text-[var(--text-muted)]">Network & Speech</div>
                  <div className="font-mono text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {deviceSnapshot?.online ? 'Online' : 'Offline'} · STT {deviceSnapshot?.speechRecognitionSupported ? 'Yes' : 'No'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeCat === 'Q' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 text-xs text-[var(--text-secondary)] space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">Supported Attachments in Central Chat</div>
              <p>Text excerpts are read client-side for `.txt`, `.md`, `.json`, `.csv`, `.xml`, `.kt`, `.ts`, `.js`, `.py`, `.yml`, `.gradle`, `.log`, and `.sql` files (up to 250 KB each). Binary PDF/DOCX OCR requires native Android ML Kit integration.</p>
            </div>
          )}

          {activeCat === 'R' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-2">
              <ToggleRow
                label="Large text size"
                description="Increase chat message readability across desktop and mobile."
                value={prefs.fontSize === 'large'}
                onChange={(v) => onUpdatePrefs({ fontSize: v ? 'large' : 'standard' })}
              />
              <ToggleRow
                label="High contrast borders"
                description="Strengthen structural dividers and hairline focus boundaries."
                value={prefs.highContrast}
                onChange={(v) => onUpdatePrefs({ highContrast: v })}
              />
              <ToggleRow
                label="Reduce motion"
                description="Disable transitions and animations for comfort and battery savings."
                value={prefs.reduceMotion}
                onChange={(v) => onUpdatePrefs({ reduceMotion: v })}
              />
            </div>
          )}

          {activeCat === 'S' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4 text-xs">
              <p className="text-[var(--text-secondary)]">
                Export your entire local JARVIS AI workspace (conversations, memories, tasks, notes, settings, active theme, and logs) or download the complete 20-theme specification JSON.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-4 py-2 font-semibold text-[var(--accent-on-primary)]"
                >
                  <Download size={13} />
                  <span>Export Local Backup JSON</span>
                </button>
                <a
                  href="/api/registry/export/themes"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-4 py-2 font-medium text-[var(--text-primary)]"
                >
                  <Download size={13} />
                  <span>themes_registry.json (20)</span>
                </a>
                {!confirmWipe ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-4 py-2 font-medium text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 size={13} />
                    <span>Reset All Local Data</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetWorkspace();
                        setConfirmWipe(false);
                      }}
                      className="rounded-lg bg-red-600 px-3 py-2 font-semibold text-white"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(false)}
                      className="rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeCat === 'T' && (
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-3 text-xs">
              <ToggleRow
                label="Developer mode"
                description="Show detailed routing hints, timeout specs, and machine-readable registry exports."
                value={prefs.developerMode}
                onChange={(v) => onUpdatePrefs({ developerMode: v })}
              />
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('registry')}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)]"
                >
                  Open 50,000-Slot Registry
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('architecture')}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)]"
                >
                  Open Kotlin & GitHub CI Blueprint
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
