import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AgentRunLog,
  AttachmentItem,
  ChatMessage,
  LocalActionCommand,
  MemoryItem,
  NoteItem,
  SavedResearchItem,
  TaskItem,
} from '../shared/types.ts';
import { AGENTS } from '../shared/blueprint.ts';
import { findThemeByIdOrName, THEMES } from '../shared/themes.ts';
import { TopBar, NavTab } from './components/TopBar.tsx';
import { ChatWorkspace } from './components/ChatWorkspace.tsx';
import { RegistryView } from './components/RegistryView.tsx';
import { ActivityView } from './components/ActivityView.tsx';
import { ArchitectureView } from './components/ArchitectureView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { GitHubView } from './components/GitHubView.tsx';
import { ProjectsView } from './components/ProjectsView.tsx';
import { AiStoreView } from './components/AiStoreView.tsx';
import {
  clearAllWorkspaceData,
  ConversationThread,
  exportAllWorkspaceData,
  loadJson,
  probeDeviceStatus,
  RealDeviceSnapshot,
  saveJson,
  WorkspacePreferences,
} from './utils/storage.ts';
import { applyThemeToDocument, resolveActiveTheme } from './utils/themeEngine.ts';

function makeThread(title = 'New conversation'): ConversationThread {
  return {
    id: `thr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

const DEFAULT_PREFS: WorkspacePreferences = {
  theme: 'dark',
  themeId: 'jarvis-classic',
  customTheme: null,
  amoledMode: false,
  reduceMotion: false,
  highContrast: false,
  fontFamilyOverride: 'theme',
  animationSpeedOverride: 'theme',
  bubbleStyleOverride: 'theme',
  messageSpacing: 'comfortable',
  languagePref: 'Auto',
  greetingText:
    'One central conversation for grounded Google and YouTube research, Hindi, Hinglish, and English voice or text commands, 20 instant themes, local memory, and Android architecture planning.',
  responseLength: 'balanced',
  speechRate: 1.0,
  autoSpeak: false,
  fontSize: 'standard',
  showCitations: true,
  searchDepth: 'standard',
  autoVerifySources: true,
  memoryEnabled: true,
  externalActionApproval: true,
  quietHoursEnabled: false,
  offlineModeOnly: false,
  developerMode: false,
};

const ALL_AGENT_IDS = AGENTS.map((a) => a.id);

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [githubProject, setGithubProject] = useState<{
    id: string;
    repositoryId: number;
    branch: string;
  } | null>(null);

  const [threads, setThreads] = useState<ConversationThread[]>(() => {
    const saved = loadJson<ConversationThread[]>('threads', []);
    return saved.length > 0 ? saved : [makeThread('Main Chat')];
  });
  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    const saved = loadJson<ConversationThread[]>('threads', []);
    return saved[0]?.id ?? '';
  });

  const [memories, setMemories] = useState<MemoryItem[]>(() => loadJson('memories', []));
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadJson('tasks', []));
  const [notes, setNotes] = useState<NoteItem[]>(() => loadJson('notes', []));
  const [agentLogs, setAgentLogs] = useState<AgentRunLog[]>(() => loadJson('logs', []));
  const [savedResearch, setSavedResearch] = useState<SavedResearchItem[]>(() =>
    loadJson('research', [])
  );
  const [prefs, setPrefs] = useState<WorkspacePreferences>(() => ({
    ...DEFAULT_PREFS,
    ...loadJson<Partial<WorkspacePreferences>>('prefs', {}),
  }));
  const [enabledAgentIds, setEnabledAgentIds] = useState<string[]>(() => {
    const saved = loadJson<string[]>('agents', []);
    return saved.length > 0 ? saved : ALL_AGENT_IDS;
  });

  const [loading, setLoading] = useState(false);
  const [deviceSnapshot, setDeviceSnapshot] = useState<RealDeviceSnapshot | null>(null);
  const [healthState, setHealthState] = useState<{
    ok: boolean;
    aiConfigured: boolean;
    model?: string;
    checkedAt?: string;
  } | null>(null);

  const effectiveThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) ?? threads[0];
  }, [threads, activeThreadId]);

  const activeTheme = useMemo(
    () => resolveActiveTheme(prefs.themeId, prefs.customTheme),
    [prefs.themeId, prefs.customTheme]
  );

  useEffect(() => {
    if (effectiveThread && effectiveThread.id !== activeThreadId) {
      setActiveThreadId(effectiveThread.id);
    }
  }, [effectiveThread, activeThreadId]);

  // Apply centralized ThemeEngine instantly whenever theme or display overrides change
  useEffect(() => {
    applyThemeToDocument(activeTheme, prefs);
  }, [activeTheme, prefs.amoledMode, prefs.reduceMotion, prefs.highContrast, prefs.fontFamilyOverride, prefs.animationSpeedOverride]);

  // Persist local workspace slices
  useEffect(() => saveJson('threads', threads), [threads]);
  useEffect(() => saveJson('memories', memories), [memories]);
  useEffect(() => saveJson('tasks', tasks), [tasks]);
  useEffect(() => saveJson('notes', notes), [notes]);
  useEffect(() => saveJson('logs', agentLogs.slice(0, 120)), [agentLogs]);
  useEffect(() => saveJson('research', savedResearch), [savedResearch]);
  useEffect(() => saveJson('prefs', prefs), [prefs]);
  useEffect(() => saveJson('agents', enabledAgentIds), [enabledAgentIds]);

  const refreshDevice = useCallback(async () => {
    const snap = await probeDeviceStatus();
    setDeviceSnapshot(snap);
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealthState({
        ok: Boolean(data.ok),
        aiConfigured: Boolean(data.aiConfigured),
        model: data.model,
        checkedAt: new Date().toISOString(),
      });
    } catch {
      setHealthState({ ok: false, aiConfigured: false, checkedAt: new Date().toISOString() });
    }
  }, []);

  useEffect(() => {
    void refreshDevice();
    void checkHealth();
  }, [refreshDevice, checkHealth]);

  const handleNewChat = () => {
    const next = makeThread('New conversation');
    setThreads((prev) => [next, ...prev]);
    setActiveThreadId(next.id);
    setActiveTab('chat');
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const fresh = makeThread('Main Chat');
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === id) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleToggleAgent = (id: string) => {
    if (id === 'agent-orchestrator') return;
    setEnabledAgentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUpdatePrefs = (patch: Partial<WorkspacePreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const applyThemeById = (themeId: string) => {
    const allThemes = prefs.customTheme ? [...THEMES.filter((t) => t.id !== 'custom-studio'), prefs.customTheme] : THEMES;
    const found = findThemeByIdOrName(themeId, allThemes);
    if (!found) return null;
    setPrefs((prev) => ({
      ...prev,
      themeId: found.id,
      theme: found.mode,
      amoledMode: found.id === 'midnight-black' ? prev.amoledMode : false,
    }));
    return found;
  };

  const handleAddMemory = (item: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setMemories((prev) => [
      { ...item, id: `mem-${Date.now()}`, createdAt: now, updatedAt: now },
      ...prev,
    ]);
  };

  const handleAddTask = (item: Omit<TaskItem, 'id' | 'createdAt'>) => {
    setTasks((prev) => [
      { ...item, id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, createdAt: new Date().toISOString() },
      ...prev,
    ]);
  };

  const handleAddNote = (title: string, body: string) => {
    const now = new Date().toISOString();
    setNotes((prev) => [
      { id: `nte-${Date.now()}`, title, body, createdAt: now, updatedAt: now },
      ...prev,
    ]);
  };

  const appendLocalTurn = (threadId: string, userMsg: ChatMessage, replyText: string, intent: string, summary: string) => {
    const assistantMsg: ChatMessage = {
      id: `msg-a-${Date.now()}`,
      role: 'assistant',
      content: replyText,
      timestamp: new Date().toISOString(),
      intent,
      riskClass: 'CLASS_B_REVERSIBLE_LOCAL',
      departmentIds: [1, 18],
      agentsUsed: ['agent-orchestrator'],
      steps: [
        {
          id: `step-local-${Date.now()}`,
          label: 'Local Command Executed',
          agentId: 'agent-orchestrator',
          agentName: 'Main JARVIS Orchestrator',
          status: 'completed',
          detail: summary,
        },
      ],
      verificationSummary: summary,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              title: t.messages.length === 0 ? userMsg.content.slice(0, 44) : t.title,
              updatedAt: new Date().toISOString(),
              messages: [...t.messages, userMsg, assistantMsg],
            }
          : t
      )
    );

    setAgentLogs((prev) => [
      {
        id: `log-loc-${Date.now()}`,
        timestamp: new Date().toISOString(),
        agentId: 'agent-orchestrator',
        agentName: 'Main JARVIS Orchestrator',
        intent,
        status: 'completed' as const,
        durationMs: 1,
        summary,
      },
      ...prev,
    ].slice(0, 120));
  };

  const handleSendMessage = async (
    text: string,
    attachments: AttachmentItem[],
    requestedAgentIds?: string[],
    assignedAgentId?: string
  ) => {
    if (!effectiveThread) return;
    const threadId = effectiveThread.id;

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      attachments: attachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
      })),
    };

    // Instant zero-latency local ThemeEngine control from central chat (works offline too!)
    if (/\btheme\b/i.test(text) && !/\b(explain|what|create|design|css|kotlin|code)\b/i.test(text)) {
      const matchedTheme = findThemeByIdOrName(text, THEMES);
      if (matchedTheme) {
        applyThemeById(matchedTheme.id);
        const isHinglish = /\b(karke|kar\s+do|lagao|banao|badlo)\b/i.test(text);
        const reply = isHinglish
          ? `Theme turant **${matchedTheme.name}** (${matchedTheme.mode}) par switch kar diya gaya hai. Isse aap **Settings → B. Appearance & 20 Themes** mein customize ya export bhi kar sakte hain.`
          : `Switched instantly to **${matchedTheme.name}** (${matchedTheme.mode} mode). You can preview all 20 themes or customize it further under **Settings → B. Appearance & 20 Themes**.`;
        appendLocalTurn(threadId, userMsg, reply, 'Theme Switch (One-Chat Control)', `Applied ${matchedTheme.name} theme locally`);
        return;
      }
    }

    // Instant navigation shortcuts from central chat
    if (/^(jarvis,?\s*)?(open|show|kholo)\s+(settings|themes|registry|activity|architecture)\b/i.test(text.trim())) {
      const lower = text.toLowerCase();
      const target: NavTab = lower.includes('registry')
        ? 'registry'
        : lower.includes('activity')
        ? 'activity'
        : lower.includes('architecture')
        ? 'architecture'
        : 'settings';
      setActiveTab(target);
      appendLocalTurn(
        threadId,
        userMsg,
        `Opened **${target.charAt(0).toUpperCase() + target.slice(1)}**.`,
        'Local Navigation',
        `Navigated to ${target}`
      );
      return;
    }

    // Respect Offline-Only preference honestly
    if (prefs.offlineModeOnly) {
      appendLocalTurn(
        threadId,
        userMsg,
        'Offline-only mode is currently **On** in **Settings → N. Backend & API**. Local commands (theme switching, memory, tasks, notes, registry, and device diagnostics) work offline; turn off Offline-only mode to run cloud AI or Google Search research.',
        'Offline Mode Guard',
        'Blocked outbound AI query per user setting'
      );
      return;
    }

    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              title: t.messages.length === 0 ? text.slice(0, 44) : t.title,
              updatedAt: new Date().toISOString(),
              messages: [...t.messages, userMsg],
            }
          : t
      )
    );

    setLoading(true);

    try {
      const latestDevice = await probeDeviceStatus();
      setDeviceSnapshot(latestDevice);

      const historyPayload = effectiveThread.messages
        .filter((m) => !m.error)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/jarvis/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          languagePref: prefs.languagePref,
          enabledAgentIds: requestedAgentIds ?? enabledAgentIds,
          ...(assignedAgentId ? { assignedAgentId } : {}),
          history: historyPayload,
          memories: prefs.memoryEnabled
            ? memories.slice(0, 15).map((m) => ({
                title: m.title,
                content: m.content,
                category: m.category,
              }))
            : [],
          tasks: tasks.slice(0, 20).map((t) => ({
            title: t.title,
            category: t.category,
            done: t.done,
            dueLabel: t.dueLabel,
          })),
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            size: a.size,
            textContent: a.textContent,
          })),
          deviceSnapshot: latestDevice,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status}).`);
      }

      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.content,
        timestamp: new Date().toISOString(),
        languageDetected: data.languageDetected,
        intent: data.intent,
        riskClass: data.riskClass,
        departmentIds: data.departmentIds,
        agentsUsed: data.agentsUsed,
        steps: data.steps,
        sources: data.sources,
        proposedActions: data.proposedActions,
        appliedActionIds: [],
        dismissedActionIds: [],
        verificationSummary: data.verificationSummary,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                updatedAt: new Date().toISOString(),
                messages: [...t.messages, assistantMsg],
              }
            : t
        )
      );

      const nowIso = new Date().toISOString();
      const agentMap = new Map(AGENTS.map((a) => [a.id, a.name]));
      const used: string[] = Array.isArray(data.agentsUsed) ? data.agentsUsed : ['agent-orchestrator'];
      const newLogs: AgentRunLog[] = used.map((aid, idx) => ({
        id: `log-${Date.now()}-${idx}`,
        timestamp: nowIso,
        agentId: aid,
        agentName: agentMap.get(aid) ?? aid,
        intent: data.intent || 'Orchestration',
        status: data.riskClass === 'CLASS_D_SENSITIVE' ? 'needs_approval' : 'completed',
        durationMs: Number(data.durationMs || 0),
        summary: data.verificationSummary || text.slice(0, 60),
      }));
      setAgentLogs((prev) => [...newLogs, ...prev].slice(0, 120));

      if (prefs.autoSpeak && 'speechSynthesis' in window && data.content) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(String(data.content).replace(/[#*_`>|]/g, '').slice(0, 1200));
        u.rate = prefs.speechRate;
        u.lang = /[\u0900-\u097F]/.test(data.content) ? 'hi-IN' : 'en-IN';
        window.speechSynthesis.speak(u);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unable to reach JARVIS AI backend.';
      const errReply: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        content: '',
        error: errorMsg,
        timestamp: new Date().toISOString(),
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId ? { ...t, messages: [...t.messages, errReply] } : t
        )
      );
      setAgentLogs((prev) => [
        {
          id: `log-err-${Date.now()}`,
          timestamp: new Date().toISOString(),
          agentId: 'agent-orchestrator',
          agentName: 'Main JARVIS Orchestrator',
          intent: 'Chat request',
          status: 'failed',
          durationMs: 0,
          summary: errorMsg.slice(0, 90),
        },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAction = (messageId: string, action: LocalActionCommand) => {
    const content =
      typeof action.payload.content === 'string' ? action.payload.content : action.title;
    const dueLabel =
      typeof action.payload.dueLabel === 'string' ? action.payload.dueLabel : undefined;

    if (action.type === 'ADD_MEMORY') {
      const rawCat = String(action.payload.category ?? 'Fact');
      const allowedCats: MemoryItem['category'][] = [
        'Preference',
        'Fact',
        'Goal',
        'Project',
        'Study',
        'System',
      ];
      const category = allowedCats.includes(rawCat as MemoryItem['category'])
        ? (rawCat as MemoryItem['category'])
        : 'Fact';
      handleAddMemory({ title: action.title, content, category });
    } else if (
      action.type === 'ADD_TASK' ||
      action.type === 'ADD_REMINDER' ||
      action.type === 'ADD_SHOPPING_ITEM'
    ) {
      const cat: TaskItem['category'] =
        action.type === 'ADD_SHOPPING_ITEM'
          ? 'Shopping'
          : action.type === 'ADD_REMINDER'
          ? 'Reminder'
          : 'Task';
      handleAddTask({ title: action.title, category: cat, dueLabel, done: false });
    } else if (action.type === 'CREATE_TIMETABLE' || action.type === 'ADD_NOTE') {
      handleAddNote(action.title, content);
    } else if (action.type === 'CHECK_DEVICE') {
      void refreshDevice();
    } else if (action.type === 'SET_THEME') {
      const themeTarget = String(action.payload.themeId ?? action.title);
      applyThemeById(themeTarget);
    } else if (action.type === 'NAVIGATE_TAB') {
      const tabTarget = String(action.payload.tab ?? '').toLowerCase();
      if (['chat', 'activity', 'registry', 'architecture', 'github', 'ai-store', 'settings'].includes(tabTarget)) {
        setActiveTab(tabTarget as NavTab);
      }
    } else if (action.type === 'REQUEST_APPROVAL') {
      handleAddNote(
        `Approved request logged: ${action.title}`,
        `User approved preview at ${new Date().toLocaleString()}. Note: External delivery (SMS/email/GitHub push) still requires your native integration or manual send.`
      );
    }

    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) =>
          m.id === messageId
            ? { ...m, appliedActionIds: [...(m.appliedActionIds ?? []), action.id] }
            : m
        ),
      }))
    );
  };

  const handleDismissAction = (messageId: string, actionId: string) => {
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) =>
          m.id === messageId
            ? { ...m, dismissedActionIds: [...(m.dismissedActionIds ?? []), actionId] }
            : m
        ),
      }))
    );
  };

  const handleSaveResearch = (msg: ChatMessage, userPrompt: string) => {
    if (!msg.sources || msg.sources.length === 0) return;
    setSavedResearch((prev) => {
      if (prev.some((r) => r.id === msg.id)) return prev;
      return [
        {
          id: msg.id,
          query: userPrompt || msg.intent || 'Saved research',
          summary: msg.content.slice(0, 600),
          sources: msg.sources ?? [],
          savedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  };

  const handleRunInChat = (prompt: string, agentId?: string) => {
    setActiveTab('chat');
    void handleSendMessage(prompt, [], agentId ? [agentId] : undefined, agentId);
  };

  const handleResetWorkspace = () => {
    clearAllWorkspaceData();
    const fresh = makeThread('Main Chat');
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
    setMemories([]);
    setTasks([]);
    setNotes([]);
    setAgentLogs([]);
    setSavedResearch([]);
    setEnabledAgentIds(ALL_AGENT_IDS);
    setPrefs(DEFAULT_PREFS);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--text-primary)]">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onNewChat={handleNewChat}
      />

      <main className="flex-1 min-w-0">
        {activeTab === 'chat' && effectiveThread && (
          <ChatWorkspace
            threads={threads}
            activeThreadId={effectiveThread.id}
            onSelectThread={setActiveThreadId}
            onDeleteThread={handleDeleteThread}
            messages={effectiveThread.messages}
            loading={loading}
            onSendMessage={handleSendMessage}
            onApplyAction={handleApplyAction}
            onDismissAction={handleDismissAction}
            onSaveResearch={handleSaveResearch}
            memories={memories}
            tasks={tasks}
            notes={notes}
            savedResearch={savedResearch}
            prefs={prefs}
            activeThemeName={activeTheme.name}
            onUpdatePrefs={handleUpdatePrefs}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'activity' && (
          <ActivityView
            enabledAgentIds={enabledAgentIds}
            onToggleAgent={handleToggleAgent}
            agentLogs={agentLogs}
            tasks={tasks}
            onQuickCommand={handleRunInChat}
            onApplyThemeInstant={applyThemeById}
          />
        )}

        {activeTab === 'registry' && (
          <RegistryView onSendToChat={handleRunInChat} />
        )}

        {activeTab === 'architecture' && <ArchitectureView />}

        {activeTab === 'github' && (
          <GitHubView onSendToChat={handleRunInChat} initialProject={githubProject} />
        )}

        {activeTab === 'projects' && (
          <ProjectsView
            onSendTaskToChat={(prompt, agentId) => handleRunInChat(prompt, agentId)}
            onOpenProject={(project) => {
              setGithubProject(project);
              setActiveTab('github');
            }}
          />
        )}

        {activeTab === 'ai-store' && (
          <AiStoreView onNavigateToGitHub={() => setActiveTab('github')} />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            initialSection="B"
            prefs={prefs}
            activeTheme={activeTheme}
            onUpdatePrefs={handleUpdatePrefs}
            memories={memories}
            onAddMemory={handleAddMemory}
            onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
            tasks={tasks}
            onAddTask={handleAddTask}
            onToggleTask={(id) =>
              setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
            }
            onDeleteTask={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
            notes={notes}
            onAddNote={handleAddNote}
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            savedResearch={savedResearch}
            onDeleteResearch={(id) =>
              setSavedResearch((prev) => prev.filter((r) => r.id !== id))
            }
            enabledAgentIds={enabledAgentIds}
            onToggleAgent={handleToggleAgent}
            agentLogs={agentLogs}
            deviceSnapshot={deviceSnapshot}
            onRefreshDevice={refreshDevice}
            healthState={healthState}
            onCheckHealth={checkHealth}
            onExportBackup={() =>
              exportAllWorkspaceData({
                threads,
                memories,
                tasks,
                notes,
                logs: agentLogs,
                savedResearch,
                prefs,
              })
            }
            onResetWorkspace={handleResetWorkspace}
            onNavigateTab={setActiveTab}
          />
        )}
      </main>
    </div>
  );
}
