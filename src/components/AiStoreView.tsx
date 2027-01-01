import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Check, CircleAlert, ExternalLink, Plug, Plus, RefreshCw, Send, Shield, Trash2 } from 'lucide-react';

interface Provider {
  id: string;
  agentId: string;
  name: string;
  category: 'ai' | 'repository';
  description: string;
  capabilities: string[];
  authMethod: string;
  installed: boolean;
  configured: boolean;
  connected: boolean;
  model: string | null;
  models: string[];
  permissions: string[];
  allowedToReceivePrompts: boolean;
  lastSuccessfulConnection: string | null;
  health: 'available' | 'not_configured' | 'unavailable' | 'unknown';
  unavailableReason?: string;
}

interface ProviderResult {
  providerId: string;
  agentId: string;
  name: string;
  model?: string;
  content?: string;
  error?: string;
  durationMs?: number;
}

interface ProviderHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AiStoreViewProps {
  onNavigateToGitHub: () => void;
}

const cardClass =
  'rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5';
const inputClass =
  'min-h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]';
const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--accent-blue)] px-3 py-2 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-blue-hover)] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-50';

async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(`/api/integrations${path}`, {
    method: options.method ?? 'GET',
    headers: options.body ? { 'Content-Type': 'application/json' } : {},
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || `Integration request failed (${response.status}).`);
  return data;
}

export function AiStoreView({ onNavigateToGitHub }: AiStoreViewProps) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [models, setModels] = useState<Record<string, string>>({});
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<ProviderHistoryMessage[]>([]);
  const [results, setResults] = useState<ProviderResult[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const aiProviders = useMemo(() => providers.filter((provider) => provider.category === 'ai'), [providers]);
  const connectedProviders = useMemo(
    () => aiProviders.filter((provider) => provider.installed && provider.connected),
    [aiProviders]
  );
  const runnableProviders = useMemo(
    () => connectedProviders.filter((provider) => provider.allowedToReceivePrompts),
    [connectedProviders]
  );

  const refresh = useCallback(async () => {
    setError('');
    try {
      const data = await api<{ providers: Provider[] }>('/catalog');
      setProviders(data.providers);
      setSelectedIds((current) =>
        current.filter((id) => data.providers.some((provider) => provider.id === id && provider.connected))
      );
      setModels((current) => {
        const next = { ...current };
        for (const provider of data.providers) {
          if (provider.model && !next[provider.id]) next[provider.id] = provider.model;
        }
        return next;
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load the AI Store.');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (label: string, operation: () => Promise<void>) => {
    setBusy(label);
    setError('');
    setNotice('');
    try {
      await operation();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Integration request failed.');
    } finally {
      setBusy('');
    }
  };

  const install = (provider: Provider) => {
    void run(provider.id, async () => {
      await api(`/${provider.id}/install`, { method: 'POST' });
      setNotice(`${provider.name} adapter installed in JARVIS.`);
      await refresh();
    });
  };

  const uninstall = (provider: Provider) => {
    if (!window.confirm(`Uninstall the ${provider.name} adapter from JARVIS?`)) return;
    void run(provider.id, async () => {
      await api(`/${provider.id}/install`, { method: 'DELETE' });
      setSelectedIds((current) => current.filter((id) => id !== provider.id));
      setNotice(`${provider.name} adapter uninstalled.`);
      await refresh();
    });
  };

  const connect = (provider: Provider) => {
    void run(provider.id, async () => {
      await api(`/${provider.id}/connect`, { method: 'POST', body: {} });
      setNotice(`${provider.name} credentials verified with a real provider request.`);
      await refresh();
    });
  };

  const setPromptPermission = (provider: Provider, allow: boolean) => {
    void run(`${provider.id}-permission`, async () => {
      await api(`/${provider.id}/permissions`, {
        method: 'PUT',
        body: { allowSelectedConversation: allow },
      });
      setNotice(
        allow
          ? `${provider.name} may receive prompts and conversation history when selected.`
          : `Conversation access revoked for ${provider.name}.`
      );
      await refresh();
    });
  };

  const toggleAgent = (provider: Provider, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked && current.length >= 4) return current;
      return checked ? [...current, provider.id] : current.filter((id) => id !== provider.id);
    });
  };

  const runAgents = () => {
    const request = prompt.trim();
    if (!request || selectedIds.length === 0) return;
    void run('agents', async () => {
      const data = await api<{ results: ProviderResult[] }>('/run', {
        method: 'POST',
        body: {
          providerIds: selectedIds,
          models,
          prompt: request,
          history: history.slice(-12),
        },
      });
      setResults(data.results);
      const successful = data.results.filter((result) => result.content);
      setHistory((previous): ProviderHistoryMessage[] => [
        ...previous,
        { role: 'user' as const, content: request },
        ...successful.map((result) => ({
          role: 'assistant' as const,
          content: `[${result.name}]: ${result.content}`,
        })),
      ].slice(-12));
      setPrompt('');
    });
  };

  const disconnect = (provider: Provider) => {
    if (!window.confirm(`Disconnect ${provider.name}? You can reconnect any time.`)) return;
    void run(provider.id, async () => {
      await api(`/${provider.id}/disconnect`, { method: 'POST' });
      setSelectedIds((current) => current.filter((id) => id !== provider.id));
      setNotice(`Disconnected ${provider.name}. Its server-managed credential remains in environment configuration.`);
      await refresh();
    });
  };

  const statusLabel = (provider: Provider) => {
    if (provider.health === 'unavailable') return 'Unavailable';
    if (provider.connected) return 'Connected';
    if (provider.configured) return 'Ready to connect';
    return 'Not configured';
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Plug size={22} />
            <h1 className="font-display text-xl font-bold">AI Store & Integrations</h1>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
            Install bundled adapters, verify real provider access, and run selected integrations as additional agents. Your original 25 JARVIS agents remain unchanged.
          </p>
        </div>
        <button type="button" className={secondaryButton} onClick={() => void refresh()} disabled={Boolean(busy)}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Discover integrations</h2>
          <span className="text-xs text-[var(--text-muted)]">Provider keys remain server-side.</span>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {providers.map((provider) => (
            <article key={provider.id} className={`${cardClass} flex flex-col gap-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-[var(--surface-subtle)] p-2.5">
                    {provider.category === 'repository' ? <ExternalLink size={20} /> : <Activity size={20} />}
                  </div>
                  <div>
                    <h3 className="font-semibold">{provider.name}</h3>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{provider.description}</p>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  provider.connected
                    ? 'bg-emerald-500/10 text-emerald-600'
                    : provider.health === 'unavailable'
                      ? 'bg-red-500/10 text-red-600'
                      : 'bg-amber-500/10 text-amber-700'
                }`}>
                  {statusLabel(provider)}
                </span>
              </div>

              {provider.unavailableReason && (
                <p className="flex items-start gap-2 rounded-lg bg-red-500/5 p-3 text-xs text-[var(--text-secondary)]">
                  <CircleAlert size={15} className="mt-0.5 shrink-0 text-red-500" />
                  {provider.unavailableReason}
                </p>
              )}

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">Authentication</span>
                  <p className="mt-1 text-[var(--text-secondary)]">{provider.authMethod}</p>
                </div>
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">Permissions</span>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {provider.permissions.length ? provider.permissions.join('; ') : 'None granted'}
                  </p>
                </div>
                {provider.capabilities.length > 0 && (
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">Capabilities</span>
                    <p className="mt-1 text-[var(--text-secondary)]">{provider.capabilities.join(' · ')}</p>
                  </div>
                )}
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">Last successful connection</span>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {provider.lastSuccessfulConnection
                      ? new Date(provider.lastSuccessfulConnection).toLocaleString()
                      : 'Not verified'}
                  </p>
                </div>
              </div>

              <div className="mt-auto flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
                {provider.category === 'repository' ? (
                  <button type="button" className={primaryButton} onClick={onNavigateToGitHub}>
                    {provider.connected ? 'Manage GitHub repositories' : 'Connect GitHub'}
                  </button>
                ) : provider.health !== 'unavailable' ? (
                  <>
                    {!provider.installed ? (
                      <button type="button" className={primaryButton} onClick={() => install(provider)} disabled={Boolean(busy)}>
                        <Plus size={15} /> Install adapter
                      </button>
                    ) : (
                      <>
                        <span className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600">
                          <Check size={14} /> Adapter installed
                        </span>
                        {provider.configured && (
                          <button type="button" className={provider.connected ? secondaryButton : primaryButton} onClick={() => connect(provider)} disabled={Boolean(busy)}>
                            {provider.connected ? 'Reconnect / verify' : 'Connect'}
                          </button>
                        )}
                        {provider.connected && (
                          <button type="button" className={secondaryButton} onClick={() => disconnect(provider)} disabled={Boolean(busy)}>
                            Disconnect
                          </button>
                        )}
                        {provider.connected && (
                          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs">
                            <input
                              type="checkbox"
                              checked={provider.allowedToReceivePrompts}
                              onChange={(event) => setPromptPermission(provider, event.target.checked)}
                              disabled={Boolean(busy)}
                              className="accent-[var(--accent-blue)]"
                            />
                            Allow prompt/history
                          </label>
                        )}
                        <button type="button" className={secondaryButton} onClick={() => uninstall(provider)} disabled={Boolean(busy)} aria-label={`Uninstall ${provider.name}`}>
                          <Trash2 size={15} /> Uninstall
                        </button>
                      </>
                    )}
                    {!provider.configured && (
                      <span className="self-center text-xs text-amber-700 dark:text-amber-300">
                        Configure {provider.id === 'openai-api' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'} on the server.
                      </span>
                    )}
                  </>
                ) : (
                  <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-red-500/5 px-3 py-2 text-xs font-semibold text-red-600">
                    <CircleAlert size={14} /> No supported external connector
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Connected agent workspace</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Assign a prompt to one or multiple connected providers and compare their real responses. Each selected agent receives the text and conversation history below.
            </p>
          </div>
          <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">
            25 core agents preserved · {connectedProviders.length} connected · {runnableProviders.length} enabled
          </span>
        </div>

        {runnableProviders.length === 0 ? (
          <p className="mt-4 rounded-lg bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text-secondary)]">
            Install an available adapter, configure its server-side key, connect it, then explicitly allow prompt/history access to enable it as a task agent.
          </p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {runnableProviders.map((provider) => (
                <label key={provider.id} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(provider.id)}
                    onChange={(event) => toggleAgent(provider, event.target.checked)}
                    disabled={!selectedIds.includes(provider.id) && selectedIds.length >= 4}
                    className="accent-[var(--accent-blue)]"
                  />
                  {provider.name}
                  {provider.models.length > 1 && (
                    <select
                      className="ml-1 rounded border border-[var(--border-hairline)] bg-[var(--canvas)] px-2 py-1 text-xs"
                      value={models[provider.id] ?? provider.model ?? ''}
                      onChange={(event) => setModels((current) => ({ ...current, [provider.id]: event.target.value }))}
                      aria-label={`${provider.name} model`}
                    >
                      {provider.models.map((model) => <option key={model} value={model}>{model}</option>)}
                    </select>
                  )}
                  {provider.models.length === 1 && (
                    <span className="ml-1 text-xs text-[var(--text-muted)]">{provider.models[0]}</span>
                  )}
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <textarea
                id="ai-agent-prompt"
                className={`${inputClass} min-h-24 flex-1`}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) runAgents();
                }}
                placeholder="Assign a task to one or more connected AI agents…"
              />
              <button type="button" className={primaryButton} onClick={runAgents} disabled={!prompt.trim() || selectedIds.length === 0 || Boolean(busy)}>
                <Send size={15} /> Run {selectedIds.length > 1 ? `${selectedIds.length} agents` : 'agent'}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Ctrl/⌘ + Enter to run · Up to four providers per comparison · Requests use provider APIs and may incur provider charges.
            </p>
          </>
        )}

        {results.length > 0 && (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {results.map((result) => (
              <article key={result.providerId} className="rounded-lg border border-[var(--border-hairline)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{result.name}</h3>
                  <span className="text-xs text-[var(--text-muted)]">
                    {result.model ? `${result.model} · ` : ''}{result.durationMs != null ? `${result.durationMs} ms` : ''}
                  </span>
                </div>
                {result.error ? (
                  <p role="alert" className="mt-3 text-sm text-red-600">{result.error}</p>
                ) : (
                  <>
                    <pre className="jarvis-prose mt-3 whitespace-pre-wrap font-sans">{result.content}</pre>
                    <button
                      type="button"
                      className={`${secondaryButton} mt-3`}
                      onClick={() => {
                        setPrompt(`Review this answer for correctness, missing assumptions, and actionable improvements:\n\n${result.content}`);
                        document.getElementById('ai-agent-prompt')?.focus();
                      }}
                    >
                      <Shield size={14} /> Use as review task
                    </button>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 text-xs text-[var(--text-secondary)]">
        <p className="font-semibold text-[var(--text-primary)]">Provider support truthfulness</p>
        <p className="mt-1">
          The adapter packages are bundled server code; the install action registers an adapter and does not download proprietary models. ChatGPT account login and GitHub Copilot's external agent runtime are marked unavailable. OpenAI API is a separate API-key service. Gemini requests use the existing server-side Gemini integration. Tool calling is not exposed by these additional-agent adapters.
        </p>
      </section>
    </div>
  );
}
