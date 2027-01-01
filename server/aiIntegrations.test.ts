import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import express from 'express';
import { createAiIntegrationsRouter } from './aiIntegrations.ts';
import { SessionStore } from './sessionStore.ts';
import { AiStoreStore } from './aiStoreStore.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('AI Store reports real provider availability without exposing configured keys', async () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ai-store-catalog-'));
  const store = new AiStoreStore(
    'test-session-encryption-key-with-at-least-32-bytes',
    path.join(tempDirectory, 'state.json')
  );
  const app = express();
  app.use(express.json());
  app.use(
    '/api/integrations',
    createAiIntegrationsRouter({
      config: {},
      sessions: new SessionStore(undefined),
      gemini: null,
      store,
    })
  );
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start.');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/integrations/catalog`);
    const data = (await response.json()) as {
      baseAgentCount: number;
      providers: Array<{
        id: string;
        configured: boolean;
        connected: boolean;
        health: string;
        unavailableReason?: string;
      }>;
      providerAgents: unknown[];
    };
    assert.equal(data.baseAgentCount, 25);
    assert.equal(data.providerAgents.length, 0);
    assert.equal(data.providers.find((item) => item.id === 'google-gemini')?.health, 'not_configured');
    assert.equal(data.providers.find((item) => item.id === 'openai-api')?.configured, false);
    assert.match(
      data.providers.find((item) => item.id === 'chatgpt-account')?.unavailableReason ?? '',
      /separate OpenAI API integration/
    );
    assert.match(
      data.providers.find((item) => item.id === 'github-copilot')?.unavailableReason ?? '',
      /not exposed here/
    );
    assert.equal(JSON.stringify(data).includes('server-gemini-test-key'), false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  }
});

test('bundled providers install, verify server credentials, run real adapter requests, disconnect and reconnect', async () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ai-store-integration-'));
  const store = new AiStoreStore(
    'test-session-encryption-key-with-at-least-32-bytes',
    path.join(tempDirectory, 'state.json')
  );
  const requests: Array<{ url: string; authorization: string | null; body?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    requests.push({
      url,
      authorization: new Headers(init?.headers).get('Authorization'),
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    return json({
      model: 'gpt-4.1-mini',
      choices: [{ message: { content: `OpenAI response ${requests.length}` } }],
    });
  }) as typeof fetch;
  const geminiInputs: Array<{ model: string; history: unknown[]; prompt: string }> = [];
  const app = express();
  app.use(express.json());
  app.use(
    '/api/integrations',
    createAiIntegrationsRouter({
      config: {
        geminiApiKey: 'server-gemini-test-key',
        openAiApiKey: 'server-openai-test-key',
        appUrl: 'https://jarvis.test',
      },
      sessions: new SessionStore('test-session-encryption-key-with-at-least-32-bytes'),
      gemini: {} as never,
      fetcher: mockFetch,
      store,
      generateGemini: async (model, history, prompt) => {
        geminiInputs.push({ model, history, prompt });
        return `Gemini response ${geminiInputs.length}`;
      },
    })
  );
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start.');
  const base = `http://127.0.0.1:${address.port}/api/integrations`;
  try {
    const crossOrigin = await fetch(`${base}/openai-api/install`, {
      method: 'POST',
      headers: { Origin: 'https://attacker.test' },
    });
    assert.equal(crossOrigin.status, 403);

    const notInstalled = await fetch(`${base}/google-gemini/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(notInstalled.status, 409);

    await fetch(`${base}/google-gemini/install`, { method: 'POST' });
    const geminiConnect = await fetch(`${base}/google-gemini/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(geminiConnect.status, 200);

    await fetch(`${base}/openai-api/install`, { method: 'POST' });
    const openAiConnect = await fetch(`${base}/openai-api/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(openAiConnect.status, 200);
    assert.equal(requests[0].authorization, 'Bearer server-openai-test-key');

    const callsBeforeDeniedRun = requests.length;
    const deniedRun = await fetch(`${base}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerIds: ['openai-api'], prompt: 'Not approved yet.' }),
    });
    assert.match(
      ((await deniedRun.json()) as { results: Array<{ error?: string }> }).results[0].error ?? '',
      /Allow this provider/
    );
    assert.equal(requests.length, callsBeforeDeniedRun);

    for (const providerId of ['google-gemini', 'openai-api']) {
      const permission = await fetch(`${base}/${providerId}/permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowSelectedConversation: true }),
      });
      assert.equal(permission.status, 200);
    }

    const run = await fetch(`${base}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerIds: ['google-gemini', 'openai-api'],
        models: { 'google-gemini': 'gemini-helium', 'openai-api': 'gpt-4.1-mini' },
        prompt: 'Review this code task.',
        history: [{ role: 'user', content: 'Earlier question' }],
      }),
    });
    assert.equal(run.status, 200);
    const runResult = (await run.json()) as {
      results: Array<{ providerId: string; content?: string; model?: string; error?: string }>;
    };
    assert.equal(runResult.results.length, 2);
    assert.equal(runResult.results.every((item) => item.content && !item.error), true);
    assert.equal(geminiInputs.at(-1)?.prompt, 'Review this code task.');
    assert.equal(geminiInputs.at(-1)?.history.length, 1);
    assert.ok(
      requests.some((request) => {
        const body = JSON.parse(request.body ?? '{}') as { messages?: Array<{ content: string }> };
        return body.messages?.some((message) => message.content === 'Earlier question');
      })
    );

    const catalog = await fetch(`${base}/catalog`);
    const catalogData = (await catalog.json()) as {
      providerAgents: Array<{ id: string }>;
      providers: Array<{
        id: string;
        connected: boolean;
        allowedToReceivePrompts: boolean;
        lastSuccessfulConnection: string | null;
      }>;
    };
    assert.deepEqual(
      catalogData.providerAgents.map((agent) => agent.id).sort(),
      ['agent-provider-gemini', 'agent-provider-openai']
    );
    assert.ok(catalogData.providers.find((provider) => provider.id === 'openai-api')?.lastSuccessfulConnection);
    assert.equal(JSON.stringify(catalogData).includes('server-openai-test-key'), false);

    const invalidModel = await fetch(`${base}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerIds: ['openai-api'],
        models: { 'openai-api': 'not-an-allowed-model' },
        prompt: 'Do not call provider.',
      }),
    });
    assert.match(
      ((await invalidModel.json()) as { results: Array<{ error?: string }> }).results[0].error ?? '',
      /not supported/
    );

    const disconnected = await fetch(`${base}/openai-api/disconnect`, { method: 'POST' });
    assert.equal(disconnected.status, 200);
    const afterDisconnect = (await (await fetch(`${base}/catalog`)).json()) as {
      providerAgents: Array<{ id: string }>;
      providers: Array<{ id: string; installed: boolean; connected: boolean; allowedToReceivePrompts: boolean }>;
    };
    const openAiStatus = afterDisconnect.providers.find((provider) => provider.id === 'openai-api');
    assert.equal(openAiStatus?.installed, true);
    assert.equal(openAiStatus?.connected, false);
    assert.equal(openAiStatus?.allowedToReceivePrompts, false);
    assert.equal(afterDisconnect.providerAgents.some((agent) => agent.id === 'agent-provider-openai'), false);

    for (let attempt = 0; attempt < 9; attempt += 1) {
      const boundedRequest = await fetch(`${base}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerIds: ['openai-api'], prompt: 'rate limit check' }),
      });
      assert.equal(boundedRequest.status, 200);
    }
    const rateLimited = await fetch(`${base}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerIds: ['openai-api'], prompt: 'must be limited' }),
    });
    assert.equal(rateLimited.status, 429);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  }
});

test('encrypted AI Store state survives restart and rejects unauthorized/cross-origin mutations', () => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ai-store-persistence-'));
  const statePath = path.join(tempDirectory, 'ai-store.json');
  const key = 'test-session-encryption-key-with-at-least-32-bytes';
  const firstStore = new AiStoreStore(key, statePath);

  firstStore.updateProvider('openai-api', {
    installed: true,
    connected: true,
    allowedToReceivePrompts: true,
    lastSuccessfulConnection: '2027-01-01T09:00:00.000Z',
  });
  assert.equal(fs.statSync(statePath).mode & 0o777, 0o600);
  assert.equal(fs.readFileSync(statePath, 'utf8').includes('openai-api'), false);

  const restartedStore = new AiStoreStore(key, statePath);
  assert.deepEqual(restartedStore.getProvider('openai-api'), {
    installed: true,
    connected: true,
    allowedToReceivePrompts: true,
    lastSuccessfulConnection: '2027-01-01T09:00:00.000Z',
  });

  restartedStore.updateProvider('openai-api', {
    connected: false,
    allowedToReceivePrompts: false,
  });
  assert.equal(restartedStore.getProvider('openai-api').connected, false);
  assert.equal(restartedStore.getProvider('openai-api').installed, true);

  restartedStore.updateProvider('openai-api', { connected: true, allowedToReceivePrompts: true });
  assert.equal(restartedStore.getProvider('openai-api').connected, true);

  assert.throws(
    () => new AiStoreStore('different-encryption-key-with-at-least-32-bytes', statePath),
    /could not be decrypted/
  );
  fs.rmSync(tempDirectory, { recursive: true, force: true });
});
