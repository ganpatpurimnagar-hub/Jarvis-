import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGitHubRouter } from './githubRoutes.ts';
import { SessionStore } from './sessionStore.ts';
import { generateProjectScaffold } from '../shared/projectScaffolds.ts';

const SESSION_KEY = 'test-session-encryption-key-with-at-least-32-bytes';
const APP_URL = 'https://jarvis.test';

function response(data: unknown, status = 200): Response {
  return new Response(data === undefined ? null : JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('project scaffolds contain valid starter files for every supported stack', () => {
  const stacks = {
    'android-compose': [
      'settings.gradle.kts',
      'build.gradle.kts',
      'gradle.properties',
      'app/build.gradle.kts',
      'app/src/main/AndroidManifest.xml',
      'app/src/main/java/ai/jarvis/sampleapp/MainActivity.kt',
    ],
    'react-vite': ['package.json', 'index.html', 'vite.config.js', 'src/main.jsx', 'src/App.jsx', 'src/style.css'],
    nextjs: ['package.json', 'app/layout.jsx', 'app/page.jsx'],
    'vanilla-web': ['index.html', 'src/main.js', 'src/style.css'],
    'node-api': ['package.json', 'src/app.js', 'src/server.js', 'test/health.test.js', '.env.example'],
    'react-pwa': [
      'package.json',
      'index.html',
      'vite.config.js',
      'src/main.jsx',
      'src/App.jsx',
      'src/style.css',
      'public/manifest.webmanifest',
      'public/sw.js',
    ],
    godot: ['project.godot', 'scenes/main.tscn', 'scripts/main.gd'],
  } as const;
  for (const [stack, paths] of Object.entries(stacks)) {
    const files = generateProjectScaffold({
      name: 'Sample App',
      description: 'A generated project starter.',
      stack: stack as keyof typeof stacks,
    });
    assert.deepEqual(files.map((file) => file.path), paths);
    assert.ok(files.every((file) => file.content.length > 0));
    assert.ok(files.every((file) => !file.path.startsWith('/') && !file.path.includes('..')));
    if (stack === 'node-api') {
      assert.match(files.find((file) => file.path === 'test/health.test.js')!.content, /fetch\(`http:\/\/127\.0\.0\.1/);
    }
  }
  const kotlinMain = generateProjectScaffold({
    name: 'Safe App',
    description: 'First line\n");\n    maliciousCall() // $unsafe',
    stack: 'android-compose',
  }).find((file) => file.path.endsWith('/MainActivity.kt'))!;
  assert.match(kotlinMain.content, /Text\("First line \); maliciousCall\(\) \/\/ unsafe"\)/);
  assert.equal(kotlinMain.content.split('\n').filter((line) => line.includes('maliciousCall')).length, 1);
  assert.throws(
    () => generateProjectScaffold({ name: '../unsafe', description: '', stack: 'react-vite' }),
    /Project name/
  );
});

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
  let actionsPermission: 'read' | undefined;
  let denyActionsWorkflowRead = false;
  let returnLargeActionLog = false;
  let denyRepositoryCreation = false;
  let createdRepository: {
    id: number;
    full_name: string;
    default_branch: string;
    html_url: string;
    private: boolean;
  } | null = null;
  let includeCreatedRepositoryInInstallation = false;
  let scaffoldCommitNumber = 0;
  const scaffoldContents = new Map<string, string>();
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
          permissions: {
            contents: contentsPermission,
            pull_requests: pullRequestPermission,
            ...(actionsPermission ? { actions: actionsPermission } : {}),
          },
        },
      ]);
    }
    if (url.pathname === '/user/installations/77/repositories') {
      return response([
        { id: 9, full_name: 'acme/demo', default_branch: 'main' },
        ...(createdRepository && includeCreatedRepositoryInInstallation
          ? [{ id: createdRepository.id, full_name: createdRepository.full_name, default_branch: createdRepository.default_branch }]
          : []),
      ]);
    }
    if (url.pathname === '/user/repos' && method === 'POST') {
      if (denyRepositoryCreation) {
        return response({ message: 'resource not accessible by integration' }, 403);
      }
      const body = JSON.parse(requestBody ?? '{}') as { name?: string; description?: string; private?: boolean; auto_init?: boolean };
      createdRepository = {
        id: 10,
        full_name: `jarvis-user/${body.name}`,
        default_branch: 'main',
        html_url: `https://github.test/jarvis-user/${body.name}`,
        private: body.private ?? true,
      };
      scaffoldContents.set('README.md', `# ${body.name}\n`);
      assert.equal(body.auto_init, true);
      return response(createdRepository, 201);
    }
    if (url.pathname === '/repos/jarvis-user/new-project' && method === 'GET') {
      return createdRepository
        ? response(createdRepository)
        : response({ message: 'not found' }, 404);
    }
    if (url.pathname === '/search/code') {
      return response({ total_count: 1, items: [{ name: 'README.md', path: 'README.md', sha: 'a'.repeat(40) }] });
    }
    if (url.pathname === '/repos/acme/demo/branches' && method === 'GET') {
      return response([
        { name: 'main', protected: true, commit: { sha: 'b'.repeat(40) } },
        { name: 'feature/demo', protected: false, commit: { sha: 'f'.repeat(40) } },
      ]);
    }
    if (url.pathname === '/repos/acme/demo/commits' && method === 'GET') {
      return response([{
        sha: 'f'.repeat(40),
        html_url: 'https://github.test/acme/demo/commit/f',
        commit: {
          message: 'Add project source',
          author: { name: 'Jarvis User', date: '2027-01-01T09:00:00Z' },
        },
        author: { login: 'jarvis-user' },
      }]);
    }
    if (url.pathname === '/repos/acme/demo/pulls' && method === 'GET') {
      return response([{
        number: 12,
        title: 'Review JARVIS change',
        state: 'open',
        html_url: 'https://github.test/acme/demo/pull/12',
        head: { ref: 'feature/demo' },
        base: { ref: 'main' },
        created_at: '2027-01-01T09:00:00Z',
        user: { login: 'jarvis-user' },
      }]);
    }
    if (url.pathname === '/repos/acme/demo/actions/workflows') {
      if (denyActionsWorkflowRead) return response({ message: 'permission denied' }, 403);
      return response({
        total_count: 1,
        workflows: [{
          id: 15,
          name: 'Build',
          path: '.github/workflows/build.yml',
          state: 'active',
          html_url: 'https://github.test/acme/demo/actions/workflows/15',
        }],
      });
    }
    if (url.pathname === '/repos/acme/demo/actions/workflows/15/runs') {
      return response({
        workflow_runs: [{
          id: 99,
          name: 'Build',
          workflow_id: 15,
          run_number: 4,
          event: 'push',
          status: 'completed',
          conclusion: 'success',
          head_branch: 'feature/demo',
          head_sha: 'f'.repeat(40),
          html_url: 'https://github.test/acme/demo/actions/runs/99',
          created_at: '2027-01-01T09:00:00Z',
          updated_at: '2027-01-01T09:01:00Z',
        }, {
          id: 100,
          name: 'Build',
          workflow_id: 15,
          run_number: 3,
          event: 'push',
          status: 'queued',
          conclusion: null,
          head_branch: 'feature/demo',
          head_sha: 'e'.repeat(40),
          html_url: 'https://github.test/acme/demo/actions/runs/100',
          created_at: '2027-01-01T09:02:00Z',
          updated_at: '2027-01-01T09:02:00Z',
        }, {
          id: 102,
          name: 'Build',
          workflow_id: 15,
          run_number: 2,
          event: 'push',
          status: 'in_progress',
          conclusion: null,
          head_branch: 'feature/demo',
          head_sha: 'd'.repeat(40),
          html_url: 'https://github.test/acme/demo/actions/runs/102',
          created_at: '2027-01-01T08:02:00Z',
          updated_at: '2027-01-01T08:03:00Z',
        }, {
          id: 103,
          name: 'Build',
          workflow_id: 15,
          run_number: 1,
          event: 'push',
          status: 'completed',
          conclusion: 'failure',
          head_branch: 'feature/demo',
          head_sha: 'c'.repeat(40),
          html_url: 'https://github.test/acme/demo/actions/runs/103',
          created_at: '2027-01-01T07:02:00Z',
          updated_at: '2027-01-01T07:03:00Z',
        }],
      });
    }
    if (url.pathname === '/repos/acme/demo/actions/runs/99/jobs') {
      return response({
        jobs: [{
          id: 101,
          name: 'Build app',
          status: 'completed',
          conclusion: 'success',
          started_at: '2027-01-01T09:00:00Z',
          completed_at: '2027-01-01T09:01:00Z',
          html_url: 'https://github.test/acme/demo/actions/runs/99/job/101',
        }],
      });
    }
    if (url.pathname === '/repos/acme/demo/actions/jobs/101/logs') {
      return new Response(
        returnLargeActionLog
          ? Buffer.alloc(10 * 1024 * 1024 + 1, 0x61)
          : 'Build completed successfully.',
        {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
        }
      );
    }
    if (url.pathname === '/repos/acme/demo/actions/runs/99/artifacts') {
      return response({
        artifacts: [{
          id: 501,
          name: 'app-debug',
          size_in_bytes: 4096,
          expired: false,
          created_at: '2027-01-01T09:00:00Z',
          expires_at: '2027-02-01T09:00:00Z',
        }],
      });
    }
    if (url.pathname === '/repos/acme/demo/actions/artifacts/501/zip') {
      return new Response(Buffer.from('PK test artifact'), {
        status: 200,
        headers: { 'Content-Type': 'application/zip' },
      });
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
    if (
      url.pathname.endsWith('/git/ref/heads/main') &&
      method === 'GET'
    ) {
      return response({ object: { sha: 'b'.repeat(40) } });
    }
    if (url.pathname.endsWith('/git/refs') && method === 'POST') {
      return response({ ref: 'refs/heads/feature/demo' }, 201);
    }
    if (
      url.pathname.startsWith('/repos/jarvis-user/new-project/git/ref/heads/') &&
      method === 'GET'
    ) {
      return response({ object: { sha: 'b'.repeat(40) } });
    }
    if (url.pathname === '/repos/acme/demo/contents/new.txt' && method === 'PUT') {
      return response({ commit: { sha: 'c'.repeat(40), html_url: 'https://github.test/commit/c' } }, 201);
    }
    if (url.pathname === '/repos/acme/demo/contents/README.md' && method === 'PUT') {
      return response({ commit: { sha: 'd'.repeat(40), html_url: 'https://github.test/commit/d' } }, 200);
    }
    if (url.pathname.startsWith('/repos/acme/demo/contents/') && method === 'PUT') {
      scaffoldCommitNumber += 1;
      const scaffoldPath = url.pathname.slice('/repos/acme/demo/contents/'.length);
      return response({
        commit: {
          sha: String(scaffoldCommitNumber).padStart(40, 'e'),
          html_url: `https://github.test/commit/${scaffoldPath}`,
        },
      }, 201);
    }
    if (url.pathname.startsWith('/repos/jarvis-user/new-project/contents/') && method === 'GET') {
      const filePath = decodeURIComponent(
        url.pathname.slice('/repos/jarvis-user/new-project/contents/'.length)
      );
      const content = scaffoldContents.get(filePath);
      return content === undefined
        ? response({ message: 'not found' }, 404)
        : response({
            sha: String(scaffoldCommitNumber).padStart(40, 'e'),
            encoding: 'base64',
            content: Buffer.from(content).toString('base64'),
          });
    }
    if (url.pathname.startsWith('/repos/jarvis-user/new-project/contents/') && method === 'PUT') {
      scaffoldCommitNumber += 1;
      const scaffoldPath = decodeURIComponent(
        url.pathname.slice('/repos/jarvis-user/new-project/contents/'.length)
      );
      const body = JSON.parse(requestBody ?? '{}') as { content?: string };
      scaffoldContents.set(
        scaffoldPath,
        Buffer.from(body.content ?? '', 'base64').toString('utf8')
      );
      return response({
        commit: {
          sha: String(scaffoldCommitNumber).padStart(40, 'e'),
          html_url: `https://github.test/commit/${scaffoldPath}`,
        },
      }, 201);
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
    const unauthorizedActions = await fetch(`${base}/api/github/actions/workflows?repositoryId=9`);
    assert.equal(unauthorizedActions.status, 401);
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

    const actionsDenied = await fetch(
      `${base}/api/github/actions/workflows?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal(actionsDenied.status, 403);
    assert.match((await actionsDenied.json() as { error: string }).error, /Actions: read/);
    assert.equal(
      githubCalls.some((call) => call.path.includes('/actions/workflows')),
      false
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

    const branches = await fetch(`${base}/api/github/branches?repositoryId=9`, {
      headers: { Cookie: cookieHeader },
    });
    const branchData = (await branches.json()) as {
      branches: Array<{ name: string; protected: boolean; sha: string }>;
    };
    assert.deepEqual(branchData.branches.map(({ name, protected: isProtected }) => [name, isProtected]), [
      ['main', true],
      ['feature/demo', false],
    ]);

    const commits = await fetch(
      `${base}/api/github/commits?repositoryId=9&branch=feature%2Fdemo`,
      { headers: { Cookie: cookieHeader } }
    );
    const commitData = (await commits.json()) as {
      commits: Array<{ sha: string; message: string; author: string; createdAt: string }>;
    };
    assert.equal(commitData.commits[0].message, 'Add project source');
    assert.equal(commitData.commits[0].author, 'jarvis-user');
    assert.ok(githubCalls.some(
      (call) => call.path.includes('/commits?sha=feature%2Fdemo&per_page=30')
    ));

    const pullRequests = await fetch(
      `${base}/api/github/pull-requests?repositoryId=9&state=all`,
      { headers: { Cookie: cookieHeader } }
    );
    const pullRequestData = (await pullRequests.json()) as {
      pullRequests: Array<{ number: number; state: string; head: string; base: string }>;
    };
    assert.equal(pullRequestData.pullRequests[0]?.number, 12);
    assert.equal(pullRequestData.pullRequests[0]?.state, 'open');
    assert.equal(pullRequestData.pullRequests[0]?.head, 'feature/demo');
    assert.equal(pullRequestData.pullRequests[0]?.base, 'main');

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

    actionsPermission = 'read';
    const refreshActionsPermission = await fetch(`${base}/api/github/repositories/selection`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryIds: [9] }),
    });
    assert.equal(refreshActionsPermission.status, 200);

    const repositoryCreationDenied = await fetch(`${base}/api/github/repositories/create`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ name: 'new-project', description: 'Project', private: false }),
    });
    assert.equal(repositoryCreationDenied.status, 403);
    assert.equal(createdRepository, null);
    denyRepositoryCreation = true;
    const repositoryCreationForbidden = await fetch(`${base}/api/github/repositories/create`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        name: 'new-project',
        description: 'Project',
        private: false,
        approved: true,
      }),
    });
    assert.equal(repositoryCreationForbidden.status, 403);
    assert.match(
      (await repositoryCreationForbidden.json() as { error: string }).error,
      /account repository-creation access/
    );
    assert.equal(createdRepository, null);
    denyRepositoryCreation = false;

    const repositoryCreatedResponse = await fetch(`${base}/api/github/repositories/create`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        name: 'new-project',
        description: 'A new test project.',
        private: false,
        approved: true,
      }),
    });
    assert.equal(repositoryCreatedResponse.status, 201);
    const repositoryCreated = (await repositoryCreatedResponse.json()) as {
      verified: boolean;
      appAccess: boolean;
      installationRequired: boolean;
      repository: { fullName: string; private: boolean };
    };
    assert.equal(repositoryCreated.verified, true);
    assert.equal(repositoryCreated.appAccess, false);
    assert.equal(repositoryCreated.installationRequired, true);
    assert.equal(repositoryCreated.repository.fullName, 'jarvis-user/new-project');
    assert.equal(repositoryCreated.repository.private, false);
    assert.ok(
      githubCalls.some((call) =>
        call.method === 'POST' &&
        call.path === '/user/repos' &&
        JSON.parse(call.body ?? '{}').private === false
      )
    );

    includeCreatedRepositoryInInstallation = true;
    const installedRepositoriesResponse = await fetch(
      `${base}/api/github/available-repositories`,
      { headers: { Cookie: cookieHeader } }
    );
    const installedRepositories = (await installedRepositoriesResponse.json()) as {
      repositories: Array<{ id: number; fullName: string }>;
    };
    assert.ok(installedRepositories.repositories.some((repo) => repo.id === 10));
    const selectNewRepository = await fetch(`${base}/api/github/repositories/selection`, {
      method: 'PUT',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryIds: [9, 10] }),
    });
    assert.equal(selectNewRepository.status, 200);
    assert.equal(
      ((await selectNewRepository.json()) as { repositories: Array<{ id: number }> }).repositories.length,
      2
    );

    const duplicateRepository = await fetch(`${base}/api/github/repositories/create`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        name: 'new-project',
        description: 'Do not replace.',
        private: true,
        approved: true,
      }),
    });
    assert.equal(duplicateRepository.status, 409);

    const projectBranch = await fetch(`${base}/api/github/branches`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({ repositoryId: 10, name: 'feature/project-new-project', approved: true }),
    });
    assert.equal(projectBranch.status, 201);

    const mainBranchScaffoldDenied = await fetch(`${base}/api/github/projects/scaffold`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 10,
        branch: 'main',
        name: 'Test Project',
        description: 'Generated test web app.',
        stack: 'react-vite',
        approved: true,
      }),
    });
    assert.equal(mainBranchScaffoldDenied.status, 403);
    assert.equal(scaffoldCommitNumber, 0);

    const scaffoldDenied = await fetch(`${base}/api/github/projects/scaffold`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 10,
        branch: 'feature/project-new-project',
        name: 'Test Project',
        description: 'Generated test web app.',
        stack: 'react-vite',
      }),
    });
    assert.equal(scaffoldDenied.status, 403);
    assert.equal(scaffoldCommitNumber, 0);

    const scaffold = await fetch(`${base}/api/github/projects/scaffold`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 10,
        branch: 'feature/project-new-project',
        name: 'Test Project',
        description: 'Generated test web app.',
        stack: 'react-vite',
        approved: true,
      }),
    });
    assert.equal(scaffold.status, 201);
    const scaffoldResult = (await scaffold.json()) as {
      completed: boolean;
      branch: string;
      files: Array<{ path: string; sha: string; url: string }>;
    };
    assert.equal(scaffoldResult.completed, true);
    assert.equal(scaffoldResult.branch, 'feature/project-new-project');
    assert.ok(scaffoldResult.files.some((file) => file.path === 'src/App.jsx'));
    assert.equal(scaffoldResult.files.length, 6);
    assert.equal(scaffoldCommitNumber, 6);
    assert.equal(scaffoldContents.get('README.md'), '# new-project\n');

    const scaffoldRetry = await fetch(`${base}/api/github/projects/scaffold`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 10,
        branch: 'feature/project-new-project',
        name: 'Test Project',
        description: 'Generated test web app.',
        stack: 'react-vite',
        approved: true,
      }),
    });
    assert.equal(scaffoldRetry.status, 200);
    assert.equal(scaffoldCommitNumber, 6);
    assert.ok(
      ((await scaffoldRetry.json()) as { files: Array<{ unchanged?: boolean }> })
        .files.every((file) => file.unchanged)
    );

    scaffoldContents.set('src/App.jsx', 'A different existing app source file.');
    const scaffoldConflict = await fetch(`${base}/api/github/projects/scaffold`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
        'X-CSRF-Token': statusData.csrfToken,
      },
      body: JSON.stringify({
        repositoryId: 10,
        branch: 'feature/project-new-project',
        name: 'Test Project',
        description: 'Generated test web app.',
        stack: 'react-vite',
        approved: true,
      }),
    });
    assert.equal(scaffoldConflict.status, 409);
    assert.match((await scaffoldConflict.json() as { error: string }).error, /already exists with different contents/);
    assert.equal(scaffoldCommitNumber, 6);

    const workflows = await fetch(
      `${base}/api/github/actions/workflows?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal((await workflows.json() as { workflows: Array<{ id: number }> }).workflows[0].id, 15);
    denyActionsWorkflowRead = true;
    const githubPermissionFailure = await fetch(
      `${base}/api/github/actions/workflows?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal(githubPermissionFailure.status, 403);
    assert.match(
      (await githubPermissionFailure.json() as { error: string }).error,
      /GitHub denied this request/
    );
    denyActionsWorkflowRead = false;

    const runs = await fetch(
      `${base}/api/github/actions/runs?repositoryId=9&workflowId=15&branch=feature%2Fdemo`,
      { headers: { Cookie: cookieHeader } }
    );
    const runData = (await runs.json()) as {
      runs: Array<{ id: number; status: string; conclusion: string | null }>;
    };
    assert.equal(runData.runs[0].id, 99);
    assert.equal(runData.runs[0].status, 'completed');
    assert.equal(runData.runs[0].conclusion, 'success');
    assert.deepEqual(
      runData.runs.slice(0, 4).map((run) => `${run.status}:${run.conclusion ?? 'none'}`),
      ['completed:success', 'queued:none', 'in_progress:none', 'completed:failure']
    );
    assert.ok(
      githubCalls.some((call) =>
        call.path.includes('/actions/workflows/15/runs?') &&
        call.path.includes('branch=feature%2Fdemo')
      )
    );

    const jobs = await fetch(
      `${base}/api/github/actions/jobs?repositoryId=9&runId=99`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal((await jobs.json() as { jobs: Array<{ id: number }> }).jobs[0].id, 101);

    const logs = await fetch(
      `${base}/api/github/actions/jobs/101/logs?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.match(await logs.text(), /Build completed successfully/);
    returnLargeActionLog = true;
    const oversizedLogs = await fetch(
      `${base}/api/github/actions/jobs/101/logs?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal(oversizedLogs.status, 413);
    returnLargeActionLog = false;

    const artifacts = await fetch(
      `${base}/api/github/actions/artifacts?repositoryId=9&runId=99`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal((await artifacts.json() as { artifacts: Array<{ name: string }> }).artifacts[0].name, 'app-debug');

    const artifactDownload = await fetch(
      `${base}/api/github/actions/artifacts/501/download?repositoryId=9`,
      { headers: { Cookie: cookieHeader } }
    );
    assert.equal(artifactDownload.headers.get('content-type'), 'application/zip');
    assert.equal(await artifactDownload.text(), 'PK test artifact');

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
