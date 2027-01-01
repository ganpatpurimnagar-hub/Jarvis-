import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGitHubRouter } from './githubRoutes.ts';
import { SessionStore } from './sessionStore.ts';

const SESSION_KEY = 'test-session-encryption-key-with-at-least-32-bytes';
const APP_URL = 'https://jarvis.test';

function response(data: unknown, status = 200): Response {
  return new Response(data === undefined ? null : JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('session persistence, expiry, and encryption-key requirement', () => {
  const now = 1_800_000_000_000;
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-github-sessions-'));
  const filePath = path.join(directory, 'sessions.json');
  try {
    const store = new SessionStore(SESSION_KEY, filePath);
    assert.equal(store.configured, true);
    const session = store.create(
      {
        login: 'jarvis-user',
        avatarUrl: '',
        csrfToken: 'csrf-token',
        repositories: [],
        accessToken: 'private-access-token',
        refreshToken: 'private-refresh-token',
        expiresAt: now + 60_000,
      },
      now
    );
    assert.equal(store.get(session.id, now)?.accessToken, 'private-access-token');
    assert.equal(store.get(session.id, now + 59_999)?.login, 'jarvis-user');
    store.update({
      ...session,
      repositories: [{
        id: 9,
        fullName: 'acme/demo',
        defaultBranch: 'main',
        installationId: 77,
        installationPermissions: { contents: 'write' },
      }],
    });
    assert.equal(fs.statSync(filePath).mode & 0o777, 0o600);
    assert.equal(fs.readFileSync(filePath, 'utf8').includes('private-access-token'), false);

    const restartedStore = new SessionStore(SESSION_KEY, filePath);
    assert.equal(restartedStore.get(session.id, now)?.accessToken, 'private-access-token');
    assert.equal(restartedStore.get(session.id, now)?.repositories[0]?.fullName, 'acme/demo');
    assert.throws(
      () => new SessionStore('different-encryption-key-with-at-least-32-bytes', filePath),
      /could not be decrypted/
    );
    assert.equal(restartedStore.get(session.id, now + 60_000), null);

    const removable = restartedStore.create(
      {
        login: 'jarvis-user',
        avatarUrl: '',
        csrfToken: 'csrf-token',
        repositories: [],
        accessToken: 'another-private-token',
        expiresAt: now + 120_000,
      },
      now
    );
    assert.ok(restartedStore.delete(removable.id));
    assert.equal(new SessionStore(SESSION_KEY, filePath).get(removable.id, now), null);
    assert.equal(new SessionStore('too-short').configured, false);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('OAuth, repository selection, read access, denied writes, branch commits, and pull requests', async () => {
  let contentsPermission: 'read' | 'write' = 'read';
  let pullRequestPermission: 'read' | 'write' = 'write';
  const githubCalls: Array<{ method: string; path: string; body?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
    const method = init?.method ?? 'GET';
    const requestBody = typeof init?.body === 'string' ? init.body : undefined;
    githubCalls.push({ method, path: `${url.pathname}${url.search}`, body: requestBody });

    if (url.hostname === 'github.com' && url.pathname === '/login/oauth/access_token') {
      if (requestBody?.includes('grant_type=refresh_token')) {
        return response({ access_token: 'refreshed-token', expires_in: 3600 });
      }
      return response({ access_token: 'private-access-token' });
    }
    if (url.hostname !== 'api.github.com') return response({}, 404);
    if (url.pathname === '/user') return response({ login: 'jarvis-user', avatar_url: '' });
    if (url.pathname === '/user/installations') {
      return response([
        {
          id: 77,
          permissions: { contents: contentsPermission, pull_requests: pullRequestPermission },
        },
      ]);
    }
    if (url.pathname === '/user/installations/77/repositories') {
      return response([{ id: 9, full_name: 'acme/demo', default_branch: 'main' }]);
    }
    if (url.pathname === '/search/code') {
      return response({ total_count: 1, items: [{ name: 'README.md', path: 'README.md', sha: 'a'.repeat(40) }] });
    }
    if (url.pathname === '/repos/acme/demo/contents' && method === 'GET') {
      return response([{ name: 'README.md', path: 'README.md', type: 'file', sha: 'a'.repeat(40), size: 12 }]);
    }
    if (url.pathname === '/repos/acme/demo/contents/README.md' && method === 'GET') {
      return response({
        path: 'README.md',
        sha: 'a'.repeat(40),
        encoding: 'base64',
        content: Buffer.from('Hello JARVIS').toString('base64'),
      });
    }
    if (url.pathname === '/repos/acme/demo/git/ref/heads/main' && method === 'GET') {
      return response({ object: { sha: 'b'.repeat(40) } });
    }
    if (url.pathname === '/repos/acme/demo/git/refs' && method === 'POST') {
      return response({ ref: 'refs/heads/feature/demo' }, 201);
    }
    if (url.pathname === '/repos/acme/demo/contents/new.txt' && method === 'PUT') {
      return response({ commit: { sha: 'c'.repeat(40), html_url: 'https://github.test/commit/c' } }, 201);
    }
    if (url.pathname === '/repos/acme/demo/contents/README.md' && method === 'PUT') {
      return response({ commit: { sha: 'd'.repeat(40), html_url: 'https://github.test/commit/d' } }, 200);
    }
    if (url.pathname === '/repos/acme/demo/pulls' && method === 'POST') {
      return response({ number: 12, html_url: 'https://github.test/pull/12' }, 201);
    }
    if (url.pathname === '/applications/test-client-id/grant' && method === 'DELETE') {
      return response(undefined, 204);
    }
    return response({ message: 'not mocked' }, 404);
  }) as typeof fetch;

  const app = express();
  app.use(express.json());
  const sessions = new SessionStore(SESSION_KEY);
  app.use(
    '/api/github',
    createGitHubRouter({
      config: {
        clientId: 'test-client-id',
        clientSecret: 'test-client-secret',
        appUrl: APP_URL,
      },
      sessions,
      fetcher: mockFetch,
    })
  );
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start.');
  const base = `http://127.0.0.1:${address.port}`;

  try {
    const unauthorizedStatus = await fetch(`${base}/api/github/status`);
    assert.equal((await unauthorizedStatus.json() as { connected: boolean }).connected, false);
    const unauthorizedWrite = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: 9, name: 'unauthorized', approved: true }),
    });
    assert.equal(unauthorizedWrite.status, 401);
    const crossOriginWrite = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: {
        Origin: 'https://attacker.test',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ repositoryId: 9, name: 'cross-origin', approved: true }),
    });
    assert.equal(crossOriginWrite.status, 403);

    const start = await fetch(`${base}/api/github/connect`, { redirect: 'manual' });
    assert.equal(start.status, 302);
    const stateCookie = start.headers.get('set-cookie')?.match(/jarvis_github_state=([^;,]+)/)?.[1];
    assert.ok(stateCookie);
    assert.match(start.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/);
    const state = new URL(start.headers.get('location')!).searchParams.get('state');
    assert.ok(state);

    const rejectedCallback = await fetch(
      `${base}/api/github/callback?code=bad-code&state=wrong-state`,
      { headers: { Cookie: `jarvis_github_state=${stateCookie}` }, redirect: 'manual' }
    );
    assert.match(rejectedCallback.headers.get('location') ?? '', /github=error/);

    const callback = await fetch(
      `${base}/api/github/callback?code=valid-code&state=${encodeURIComponent(state!)}`,
      { headers: { Cookie: `jarvis_github_state=${stateCookie}` }, redirect: 'manual' }
    );
    assert.match(callback.headers.get('location') ?? '', /github=connected/);
    const sessionCookie = callback.headers.get('set-cookie')?.match(/jarvis_github_session=([^;,]+)/)?.[1];
    assert.ok(sessionCookie);
    assert.match(callback.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/);
    const cookieHeader = `jarvis_github_session=${sessionCookie}`;

    const status = await fetch(`${base}/api/github/status`, { headers: { Cookie: cookieHeader } });
    const statusData = (await status.json()) as {
      connected: boolean;
      csrfToken: string;
      repositories: GitHubRepository[];
    };
    assert.equal(statusData.connected, true);
    assert.equal(statusData.repositories.length, 0);
    assert.equal(JSON.stringify(statusData).includes('private-access-token'), false);

    const availableResponse = await fetch(`${base}/api/github/available-repositories`, {
      headers: { Cookie: cookieHeader },
    });
    const available = (await availableResponse.json()) as { repositories: GitHubRepository[] };
    assert.equal(available.repositories[0].fullName, 'acme/demo');
    assert.equal(available.repositories[0].permissions?.contents, 'read');

    const selectResponse = await fetch(`${base}/api/github/repositories/selection`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryIds: [9] }),
    });
    assert.equal(selectResponse.status, 200);

    const persistedStatus = await fetch(`${base}/api/github/status`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(
      ((await persistedStatus.json()) as { repositories: GitHubRepository[] }).repositories[0].id,
      9
    );

    const listing = await fetch(`${base}/api/github/files?repositoryId=9`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal((await listing.json() as { files: GitHubFile[] }).files[0].name, 'README.md');
    const file = await fetch(`${base}/api/github/file?repositoryId=9&path=README.md`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal((await file.json() as { content: string }).content, 'Hello JARVIS');
    const search = await fetch(`${base}/api/github/search?repositoryId=9&q=JARVIS`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal((await search.json() as { results: Array<{ path: string }> }).results[0].path, 'README.md');

    const csrfDenied = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: 9, name: 'feature/demo', approved: true }),
    });
    assert.equal(csrfDenied.status, 403);

    const deniedBranch = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryId: 9, name: 'feature/demo', approved: true }),
    });
    assert.equal(deniedBranch.status, 403);
    assert.equal(githubCalls.some((call) => call.path.endsWith('/git/refs')), false);

    contentsPermission = 'write';
    const updateSelection = await fetch(`${base}/api/github/repositories/selection`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryIds: [9] }),
    });
    assert.equal(updateSelection.status, 200);

    const mainBranch = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryId: 9, name: 'main', approved: true }),
    });
    assert.equal(mainBranch.status, 400);

    const branch = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryId: 9, name: 'feature/demo', approved: true }),
    });
    assert.equal(branch.status, 201);

    const createFile = await fetch(`${base}/api/github/files`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 9,
        branch: 'feature/demo',
        path: 'new.txt',
        content: 'new file',
        message: 'Add new file',
        mode: 'create',
        approved: true,
      }),
    });
    assert.equal(createFile.status, 201);
    const createCommitBody = JSON.parse(
      githubCalls.find((call) => call.method === 'PUT' && call.path.endsWith('/contents/new.txt'))!.body!
    ) as { branch: string; content: string };
    assert.equal(createCommitBody.branch, 'feature/demo');
    assert.equal(Buffer.from(createCommitBody.content, 'base64').toString('utf8'), 'new file');

    const editFile = await fetch(`${base}/api/github/files`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 9,
        branch: 'feature/demo',
        path: 'README.md',
        content: 'updated',
        message: 'Update README',
        mode: 'edit',
        sha: 'a'.repeat(40),
        approved: true,
      }),
    });
    assert.equal(editFile.status, 201);

    const pullRequest = await fetch(`${base}/api/github/pull-requests`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 9,
        head: 'feature/demo',
        title: 'Review JARVIS change',
        body: 'Please review.',
        approved: true,
      }),
    });
    assert.equal(pullRequest.status, 201);
    assert.equal((await pullRequest.json() as { number: number }).number, 12);

    const logout = await fetch(`${base}/api/github/session`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, 'X-CSRF-Token': statusData.csrfToken },
    });
    assert.deepEqual(await logout.json(), { loggedOut: true, revoked: true });
    const disconnected = await fetch(`${base}/api/github/status`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal((await disconnected.json() as { connected: boolean }).connected, false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});

interface GitHubFile {
  name: string;
  path: string;
  type: string;
  sha: string;
  size: number;
}

interface GitHubRepository {
  id: number;
  fullName: string;
  defaultBranch: string;
  permissions?: Record<string, string>;
}
