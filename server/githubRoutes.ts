import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import {
  clearSecureCookie,
  constantTimeEqual,
  cookieValue,
  createOAuthState,
  getAppOrigin,
  SESSION_COOKIE,
  setSecureCookie,
  STATE_COOKIE,
} from './oauthHelpers.ts';
import {
  GitHubRepository,
  GitHubSession,
  sessionExpiry,
  SessionStore,
} from './sessionStore.ts';

const GITHUB_API = 'https://api.github.com';
const GITHUB_OAUTH = 'https://github.com/login/oauth';
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_BRANCH_LENGTH = 200;

interface GitHubConfig {
  clientId?: string;
  clientSecret?: string;
  appUrl?: string;
}

interface GitHubInstallation {
  id: number;
  permissions?: Record<string, string>;
}

interface GitHubRepositoryResponse {
  id: number;
  full_name: string;
  default_branch: string;
}

interface AvailableRepository extends GitHubRepository {
  permissions: Record<string, boolean>;
}

interface OAuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  error?: string;
}

type Fetcher = typeof fetch;

export interface GitHubRouterOptions {
  config: GitHubConfig;
  sessions: SessionStore;
  fetcher?: Fetcher;
}

function isConfigured(config: GitHubConfig, sessions: SessionStore): boolean {
  return Boolean(
    config.clientId &&
      config.clientSecret &&
      getAppOrigin(config.appUrl) &&
      sessions.configured
  );
}

function callbackUrl(config: GitHubConfig): string {
  const origin = getAppOrigin(config.appUrl);
  if (!origin) throw new Error('APP_URL must be an HTTPS origin.');
  return new URL('/api/github/callback', origin).toString();
}

function sessionCookieId(req: Request): string | undefined {
  return cookieValue(req.headers.cookie, SESSION_COOKIE) ?? undefined;
}

function getSession(req: Request, sessions: SessionStore): GitHubSession | null {
  return sessions.get(sessionCookieId(req));
}

function checkCsrf(req: Request, session: GitHubSession): boolean {
  const token = req.get('x-csrf-token');
  return Boolean(token && constantTimeEqual(token, session.csrfToken));
}

function jsonResponse<T>(response: globalThis.Response): Promise<T> {
  return response.json() as Promise<T>;
}

async function githubRequest<T>(
  session: GitHubSession,
  path: string,
  init: RequestInit = {},
  fetcher: Fetcher = fetch
): Promise<T> {
  if (session.tokenExpiresAt && session.tokenExpiresAt <= Date.now()) {
    throw new GitHubApiError(401, 'GitHub authorization has expired. Reconnect GitHub.');
  }

  const response = await fetcher(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${session.accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'JARVIS-AI-Command-Center',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new GitHubApiError(
      response.status,
      response.status === 401
        ? 'GitHub authorization failed. Reconnect GitHub.'
        : 'GitHub rejected the requested operation.'
    );
  }
  if (response.status === 204) return undefined as T;
  return jsonResponse<T>(response);
}

class GitHubApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function refreshSession(
  session: GitHubSession,
  config: GitHubConfig,
  sessions: SessionStore,
  fetcher: Fetcher
): Promise<GitHubSession> {
  if (!session.refreshToken || !config.clientId || !config.clientSecret) {
    throw new GitHubApiError(401, 'GitHub authorization has expired. Reconnect GitHub.');
  }
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: session.refreshToken,
  });
  const response = await fetcher(`${GITHUB_OAUTH}/access_token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const result = await jsonResponse<OAuthTokenResponse>(response);
  if (!response.ok || !result.access_token) {
    throw new GitHubApiError(401, 'GitHub authorization has expired. Reconnect GitHub.');
  }

  const now = Date.now();
  const tokenExpiresAt =
    typeof result.expires_in === 'number' ? now + result.expires_in * 1000 : undefined;
  const refreshTokenExpiresAt =
    typeof result.refresh_token_expires_in === 'number'
      ? now + result.refresh_token_expires_in * 1000
      : session.refreshTokenExpiresAt;
  const nextSession: GitHubSession = {
    ...session,
    accessToken: result.access_token,
    refreshToken: result.refresh_token ?? session.refreshToken,
    tokenExpiresAt,
    refreshTokenExpiresAt,
    expiresAt: sessionExpiry(tokenExpiresAt, refreshTokenExpiresAt, now),
  };
  sessions.update(nextSession);
  return nextSession;
}

async function activeSession(
  req: Request,
  res: Response,
  config: GitHubConfig,
  sessions: SessionStore,
  fetcher: Fetcher
): Promise<GitHubSession | null> {
  let session = getSession(req, sessions);
  if (!session) {
    clearSecureCookie(res, SESSION_COOKIE);
    res.status(401).json({ error: 'Connect GitHub to continue.' });
    return null;
  }
  if (session.tokenExpiresAt && session.tokenExpiresAt <= Date.now()) {
    try {
      if (
        !session.refreshToken ||
        !session.refreshTokenExpiresAt ||
        session.refreshTokenExpiresAt <= Date.now()
      ) {
        throw new Error('Refresh token is unavailable.');
      }
      session = await refreshSession(session, config, sessions, fetcher);
    } catch {
      sessions.delete(session.id);
      clearSecureCookie(res, SESSION_COOKIE);
      res.status(401).json({ error: 'GitHub authorization has expired. Reconnect GitHub.' });
      return null;
    }
  }
  if (session.tokenExpiresAt && session.tokenExpiresAt <= Date.now()) {
    sessions.delete(session.id);
    clearSecureCookie(res, SESSION_COOKIE);
    res.status(401).json({ error: 'GitHub authorization has expired. Reconnect GitHub.' });
    return null;
  }
  return session;
}

async function allPages<T>(
  path: string,
  session: GitHubSession,
  fetcher: Fetcher
): Promise<T[]> {
  const output: T[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const separator = path.includes('?') ? '&' : '?';
    const pageItems = await githubRequest<T[]>(
      session,
      `${path}${separator}per_page=100&page=${page}`,
      {},
      fetcher
    );
    output.push(...pageItems);
    if (pageItems.length < 100) return output;
  }
  throw new GitHubApiError(502, 'The authorized repository list exceeds the supported page limit.');
}

async function availableRepositories(
  session: GitHubSession,
  fetcher: Fetcher
): Promise<AvailableRepository[]> {
  const installations = await allPages<GitHubInstallation>(
    '/user/installations',
    session,
    fetcher
  );
  const repositories: AvailableRepository[] = [];
  for (const installation of installations) {
    const installedRepos = await allPages<GitHubRepositoryResponse>(
      `/user/installations/${installation.id}/repositories`,
      session,
      fetcher
    );
    for (const repository of installedRepos) {
      repositories.push({
        id: repository.id,
        fullName: repository.full_name,
        defaultBranch: repository.default_branch,
        installationId: installation.id,
        installationPermissions: installation.permissions ?? {},
        permissions: {},
      });
    }
  }
  return repositories;
}

function selectedRepository(session: GitHubSession, id: unknown): GitHubRepository | null {
  const numericId = typeof id === 'number' ? id : Number(id);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  return session.repositories.find((repo) => repo.id === numericId) ?? null;
}

function repoApiPath(repository: GitHubRepository, suffix: string): string {
  const [owner, name] = repository.fullName.split('/');
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}${suffix}`;
}

function safeFilePath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length < 1 || value.length > 1024) return null;
  if (value.startsWith('/') || value.includes('\\') || /[\u0000-\u001f]/.test(value)) return null;
  if (value.split('/').some((part) => part === '..' || part === '.')) return null;
  return value;
}

function safeBranchName(value: unknown): string | null {
  if (
    typeof value !== 'string' ||
    value.length > MAX_BRANCH_LENGTH ||
    !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(value) ||
    value.includes('..') ||
    value.endsWith('/') ||
    value.endsWith('.lock')
  ) {
    return null;
  }
  return value;
}

function requireWriteApproval(
  body: Record<string, unknown>,
  session: GitHubSession,
  permission: 'contents' | 'pull_requests'
): string | null {
  if (body.approved !== true) return 'Explicit approval is required for this write.';
  if (session.repositories.length === 0) return 'Select an authorized repository first.';
  const value = session.repositories.find((repo) => repo.id === Number(body.repositoryId));
  if (!value) return 'This repository is not selected for this session.';
  if (value.installationPermissions[permission] !== 'write') {
    return `The installed GitHub App does not have ${permission.replace('_', ' ')} write permission.`;
  }
  return null;
}

export function createGitHubRouter(options: GitHubRouterOptions): Router {
  const { config, sessions } = options;
  const fetcher = options.fetcher ?? fetch;
  const router = Router();
  const states = new Map<string, number>();

  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      const appOrigin = getAppOrigin(config.appUrl);
      if (origin && appOrigin && origin !== appOrigin) {
        res.status(403).json({ error: 'Cross-origin GitHub requests are not allowed.' });
        return;
      }
      if (req.get('sec-fetch-site') === 'cross-site') {
        res.status(403).json({ error: 'Cross-origin GitHub requests are not allowed.' });
        return;
      }
    }
    next();
  });

  router.get('/status', (req, res) => {
    const ready = isConfigured(config, sessions);
    const session = getSession(req, sessions);
    if (!session) {
      res.json({
        configured: ready,
        connected: false,
        callbackUrl: ready ? callbackUrl(config) : null,
      });
      return;
    }
    res.json({
      configured: ready,
      connected: true,
      callbackUrl: ready ? callbackUrl(config) : null,
      user: { login: session.login, avatarUrl: session.avatarUrl },
      csrfToken: session.csrfToken,
      repositories: session.repositories.map(({ id, fullName, defaultBranch }) => ({
        id,
        fullName,
        defaultBranch,
      })),
    });
  });

  router.get('/connect', (req, res) => {
    if (!isConfigured(config, sessions)) {
      res.status(503).send('GitHub OAuth is not configured on this server.');
      return;
    }
    const state = createOAuthState();
    const now = Date.now();
    for (const [value, createdAt] of states) {
      if (createdAt + STATE_TTL_MS <= now) states.delete(value);
    }
    if (states.size >= 1000) {
      res.status(429).send('Too many pending GitHub authorization attempts. Try again shortly.');
      return;
    }
    states.set(state, now);
    setSecureCookie(res, STATE_COOKIE, state, STATE_TTL_MS / 1000);
    const authorize = new URL(`${GITHUB_OAUTH}/authorize`);
    authorize.searchParams.set('client_id', config.clientId!);
    authorize.searchParams.set('redirect_uri', callbackUrl(config));
    authorize.searchParams.set('state', state);
    res.redirect(authorize.toString());
  });

  router.get('/callback', async (req, res) => {
    const origin = getAppOrigin(config.appUrl);
    const redirectTo = origin ? new URL('/', origin).toString() : '/';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const cookieState = cookieValue(req.headers.cookie, STATE_COOKIE) ?? '';
    const createdAt = states.get(state);
    states.delete(state);
    clearSecureCookie(res, STATE_COOKIE);
    if (
      !isConfigured(config, sessions) ||
      typeof req.query.code !== 'string' ||
      !state ||
      !cookieState ||
      !constantTimeEqual(state, cookieState) ||
      !createdAt ||
      createdAt + STATE_TTL_MS <= Date.now()
    ) {
      res.redirect(`${redirectTo}?github=error`);
      return;
    }

    try {
      const tokenResponse = await fetcher(`${GITHUB_OAUTH}/access_token`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code: req.query.code,
          redirect_uri: callbackUrl(config),
        }),
      });
      const token = await jsonResponse<OAuthTokenResponse>(tokenResponse);
      if (!tokenResponse.ok || !token.access_token) {
        res.redirect(`${redirectTo}?github=error`);
        return;
      }

      const user = await githubRequest<{ login: string; avatar_url?: string }>(
        {
          id: '',
          login: '',
          avatarUrl: '',
          csrfToken: '',
          repositories: [],
          accessToken: token.access_token,
          refreshToken: token.refresh_token,
          expiresAt: Date.now() + 60_000,
        },
        '/user',
        {},
        fetcher
      );
      const now = Date.now();
      const tokenExpiresAt =
        typeof token.expires_in === 'number' ? now + token.expires_in * 1000 : undefined;
      const refreshTokenExpiresAt =
        typeof token.refresh_token_expires_in === 'number'
          ? now + token.refresh_token_expires_in * 1000
          : undefined;
      const session = sessions.create({
        login: user.login,
        avatarUrl: user.avatar_url ?? '',
        csrfToken: randomBytes(32).toString('base64url'),
        repositories: [],
        accessToken: token.access_token,
        refreshToken: token.refresh_token,
        tokenExpiresAt,
        refreshTokenExpiresAt,
        expiresAt: sessionExpiry(tokenExpiresAt, refreshTokenExpiresAt, now),
      });
      setSecureCookie(
        res,
        SESSION_COOKIE,
        session.id,
        (session.expiresAt - now) / 1000
      );
      res.redirect(`${redirectTo}?github=connected`);
    } catch {
      res.redirect(`${redirectTo}?github=error`);
    }
  });

  router.get('/available-repositories', async (req, res) => {
    try {
      const session = await activeSession(req, res, config, sessions, fetcher);
      if (!session) return;
      const repositories = await availableRepositories(session, fetcher);
      res.json({
        repositories: repositories.map((repo) => ({
          id: repo.id,
          fullName: repo.fullName,
          defaultBranch: repo.defaultBranch,
          permissions: repo.installationPermissions,
        })),
      });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.get('/repositories', (req, res) => {
    const session = getSession(req, sessions);
    if (!session) {
      res.status(401).json({ error: 'Connect GitHub to continue.' });
      return;
    }
    res.json({
      repositories: session.repositories.map(({ id, fullName, defaultBranch }) => ({
        id,
        fullName,
        defaultBranch,
      })),
    });
  });

  router.put('/repositories/selection', async (req, res) => {
    const session = await activeSession(req, res, config, sessions, fetcher);
    if (!session) return;
    if (!checkCsrf(req, session)) {
      res.status(403).json({ error: 'CSRF validation failed.' });
      return;
    }
    const ids = req.body?.repositoryIds;
    if (
      !Array.isArray(ids) ||
      ids.length > 100 ||
      ids.some((id: unknown) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)
    ) {
      res.status(400).json({ error: 'Choose up to 100 valid repositories.' });
      return;
    }
    try {
      const available = await availableRepositories(session, fetcher);
      const byId = new Map(available.map((repo) => [repo.id, repo]));
      const uniqueIds = [...new Set(ids.map(Number))];
      if (uniqueIds.some((id) => !byId.has(id))) {
        res.status(403).json({ error: 'One or more repositories are not authorized for this GitHub App.' });
        return;
      }
      session.repositories = uniqueIds.map((id) => byId.get(id)!);
      sessions.update(session);
      res.json({
        repositories: session.repositories.map(({ id, fullName, defaultBranch }) => ({
          id,
          fullName,
          defaultBranch,
        })),
      });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.get('/files', async (req, res) => {
    try {
      const session = await activeSession(req, res, config, sessions, fetcher);
      if (!session) return;
      const repository = selectedRepository(session, req.query.repositoryId);
      const filePath = typeof req.query.path === 'string' && req.query.path
        ? safeFilePath(req.query.path)
        : '';
      if (!repository) {
        res.status(403).json({ error: 'Select an authorized repository first.' });
        return;
      }
      if (req.query.path && !filePath) {
        res.status(400).json({ error: 'Invalid repository path.' });
        return;
      }
      const ref = typeof req.query.ref === 'string' ? req.query.ref : repository.defaultBranch;
      const path = filePath ? `/${filePath.split('/').map(encodeURIComponent).join('/')}` : '';
      const contents = await githubRequest<Array<{ name: string; path: string; type: string; sha: string; size: number }> | { name: string; path: string; type: string; sha: string; size: number }>(
        session,
        `${repoApiPath(repository, `/contents${path}`)}?ref=${encodeURIComponent(ref)}`,
        {},
        fetcher
      );
      const entries = Array.isArray(contents) ? contents : [contents];
      res.json({
        files: entries.map(({ name, path: file, type, sha, size }) => ({
          name,
          path: file,
          type,
          sha,
          size,
        })),
      });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.get('/file', async (req, res) => {
    try {
      const session = await activeSession(req, res, config, sessions, fetcher);
      if (!session) return;
      const repository = selectedRepository(session, req.query.repositoryId);
      const filePath = safeFilePath(req.query.path);
      if (!repository || !filePath) {
        res.status(repository ? 400 : 403).json({ error: 'Select a repository and provide a valid file path.' });
        return;
      }
      const ref = typeof req.query.ref === 'string' ? req.query.ref : repository.defaultBranch;
      const file = await githubRequest<{ content?: string; encoding?: string; sha: string; path: string }>(
        session,
        `${repoApiPath(repository, `/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`)}?ref=${encodeURIComponent(ref)}`,
        {},
        fetcher
      );
      if (file.encoding !== 'base64' || typeof file.content !== 'string') {
        res.status(415).json({ error: 'This file format cannot be displayed as source text.' });
        return;
      }
      res.json({
        path: file.path,
        sha: file.sha,
        content: Buffer.from(file.content.replace(/\n/g, ''), 'base64').toString('utf8'),
      });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.get('/search', async (req, res) => {
    try {
      const session = await activeSession(req, res, config, sessions, fetcher);
      if (!session) return;
      const repository = selectedRepository(session, req.query.repositoryId);
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!repository || !query || query.length > 200) {
        res.status(400).json({ error: 'Choose a repository and enter a search query of 1–200 characters.' });
        return;
      }
      const encodedQuery = encodeURIComponent(`${query} repo:${repository.fullName}`);
      const results = await githubRequest<{
        total_count: number;
        items: Array<{ name: string; path: string; sha: string; html_url: string }>;
      }>(
        session,
        `/search/code?q=${encodedQuery}&per_page=30`,
        {},
        fetcher
      );
      res.json({ total: results.total_count, results: results.items });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.post('/branches', async (req, res) => {
    const session = await activeSession(req, res, config, sessions, fetcher);
    if (!session) return;
    if (!checkCsrf(req, session)) {
      res.status(403).json({ error: 'CSRF validation failed.' });
      return;
    }
    const approvalError = requireWriteApproval(req.body ?? {}, session, 'contents');
    const repository = selectedRepository(session, req.body?.repositoryId);
    const branchName = safeBranchName(req.body?.name);
    if (approvalError) {
      res.status(403).json({ error: approvalError });
      return;
    }
    if (!repository || !branchName || branchName === 'main' || branchName === repository.defaultBranch) {
      res.status(400).json({ error: 'Use a valid new branch name other than main or the default branch.' });
      return;
    }
    try {
      const base = await githubRequest<{ object: { sha: string } }>(
        session,
        `${repoApiPath(repository, `/git/ref/heads/${repository.defaultBranch.split('/').map(encodeURIComponent).join('/')}`)}`,
        {},
        fetcher
      );
      await githubRequest(
        session,
        repoApiPath(repository, '/git/refs'),
        {
          method: 'POST',
          body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: base.object.sha }),
        },
        fetcher
      );
      res.status(201).json({ branch: branchName });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.put('/files', async (req, res) => {
    const session = await activeSession(req, res, config, sessions, fetcher);
    if (!session) return;
    if (!checkCsrf(req, session)) {
      res.status(403).json({ error: 'CSRF validation failed.' });
      return;
    }
    const approvalError = requireWriteApproval(req.body ?? {}, session, 'contents');
    const repository = selectedRepository(session, req.body?.repositoryId);
    const branch = safeBranchName(req.body?.branch);
    const filePath = safeFilePath(req.body?.path);
    const mode = req.body?.mode;
    const content = req.body?.content;
    const message = req.body?.message;
    if (approvalError) {
      res.status(403).json({ error: approvalError });
      return;
    }
    if (!repository || !branch || !filePath || !['create', 'edit'].includes(String(mode))) {
      res.status(400).json({ error: 'Provide a valid selected repository, branch, path, and create/edit mode.' });
      return;
    }
    if (branch === 'main' || branch === repository.defaultBranch) {
      res.status(403).json({ error: 'Files cannot be written to main or the repository default branch.' });
      return;
    }
    if (
      typeof content !== 'string' ||
      Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES ||
      typeof message !== 'string' ||
      message.trim().length < 1 ||
      message.length > 200
    ) {
      res.status(400).json({ error: 'File content must be under 1 MiB and the commit message must be 1–200 characters.' });
      return;
    }
    const sha = req.body?.sha;
    if ((mode === 'edit' && (typeof sha !== 'string' || !/^[a-f0-9]{40}$/i.test(sha))) || (mode === 'create' && sha)) {
      res.status(400).json({ error: 'Editing requires the current file SHA; creating a file must not include one.' });
      return;
    }
    try {
      const result = await githubRequest<{ commit: { sha: string; html_url: string } }>(
        session,
        `${repoApiPath(repository, `/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            message: message.trim(),
            content: Buffer.from(content, 'utf8').toString('base64'),
            branch,
            ...(mode === 'edit' ? { sha } : {}),
          }),
        },
        fetcher
      );
      res.status(201).json({
        commitSha: result.commit.sha,
        commitUrl: result.commit.html_url,
      });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.post('/pull-requests', async (req, res) => {
    const session = await activeSession(req, res, config, sessions, fetcher);
    if (!session) return;
    if (!checkCsrf(req, session)) {
      res.status(403).json({ error: 'CSRF validation failed.' });
      return;
    }
    const approvalError = requireWriteApproval(req.body ?? {}, session, 'pull_requests');
    const repository = selectedRepository(session, req.body?.repositoryId);
    const head = safeBranchName(req.body?.head);
    const title = req.body?.title;
    const body = req.body?.body;
    if (approvalError) {
      res.status(403).json({ error: approvalError });
      return;
    }
    if (
      !repository ||
      !head ||
      head === 'main' ||
      head === repository.defaultBranch ||
      typeof title !== 'string' ||
      title.trim().length < 1 ||
      title.length > 256 ||
      (typeof body !== 'string' && body !== undefined) ||
      (typeof body === 'string' && body.length > 10_000)
    ) {
      res.status(400).json({ error: 'Provide a valid feature branch and pull request title/body.' });
      return;
    }
    try {
      const result = await githubRequest<{ number: number; html_url: string }>(
        session,
        repoApiPath(repository, '/pulls'),
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            body: body ?? '',
            head,
            base: repository.defaultBranch,
          }),
        },
        fetcher
      );
      res.status(201).json({ number: result.number, url: result.html_url });
    } catch (error) {
      respondWithGitHubError(res, error);
    }
  });

  router.delete('/session', async (req, res) => {
    const session = getSession(req, sessions);
    if (!session) {
      clearSecureCookie(res, SESSION_COOKIE);
      res.json({ loggedOut: true, revoked: false });
      return;
    }
    if (!checkCsrf(req, session)) {
      res.status(403).json({ error: 'CSRF validation failed.' });
      return;
    }
    sessions.delete(session.id);
    clearSecureCookie(res, SESSION_COOKIE);
    let revoked = false;
    if (config.clientId && config.clientSecret) {
      try {
        const response = await fetcher(
          `${GITHUB_API}/applications/${encodeURIComponent(config.clientId)}/grant`,
          {
            method: 'DELETE',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Basic ${Buffer.from(
                `${config.clientId}:${config.clientSecret}`
              ).toString('base64')}`,
              'Content-Type': 'application/json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
            body: JSON.stringify({ access_token: session.accessToken }),
          }
        );
        revoked = response.ok;
      } catch {
        revoked = false;
      }
    }
    res.json({ loggedOut: true, revoked });
  });

  return router;
}

function respondWithGitHubError(res: Response, error: unknown): void {
  if (error instanceof GitHubApiError) {
    const status = error.status >= 400 && error.status <= 599 ? error.status : 502;
    res.status(status).json({ error: error.message });
    return;
  }
  res.status(502).json({ error: 'Unable to complete the GitHub request.' });
}
