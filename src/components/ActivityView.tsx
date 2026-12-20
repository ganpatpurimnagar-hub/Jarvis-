import { Download } from 'lucide-react';
import { AGENTS } from '../../shared/blueprint.ts';
import { THEMES } from '../../shared/themes.ts';
import { AgentRunLog, TaskItem } from '../../shared/types.ts';

interface ActivityViewProps {
  enabledAgentIds: string[];
  onToggleAgent: (id: string) => void;
  agentLogs: AgentRunLog[];
  tasks: TaskItem[];
  onQuickCommand: (prompt: string) => void;
  onApplyThemeInstant: (themeId: string) => void;
}

const QUICK_ACTIONS = [
  { label: 'Research free AI coding tools', prompt: 'JARVIS, Google par best free AI coding tools 2026 ki research karo.' },
  { label: 'Find Kotlin Compose tutorials', prompt: 'YouTube par Kotlin Jetpack Compose MVVM tutorials khojo.' },
  { label: 'Check battery & storage', prompt: 'Mere device ki real battery, storage aur network status check karo.' },
  { label: 'Create tomorrow study plan', prompt: 'Mera kal ka 6-hour study timetable banao.' },
  { label: 'Audit GitHub APK workflow', prompt: 'JARVIS AI Android GitHub repo ke liye APK build aur test checklist do.' },
  { label: 'Switch to Desert Gold theme', prompt: 'JARVIS, theme change karke Desert Gold kar do.' },
];

export function ActivityView({
  enabledAgentIds,
  onToggleAgent,
  agentLogs,
  tasks,
  onQuickCommand,
  onApplyThemeInstant,
}: ActivityViewProps) {
  const enabledSet = new Set(enabledAgentIds);
  const openTasks = tasks.filter((t) => !t.done);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Activity & Quick Actions
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            One-tap actions routed to the central chat, instant theme switchers, live task queue, and all 25 agents.
          </p>
        </div>

        <a
          href="/api/registry/export/agents"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] self-start sm:self-auto"
        >
          <Download size={13} />
          <span>agent_registry.json</span>
        </a>
      </div>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_ACTIONS.map((qa) => (
            <button
              key={qa.label}
              type="button"
              onClick={() => onQuickCommand(qa.prompt)}
              className="jarvis-theme-card text-left border border-[var(--border-hairline)] bg-[var(--surface)] p-4 hover:border-[var(--accent-blue)] transition-colors"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{qa.label}</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-1">{qa.prompt}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Instant Theme Row */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Quick Theme Switch (All 20 Themes in Settings)
        </h2>
        <div className="flex flex-wrap gap-2">
          {THEMES.slice(0, 8).map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => onApplyThemeInstant(theme.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
            >
              <span
                style={{ backgroundColor: theme.palette.accentPrimary }}
                className="h-3 w-3 rounded-sm border border-black/10"
              />
              <span>{theme.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Task Activity Log & Open Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 space-y-3">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Agent Execution History ({agentLogs.length})
          </h2>
          <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
            {agentLogs.length === 0 ? (
              <div className="p-6 text-xs text-[var(--text-muted)]">
                No executions recorded yet. Trigger a chat command or quick action to see real delegation traces.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Time</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Agent</th>
                      <th className="py-2.5 px-3 font-semibold">Action / Intent</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {agentLogs.slice(0, 30).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                          {log.agentName}
                        </td>
                        <td className="py-2 px-3 text-[var(--text-secondary)]">
                          {log.intent} — {log.summary}
                        </td>
                        <td
                          className={`py-2 px-3 font-mono whitespace-nowrap ${
                            log.status === 'failed'
                              ? 'text-red-500'
                              : log.status === 'needs_approval'
                              ? 'text-amber-500'
                              : 'text-[var(--accent-green)]'
                          }`}
                        >
                          {log.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-4 space-y-3">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Open Tasks & Reminders ({openTasks.length})
          </h2>
          <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] divide-y divide-[var(--border-hairline)] text-xs">
            {openTasks.length === 0 ? (
              <div className="p-5 text-[var(--text-muted)]">No pending tasks or reminders.</div>
            ) : (
              openTasks.slice(0, 10).map((t) => (
                <div key={t.id} className="px-4 py-2.5">
                  <div className="font-medium text-[var(--text-primary)]">{t.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {t.category}{t.dueLabel ? ` · ${t.dueLabel}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 25 Agents Roster */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Specialized Agents ({enabledAgentIds.length}/{AGENTS.length} Active)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {AGENTS.map((agent) => {
            const isCore = agent.id === 'agent-orchestrator';
            const enabled = isCore || enabledSet.has(agent.id);
            return (
              <div
                key={agent.id}
                className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--text-primary)] truncate">
                    {agent.number}. {agent.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{agent.role}</div>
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
      </section>
    </div>
  );
}
