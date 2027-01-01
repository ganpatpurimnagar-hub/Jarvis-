import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

export interface GitHubRepository {
  id: number;
  fullName: string;
  defaultBranch: string;
  installationId: number;
  installationPermissions: Record<string, string>;
}

export interface GitHubSession {
  id: string;
  login: string;
  avatarUrl: string;
  csrfToken: string;
  repositories: GitHubRepository[];
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: number;
  refreshTokenExpiresAt?: number;
  expiresAt: number;
}

interface StoredSession extends Omit<GitHubSession, 'accessToken' | 'refreshToken'> {
  encryptedCredentials: string;
  iv: string;
  authTag: string;
}

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export class SessionStore {
  private readonly sessions = new Map<string, StoredSession>();
  private readonly encryptionKey: Buffer | null;

  constructor(encryptionKey: string | undefined) {
    this.encryptionKey = encryptionKey && Buffer.byteLength(encryptionKey, 'utf8') >= 32
      ? createHash('sha256').update(encryptionKey, 'utf8').digest()
      : null;
  }

  get configured(): boolean {
    return this.encryptionKey !== null;
  }

  create(
    session: Omit<GitHubSession, 'id'>,
    now = Date.now()
  ): GitHubSession {
    this.prune(now);
    const id = randomUUID();
    const next = { ...session, id };
    if (next.expiresAt <= now || next.expiresAt > now + SESSION_MAX_AGE_MS) {
      throw new Error('Invalid session expiry.');
    }
    this.store(next);
    return next;
  }

  get(id: string | undefined, now = Date.now()): GitHubSession | null {
    if (!id) return null;
    this.prune(now);
    const stored = this.sessions.get(id);
    if (!stored) return null;

    const { encryptedCredentials: _encrypted, iv: _iv, authTag: _authTag, ...metadata } = stored;
    const { accessToken, refreshToken } = this.decrypt(stored);
    return { ...metadata, accessToken, refreshToken };
  }

  update(session: GitHubSession): void {
    this.store(session);
  }

  delete(id: string | undefined): GitHubSession | null {
    if (!id) return null;
    const session = this.get(id);
    this.sessions.delete(id);
    return session;
  }

  private prune(now: number): void {
    for (const [id, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(id);
    }
  }

  private store(session: GitHubSession): void {
    if (!this.encryptionKey) {
      throw new Error('SESSION_ENCRYPTION_KEY is not configured.');
    }

    const { accessToken, refreshToken, ...metadata } = session;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    cipher.setAAD(Buffer.from(session.id, 'utf8'));
    const encryptedCredentials = Buffer.concat([
      cipher.update(JSON.stringify({ accessToken, refreshToken }), 'utf8'),
      cipher.final(),
    ]).toString('base64url');

    this.sessions.set(session.id, {
      ...metadata,
      encryptedCredentials,
      iv: iv.toString('base64url'),
      authTag: cipher.getAuthTag().toString('base64url'),
    });
  }

  private decrypt(stored: StoredSession): {
    accessToken: string;
    refreshToken?: string;
  } {
    if (!this.encryptionKey) {
      throw new Error('SESSION_ENCRYPTION_KEY is not configured.');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(stored.iv, 'base64url')
    );
    decipher.setAAD(Buffer.from(stored.id, 'utf8'));
    decipher.setAuthTag(Buffer.from(stored.authTag, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(stored.encryptedCredentials, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    const credentials = JSON.parse(plaintext) as {
      accessToken: string;
      refreshToken?: string;
    };
    return credentials;
  }
}

export function sessionExpiry(
  tokenExpiresAt: number | undefined,
  refreshTokenExpiresAt: number | undefined,
  now = Date.now()
): number {
  const maximum = now + SESSION_MAX_AGE_MS;
  const expiry = refreshTokenExpiresAt ?? tokenExpiresAt ?? now + 8 * 60 * 60 * 1000;
  return Math.min(maximum, expiry);
}
