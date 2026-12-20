import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  History,
  Mic,
  MicOff,
  Paperclip,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  ChatMessage,
  LocalActionCommand,
  MemoryItem,
  NoteItem,
  SavedResearchItem,
  TaskItem,
} from '../../shared/types.ts';
import { getDepartmentById } from '../../shared/departments.ts';
import {
  ConversationThread,
  WorkspacePreferences,
} from '../utils/storage.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface ChatWorkspaceProps {
  threads: ConversationThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
  messages: ChatMessage[];
  loading: boolean;
  onSendMessage: (text: string, attachments: AttachmentItem[]) => Promise<void>;
  onApplyAction: (messageId: string, action: LocalActionCommand) => void;
  onDismissAction: (messageId: string, actionId: string) => void;
  onSaveResearch: (msg: ChatMessage, userPrompt: string) => void;
  memories: MemoryItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  savedResearch: SavedResearchItem[];
  prefs: WorkspacePreferences;
  activeThemeName: string;
  onUpdatePrefs: (patch: Partial<WorkspacePreferences>) => void;
  onNavigateTab: (tab: 'settings' | 'activity' | 'registry' | 'architecture') => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Grounded Google research',
    text: 'JARVIS, Google par best free AI coding tools 2026 ki research karo aur free-tier limits compare karo.',
  },
  {
    label: 'YouTube tutorial discovery',
    text: 'YouTube par Kotlin Jetpack Compose MVVM aur Room database ke best tutorials khojo.',
  },
  {
    label: 'Study timetable builder',
    text: 'Mera kal ka 6-hour Android development aur exam revision study timetable banao.',
  },
  {
    label: 'Phone diagnostics check',
    text: 'Mere device ki real battery, storage aur network status check karo.',
  },
  {
    label: 'GitHub & APK verification plan',
    text: 'Naye JARVIS AI Android GitHub repository ke liye Gradle test, lint aur APK build checklist banao.',
  },
  {
    label: 'Save memory & shopping list',
    text: 'Remember that I prefer concise Hinglish answers, and add notebook and USB-C cable to my shopping list.',
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ChatWorkspace({
  threads,
  activeThreadId,
  onSelectThread,
  onDeleteThread,
  messages,
  loading,
  onSendMessage,
  onApplyAction,
  onDismissAction,
  onSaveResearch,
  memories,
  tasks,
  notes,
  savedResearch,
  prefs,
  activeThemeName,
  onUpdatePrefs,
  onNavigateTab,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  };

  const speakMessage = (msgId: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      setVoiceNote('Text-to-speech is not supported in this browser.');
      return;
    }
    if (speakingMsgId === msgId) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const cleaned = text.replace(/[#*_`>|]/g, '').slice(0, 2200);
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = prefs.speechRate;
    utterance.lang = /[\u0900-\u097F]/.test(cleaned) || prefs.languagePref === 'Hindi' ? 'hi-IN' : 'en-IN';
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const toggleMic = () => {
    setVoiceNote(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceNote('Voice input is unavailable in this browser. Use text input or Android native speech.');
      return;
    }

    const rec = new SpeechCtor();
    rec.lang = prefs.languagePref === 'Hindi' ? 'hi-IN' : 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setVoiceNote('Microphone capture failed or permission was denied.');
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setVoiceNote('Unable to start microphone right now.');
      setListening(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: AttachmentItem[] = [];
    for (const file of files.slice(0, 4)) {
      const isReadableText =
        file.type.startsWith('text/') ||
        /\.(txt|md|json|csv|xml|kt|kts|java|ts|tsx|js|jsx|py|yml|yaml|gradle|log|sql)$/i.test(file.name);

      let textContent: string | undefined;
      if (isReadableText && file.size <= 250_000) {
        try {
          textContent = await file.text();
        } catch {
          textContent = undefined;
        }
      }

      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        textContent,
      });
    }

    setAttachments((prev) => [...prev, ...added].slice(0, 4));
    e.target.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    const filesToSend = attachments;
    setInput('');
    setAttachments([]);
    setVoiceNote(null);
    await onSendMessage(trimmed, filesToSend);
  };

  const openTasksCount = tasks.filter((t) => !t.done).length;
  const textSizeClass = prefs.fontSize === 'large' ? 'text-[16px]' : 'text-[14.5px]';

  return (
    <div className="flex h-[calc(100vh-56px)] min-h-[540px] w-full overflow-hidden">
      {/* Slim sidebar: Conversation history & workspace summary */}
      <aside
        className={`${
          historyOpen ? 'fixed inset-y-14 left-0 z-20 flex' : 'hidden lg:flex'
        } w-[264px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--surface)]`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">Conversations</span>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {threads.length === 0 ? (
            <p className="px-2 py-4 text-xs text-[var(--text-muted)]">
              Your conversations stay saved locally in this browser.
            </p>
          ) : (
            threads.map((thread) => {
              const active = thread.id === activeThreadId;
              return (
                <div
                  key={thread.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                    active
                      ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      setHistoryOpen(false);
                    }}
                    className="flex-1 text-left truncate text-xs font-medium min-h-[28px]"
                  >
                    {thread.title}
                  </button>
                  {threads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteThread(thread.id)}
                      aria-label={`Delete ${thread.title}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-[var(--text-muted)] hover:text-red-500 transition-opacity"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Workspace quick summary — unboxed, tabular numerals */}
        <div className="border-t border-[var(--border-hairline)] p-4 space-y-3 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="w-full text-left flex items-center justify-between text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span>Theme</span>
            <span className="font-medium text-[var(--text-primary)] truncate ml-2">{activeThemeName}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="w-full text-left flex items-center justify-between text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span>Memories saved</span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">{memories.length}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('activity')}
            className="w-full text-left flex items-center justify-between text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span>Open tasks & reminders</span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">{openTasksCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="w-full text-left flex items-center justify-between text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span>Notes & saved research</span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {notes.length + savedResearch.length}
            </span>
          </button>
          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Language</span>
            <select
              aria-label="Language preference"
              value={prefs.languagePref}
              onChange={(e) =>
                onUpdatePrefs({
                  languagePref: e.target.value as WorkspacePreferences['languagePref'],
                })
              }
              className="rounded border border-[var(--border-hairline)] bg-[var(--canvas)] px-2 py-1 text-xs text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)]"
            >
              <option value="Auto">Auto</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi</option>
              <option value="English">English</option>
            </select>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Created by Jishant Goswami · Made in Rajasthan, India
          </p>
        </div>
      </aside>

      {/* Main conversation column */}
      <div className="flex flex-1 flex-col min-w-0 bg-[var(--canvas)]">
        {/* Compact workspace bar for mobile history toggle + quiet scope readout */}
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--canvas)] px-4 sm:px-6 py-2 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <History size={14} />
              <span>History</span>
            </button>
            <span className="truncate">
              One Chat Control · 100 departments · 50,000 slots · 25 agents
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('registry')}
            className="hidden sm:inline whitespace-nowrap shrink-0 text-[var(--accent-blue)] hover:underline underline-offset-2 font-medium"
          >
            Browse Registry
          </button>
        </div>

        {/* Scrollable conversation stream */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="mx-auto w-full max-w-3xl space-y-6">
            {messages.length === 0 ? (
              <div className="py-10 sm:py-16 space-y-8">
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <BrandLogo size={52} />
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                      JARVIS AI
                    </h1>
                  </div>
                  <p className="max-w-2xl text-[15px] leading-relaxed text-[var(--text-secondary)]">
                    {prefs.greetingText}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Jishant Goswami · Made in Rajasthan, India · 20 themes · 100 departments · No AI photo or video generation
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_PROMPTS.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setInput('');
                        void onSendMessage(starter.text, []);
                      }}
                      className="text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 transition-colors duration-150 hover:border-[var(--accent-blue)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                        {starter.label}
                      </div>
                      <div className="text-xs leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                        {starter.text}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prevUserPrompt =
                  msg.role === 'assistant' && idx > 0 && messages[idx - 1].role === 'user'
                    ? messages[idx - 1].content
                    : '';

                if (msg.role === 'user') {
                  const bubbleClass =
                    prefs.bubbleStyleOverride === 'terminal'
                      ? 'rounded-sm font-mono border-[var(--accent-blue)]/50'
                      : prefs.bubbleStyleOverride === 'sharp'
                      ? 'rounded-sm'
                      : prefs.bubbleStyleOverride === 'minimal'
                      ? 'rounded-lg border-transparent bg-[var(--surface-subtle)]'
                      : 'rounded-2xl rounded-br-sm';
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className={`max-w-[85%] border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 text-[var(--text-primary)] ${bubbleClass}`}>
                        <p className={`${textSizeClass} leading-relaxed whitespace-pre-wrap`}>
                          {msg.content}
                        </p>
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                            Attached: {msg.attachments.map((a) => a.name).join(', ')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                const traceOpen = Boolean(expandedTraces[msg.id]);
                const deptNames = (msg.departmentIds ?? [])
                  .map((d) => getDepartmentById(d)?.name)
                  .filter(Boolean);

                return (
                  <article key={msg.id} className="space-y-3 border-b border-[var(--border-hairline)] pb-6 last:border-b-0">
                    {/* Quiet unboxed metadata line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">JARVIS AI</span>
                        {msg.intent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msg.intent}</span>
                          </>
                        )}
                        {msg.languageDetected && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msg.languageDetected}</span>
                          </>
                        )}
                        {msg.riskClass && msg.riskClass !== 'CLASS_A_READ_ONLY' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--accent-green)] font-medium">
                              {msg.riskClass.replace(/_/g, ' ')}
                            </span>
                          </>
                        )}
                      </div>

                      {!msg.error && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => speakMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                            title={speakingMsgId === msg.id ? 'Stop reading' : 'Read aloud'}
                          >
                            {speakingMsgId === msg.id ? <Square size={12} /> : <Volume2 size={13} />}
                            <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                          </button>
                          {msg.sources && msg.sources.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveResearch(msg, prevUserPrompt);
                                setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
                              }}
                              className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                            >
                              {savedIds[msg.id] ? <Check size={13} /> : <Bookmark size={13} />}
                              <span>{savedIds[msg.id] ? 'Saved' : 'Save'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Error or safe Markdown content */}
                    {msg.error ? (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
                        {msg.error}
                      </div>
                    ) : (
                      <div className={`jarvis-prose ${textSizeClass}`}>
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            a: ({ href, children }) => {
                              const safe =
                                typeof href === 'string' &&
                                (href.startsWith('https://') || href.startsWith('http://'));
                              if (!safe) return <span>{children}</span>;
                              return (
                                <a href={href} target="_blank" rel="noopener noreferrer">
                                  {children}
                                </a>
                              );
                            },
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    )}

                    {/* Action preview / approval cards */}
                    {msg.proposedActions && msg.proposedActions.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {msg.proposedActions.map((action) => {
                          const applied = msg.appliedActionIds?.includes(action.id);
                          const dismissed = msg.dismissedActionIds?.includes(action.id);
                          return (
                            <div
                              key={action.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                                  {action.requiresApproval && (
                                    <ShieldAlert size={14} className="text-amber-500 shrink-0" />
                                  )}
                                  <span className="truncate">{action.title}</span>
                                </div>
                                <div className="text-xs text-[var(--text-muted)]">
                                  {action.type.replace(/_/g, ' ')} · {action.riskClass.replace(/_/g, ' ')}
                                  {typeof action.payload.content === 'string' && action.payload.content
                                    ? ` · ${action.payload.content.slice(0, 90)}`
                                    : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {applied ? (
                                  <span className="text-xs font-medium text-[var(--accent-green)]">
                                    Applied locally
                                  </span>
                                ) : dismissed ? (
                                  <span className="text-xs text-[var(--text-muted)]">Dismissed</span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onDismissAction(msg.id, action.id)}
                                      className="rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onApplyAction(msg.id, action)}
                                      className="rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-blue-hover)] whitespace-nowrap"
                                    >
                                      {action.requiresApproval ? 'Approve' : 'Apply'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Grounded citations */}
                    {prefs.showCitations && msg.sources && msg.sources.length > 0 && (
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 space-y-2">
                        <div className="text-xs font-semibold text-[var(--text-secondary)]">
                          Grounded sources ({msg.sources.length}) · search metadata only
                        </div>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.sources.map((src) => (
                            <li key={src.url}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--text-primary)] hover:border-[var(--accent-blue)]/60 transition-colors"
                              >
                                <span className="truncate">
                                  <span className="text-[var(--text-muted)] mr-1.5 uppercase text-[10px]">
                                    {src.kind}
                                  </span>
                                  {src.title}
                                </span>
                                <ExternalLink size={12} className="shrink-0 text-[var(--text-muted)]" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Collapsible orchestration trace */}
                    {msg.steps && msg.steps.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTraces((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {traceOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          <span>
                            Task trace · {msg.steps.length} steps · {(msg.agentsUsed ?? []).length} agents
                            {msg.verificationSummary ? ` · ${msg.verificationSummary}` : ''}
                          </span>
                        </button>
                        {traceOpen && (
                          <div className="mt-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 space-y-2 text-xs">
                            {deptNames.length > 0 && (
                              <div className="text-[var(--text-muted)] pb-2 border-b border-[var(--border-hairline)]">
                                Departments: {deptNames.join(' · ')}
                              </div>
                            )}
                            {msg.steps.map((step) => (
                              <div key={step.id} className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="font-medium text-[var(--text-primary)]">
                                    {step.label}
                                  </span>
                                  <span className="text-[var(--text-muted)]"> — {step.agentName}</span>
                                  <p className="text-[var(--text-secondary)] mt-0.5">{step.detail}</p>
                                </div>
                                <span
                                  className={`shrink-0 font-mono text-[11px] ${
                                    step.status === 'needs_approval'
                                      ? 'text-amber-500'
                                      : step.status === 'failed'
                                      ? 'text-red-500'
                                      : 'text-[var(--accent-green)]'
                                  }`}
                                >
                                  {step.status.replace('_', ' ')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {loading && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                Orchestrating agents and checking grounded sources...
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Bottom message composer */}
        <div className="border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 sm:px-6 py-3">
          <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl space-y-2">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 text-xs">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-2.5 py-1 text-[var(--text-secondary)]"
                  >
                    <span className="truncate max-w-[180px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                      aria-label={`Remove ${att.name}`}
                      className="text-[var(--text-muted)] hover:text-red-500"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {voiceNote && (
              <p className="text-xs text-amber-600 dark:text-amber-400">{voiceNote}</p>
            )}

            <div className="flex items-end gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--canvas)] px-2.5 py-2 focus-within:border-[var(--accent-blue)] transition-colors">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
                accept=".txt,.md,.json,.csv,.xml,.kt,.kts,.java,.ts,.tsx,.js,.jsx,.py,.yml,.yaml,.gradle,.log,.sql,.pdf"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach file"
                title="Attach text, code, CSV, JSON, or document metadata"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Paperclip size={18} />
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder="Ask JARVIS AI in Hindi, Hinglish, or English..."
                className="max-h-36 flex-1 resize-none bg-transparent py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />

              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop microphone' : 'Start manual voice input'}
                title={listening ? 'Listening — click to stop' : 'Manual push-to-talk (foreground only)'}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  listening
                    ? 'bg-red-500 text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-blue)] text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-blue-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
