import { Router, type Request, type Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { cookieValue, getAppOrigin, SESSION_COOKIE } from './oauthHelpers.ts';
import { SessionStore } from './sessionStore.ts';
import { AiStoreStore } from './aiStoreStore.ts';

const INSTALLABLE_PROVIDERS = new Set(['google-gemini', 'openai-api']);
const OPENAI_MODELS = new Set(['gpt-4.1-mini', 'gpt-4o-mini']);
const MAX_PROMPT_CHARS = 12_000;
const MAX_HISTORY_MESSAGES = 12;

interface ProviderConfig {
  geminiApiKey?: string;
  openAiApiKey?: string;
  appUrl?: string;
}

interface ProviderMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ProviderResult {
  content: string;
  model: string;
  durationMs: number;
}

export interface AiIntegrationsOptions {
  config: ProviderConfig;
  sessions: SessionStore;
  gemini: GoogleGenAI | null;
  fetcher?: typeof fetch;
  generateGemini?: (
    model: string,
    history: ProviderMessage[],
    prompt: string
  ) => Promise<string>;
  now?: () => number;
  store: AiStoreStore;
}

interface CatalogProvider {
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

export function createAiIntegrationsRouter(options: AiIntegrationsOptions): Router {
  const { config, sessions, store } = options;
  const fetcher = options.fetcher ?? fetch;
  const now = options.now ?? Date.now;
  const rateWindows = new Map<string, { startedAt: number; count: number }>();
  const router = Router();

  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const requestOrigin = req.get('origin');
      const appOrigin = getAppOrigin(config.appUrl);
      if (requestOrigin && appOrigin && requestOrigin !== appOrigin) {
        res.status(403).json({ error: 'Cross-origin integration requests are not allowed.' });
        return;
      }
      if (req.get('sec-fetch-site') === 'cross-site') {
        res.status(403).json({ error: 'Cross-origin integration requests are not allowed.' });
        return;
      }
    }
    next();
  });

  const getGithubSession = (req: Request) =>
    sessions.get(cookieValue(req.headers.cookie, SESSION_COOKIE) ?? undefined);

  const catalog = (req: Request): CatalogProvider[] => {
    const githubConnected = Boolean(getGithubSession(req));
    const geminiConfigured = Boolean(config.geminiApiKey?.trim() && options.gemini);
    const openAiConfigured = Boolean(config.openAiApiKey?.trim());
    const geminiState = store.getProvider('google-gemini');
    const openAiState = store.getProvider('openai-api');
    return [
      {
        id: 'google-gemini',
        agentId: 'agent-provider-gemini',
        name: 'Google Gemini',
        category: 'ai',
        description: 'Google Gemini API adapter using JARVIS server-side credentials.',
        capabilities: ['multi-turn chat', 'model selection'],
        authMethod: 'Server environment secret: GEMINI_API_KEY',
        installed: geminiState.installed,
        configured: geminiConfigured,
        connected: geminiState.connected,
        model: 'gemini-helium',
        models: ['gemini-helium'],
        permissions: ['send selected prompt and conversation history'],
        allowedToReceivePrompts: geminiState.allowedToReceivePrompts,
        lastSuccessfulConnection: geminiState.lastSuccessfulConnection,
        health: !geminiConfigured
          ? 'not_configured'
          : geminiState.connected
            ? 'available'
            : 'unknown',
        ...(!geminiConfigured ? { unavailableReason: 'GEMINI_API_KEY is not configured on the server.' } : {}),
      },
      {
        id: 'openai-api',
        agentId: 'agent-provider-openai',
        name: 'OpenAI API',
        category: 'ai',
        description: 'OpenAI API adapter. This is an API-key integration, not a ChatGPT account connector.',
        capabilities: ['multi-turn chat', 'model selection'],
        authMethod: 'Server environment secret: OPENAI_API_KEY',
        installed: openAiState.installed,
        configured: openAiConfigured,
        connected: openAiState.connected,
        model: 'gpt-4.1-mini',
        models: [...OPENAI_MODELS],
        permissions: ['send selected prompt and conversation history'],
        allowedToReceivePrompts: openAiState.allowedToReceivePrompts,
        lastSuccessfulConnection: openAiState.lastSuccessfulConnection,
        health: !openAiConfigured
          ? 'not_configured'
          : openAiState.connected
            ? 'available'
            : 'unknown',
        ...(!openAiConfigured ? { unavailableReason: 'OPENAI_API_KEY is not configured on the server.' } : {}),
      },
      {
        id: 'github-app',
        agentId: 'agent-github',
        name: 'GitHub Repository Connector',
        category: 'repository',
        description: 'Repository browsing, source search, branch commits and pull requests through the installed GitHub App.',
        capabilities: ['repository access', 'read source', 'approved writes', 'pull requests'],
        authMethod: 'GitHub App OAuth',
        installed: true,
        configured: true,
        connected: githubConnected,
        model: null,
        models: [],
        permissions: githubConnected
          ? ['selected installed repositories; write operations require explicit approval']
          : ['no repository access until GitHub App authorization'],
        allowedToReceivePrompts: false,
        lastSuccessfulConnection: null,
        health: 'available',
      },
      {
        id: 'chatgpt-account',
        agentId: 'agent-provider-chatgpt',
        name: 'ChatGPT account',
        category: 'ai',
        description: 'A ChatGPT consumer account is not a supported public API authentication interface for this connector.',
        capabilities: [],
        authMethod: 'Unavailable',
        installed: false,
        configured: false,
        connected: false,
        model: null,
        models: [],
        permissions: [],
        allowedToReceivePrompts: false,
        lastSuccessfulConnection: null,
        health: 'unavailable',
        unavailableReason: 'Use the separate OpenAI API integration with an OpenAI API key; ChatGPT account login is not supported.',
      },
      {
        id: 'github-copilot',
        agentId: 'agent-provider-copilot',
        name: 'GitHub Copilot',
        category: 'ai',
        description: 'No publicly supported general-purpose external Copilot agent runtime is configured for JARVIS.',
        capabilities: [],
        authMethod: 'Unavailable',
        installed: false,
        configured: false,
        connected: false,
        model: null,
        models: [],
        permissions: [],
        allowedToReceivePrompts: false,
        lastSuccessfulConnection: null,
        health: 'unavailable',
        unavailableReason: 'GitHub Copilot is not exposed here as a supported third-party agent API.',
      },
    ];
  };

  router.get('/catalog', (req, res) => {
    res.json({
      providers: catalog(req),
      baseAgentCount: 25,
      providerAgents: catalog(req)
        .filter((provider) => provider.category === 'ai' && provider.installed && provider.connected)
        .map(({ agentId, name, permissions }) => ({ id: agentId, name, permissions })),
    });
  });

  router.post('/:providerId/install', (req, res) => {
    const providerId = req.params.providerId;
    if (!INSTALLABLE_PROVIDERS.has(providerId)) {
      res.status(404).json({ error: 'This provider has no installable JARVIS adapter.' });
      return;
    }
    try {
      store.updateProvider(providerId, { installed: true });
      res.json({ installed: true, providerId });
    } catch (error) {
      res.status(503).json({
        error: error instanceof Error ? error.message : 'AI Store persistent storage is unavailable.',
      });
    }
  });

  router.delete('/:providerId/install', (req, res) => {
    const providerId = req.params.providerId;
    if (!INSTALLABLE_PROVIDERS.has(providerId)) {
      res.status(404).json({ error: 'This provider has no removable JARVIS adapter.' });
      return;
    }
    try {
      store.updateProvider(providerId, {
        installed: false,
        connected: false,
        allowedToReceivePrompts: false,
        lastSuccessfulConnection: null,
      });
      res.json({ installed: false, providerId });
    } catch (error) {
      res.status(503).json({
        error: error instanceof Error ? error.message : 'AI Store persistent storage is unavailable.',
      });
    }
  });

  router.post('/:providerId/disconnect', (req, res) => {
    const providerId = req.params.providerId;
    if (!INSTALLABLE_PROVIDERS.has(providerId)) {
      res.status(404).json({ error: 'This provider has no disconnectable JARVIS adapter.' });
      return;
    }
    try {
      store.updateProvider(providerId, {
        connected: false,
        allowedToReceivePrompts: false,
      });
      res.json({ connected: false, providerId });
    } catch (error) {
      res.status(503).json({
        error: error instanceof Error ? error.message : 'AI Store persistent storage is unavailable.',
      });
    }
  });

  router.put('/:providerId/permissions', (req, res) => {
    const providerId = req.params.providerId;
    if (!INSTALLABLE_PROVIDERS.has(providerId)) {
      res.status(404).json({ error: 'This provider has no configurable conversation permissions.' });
      return;
    }
    if (typeof req.body?.allowSelectedConversation !== 'boolean') {
      res.status(400).json({ error: 'Set allowSelectedConversation to true or false.' });
      return;
    }
    const providerState = store.getProvider(providerId);
    if (
      req.body.allowSelectedConversation &&
      (!providerState.installed || !providerState.connected)
    ) {
      res.status(409).json({ error: 'Install and connect this provider before granting conversation access.' });
      return;
    }
    try {
      store.updateProvider(providerId, {
        allowedToReceivePrompts: req.body.allowSelectedConversation,
      });
      res.json({
        providerId,
        allowSelectedConversation: req.body.allowSelectedConversation,
      });
    } catch (error) {
      res.status(503).json({
        error: error instanceof Error ? error.message : 'AI Store persistent storage is unavailable.',
      });
    }
  });

  router.post('/:providerId/connect', async (req, res) => {
    if (!takeRateSlot(req, 'connect')) {
      res.status(429).json({ error: 'Too many provider connection checks. Wait a minute and retry.' });
      return;
    }
    const provider = catalog(req).find((item) => item.id === req.params.providerId);
    if (!provider || provider.category !== 'ai') {
      res.status(404).json({ error: 'AI provider not found.' });
      return;
    }
    if (!provider.installed) {
      res.status(409).json({ error: 'Install the provider adapter before connecting.' });
      return;
    }
    if (!provider.configured) {
      res.status(503).json({ error: provider.unavailableReason ?? 'Provider credentials are not configured on the server.' });
      return;
    }
    try {
      await generate(provider.id, provider.model ?? '', [], 'Reply with the single word CONNECTED.');
      const connectedAt = new Date(now()).toISOString();
      store.updateProvider(provider.id, {
        installed: true,
        connected: true,
        allowedToReceivePrompts: store.getProvider(provider.id).allowedToReceivePrompts,
        lastSuccessfulConnection: connectedAt,
      });
      res.json({
        connected: true,
        providerId: provider.id,
        lastSuccessfulConnection: connectedAt,
      });
    } catch (error) {
      res.status(providerStatus(error)).json({
        error: publicProviderError(provider.id, error),
      });
    }
  });

  router.post('/run', async (req, res) => {
    if (!takeRateSlot(req, 'run')) {
      res.status(429).json({ error: 'Provider request rate limit reached. Wait a minute and retry.' });
      return;
    }
    const providerIds: unknown = req.body?.providerIds;
    const prompt = req.body?.prompt;
    const modelSelection = req.body?.models;
    if (
      !Array.isArray(providerIds) ||
      providerIds.length < 1 ||
      providerIds.length > 4 ||
      providerIds.some((id) => typeof id !== 'string') ||
      new Set(providerIds).size !== providerIds.length
    ) {
      res.status(400).json({ error: 'Select between one and four unique connected AI agents.' });
      return;
    }
    if (typeof prompt !== 'string' || prompt.trim().length < 1 || prompt.length > MAX_PROMPT_CHARS) {
      res.status(400).json({ error: 'Enter a prompt of 1–12,000 characters.' });
      return;
    }
    const history = validateHistory(req.body?.history);
    if (!history) {
      res.status(400).json({ error: 'Conversation history must contain up to 12 user/assistant messages.' });
      return;
    }

    const results = await Promise.all(
      (providerIds as string[]).map(async (providerId) => {
        const provider = catalog(req).find((item) => item.id === providerId);
        const resultModel =
          modelSelection && typeof modelSelection === 'object'
            ? (modelSelection as Record<string, unknown>)[providerId]
            : undefined;
        if (
          !provider ||
          provider.category !== 'ai' ||
          !provider.installed ||
          !provider.configured ||
          !provider.connected ||
          !provider.allowedToReceivePrompts
        ) {
          return {
            providerId,
            agentId: provider?.agentId ?? `agent-provider-${providerId}`,
            name: provider?.name ?? providerId,
            error: !provider?.allowedToReceivePrompts
              ? 'Allow this provider to receive selected prompts and conversation history before sending tasks.'
              : 'Install and successfully connect this provider before sending tasks.',
          };
        }
        const model = typeof resultModel === 'string' ? resultModel : provider.model ?? '';
        if (!provider.models.includes(model)) {
          return {
            providerId,
            agentId: provider.agentId,
            name: provider.name,
            error: 'The requested model is not supported by this integration.',
          };
        }
        try {
          const result = await generate(providerId, model, history, prompt.trim());
          store.updateProvider(providerId, {
            connected: true,
            lastSuccessfulConnection: new Date(now()).toISOString(),
          });
          return {
            providerId,
            agentId: provider.agentId,
            name: provider.name,
            model: result.model,
            content: result.content,
            durationMs: result.durationMs,
          };
        } catch (error) {
          return {
            providerId,
            agentId: provider.agentId,
            name: provider.name,
            error: publicProviderError(providerId, error),
          };
        }
      })
    );
    res.json({ results });
  });

  async function generate(
    providerId: string,
    model: string,
    history: ProviderMessage[],
    prompt: string
  ): Promise<ProviderResult> {
    const started = now();
    if (providerId === 'google-gemini') {
      if (!options.gemini || !config.geminiApiKey?.trim()) {
        throw new ProviderError(503, 'Gemini server credentials are not configured.');
      }
      const content = options.generateGemini
        ? await options.generateGemini(model, history, prompt)
        : await generateWithGemini(options.gemini, model, history, prompt);
      if (!content.trim()) throw new ProviderError(502, 'Gemini returned an empty response.');
      return { content, model, durationMs: Math.max(0, now() - started) };
    }
    if (providerId === 'openai-api') {
      if (!config.openAiApiKey?.trim()) {
        throw new ProviderError(503, 'OpenAI API credentials are not configured.');
      }
      const messages = [
        { role: 'system', content: 'You are an AI agent connected to the JARVIS Multi-AI Command Center. Answer the user directly and accurately.' },
        ...history,
        { role: 'user' as const, content: prompt },
      ];
      const response = await fetcher('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.openAiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model, messages, stream: false }),
        signal: AbortSignal.timeout(30_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: unknown } }>;
        error?: { code?: string };
        model?: string;
      };
      if (!response.ok) {
        throw new ProviderError(response.status, data.error?.code ?? 'OpenAI API request failed.');
      }
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new ProviderError(502, 'OpenAI returned an empty response.');
      }
      return {
        content,
        model: data.model ?? model,
        durationMs: Math.max(0, now() - started),
      };
    }
    throw new ProviderError(404, 'Provider adapter is unavailable.');
  }

  function takeRateSlot(req: Request, action: string): boolean {
    const time = now();
    const client = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${action}:${client}`;
    const current = rateWindows.get(key);
    if (!current || current.startedAt + 60_000 <= time) {
      rateWindows.set(key, { startedAt: time, count: 1 });
      if (rateWindows.size > 2000) {
        for (const [entry, value] of rateWindows) {
          if (value.startedAt + 60_000 <= time) rateWindows.delete(entry);
        }
      }
      return true;
    }
    if (current.count >= 12) return false;
    current.count += 1;
    return true;
  }

  return router;
}

async function generateWithGemini(
  ai: GoogleGenAI,
  model: string,
  history: ProviderMessage[],
  prompt: string
): Promise<string> {
  const input = [
    ...history.map((message) => `${message.role === 'assistant' ? 'Assistant' : 'User'}: ${message.content}`),
    `User: ${prompt}`,
  ].join('\n\n');
  const response = await ai.interactions.create({
    model,
    input,
    system_instruction: 'You are an AI agent connected to the JARVIS Multi-AI Command Center. Answer the user directly and accurately.',
    store: false,
  });
  return response.output_text ?? '';
}

function validateHistory(value: unknown): ProviderMessage[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_HISTORY_MESSAGES) return null;
  const history: ProviderMessage[] = [];
  for (const message of value) {
    if (
      !message ||
      typeof message !== 'object' ||
      !['user', 'assistant'].includes(String((message as Record<string, unknown>).role)) ||
      typeof (message as Record<string, unknown>).content !== 'string' ||
      ((message as Record<string, unknown>).content as string).length > 4000
    ) {
      return null;
    }
    history.push({
      role: (message as { role: 'user' | 'assistant' }).role,
      content: (message as { content: string }).content,
    });
  }
  return history;
}

class ProviderError extends Error {
  constructor(
    readonly status: number,
    readonly code: string
  ) {
    super(code);
  }
}

function providerStatus(error: unknown): number {
  if (error instanceof ProviderError) {
    if (error.status === 401 || error.status === 403) return 502;
    if (error.status === 429) return 429;
    return error.status >= 400 && error.status < 600 ? error.status : 502;
  }
  return 502;
}

function publicProviderError(providerId: string, error: unknown): string {
  if (!(error instanceof ProviderError)) return 'Provider request failed. Check server logs and provider status.';
  if (error.status === 401 || error.status === 403) {
    return `${providerId === 'openai-api' ? 'OpenAI' : 'Gemini'} rejected server credentials or model access. Check server configuration.`;
  }
  if (error.status === 429) return 'Provider quota or rate limit reached. Retry later or check billing.';
  if (error.status >= 500) return 'Provider service failed to complete the request.';
  if (error.status === 503) return error.code;
  return 'Provider request failed. Check the model, configuration, and provider status.';
}
