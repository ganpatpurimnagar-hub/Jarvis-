import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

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
const SESSION_STORE_AAD = Buffer.from('jarvis-github-sessions:v1', 'utf8');

export class SessionStore {
  private readonly sessions = new Map<string, StoredSession>();
  private readonly encryptionKey: Buffer | null;
  private readonly filePath: string | null;

  constructor(encryptionKey: string | undefined, filePath?: string) {
    this.encryptionKey = encryptionKey && Buffer.byteLength(encryptionKey, 'utf8') >= 32
      ? createHash('sha256').update(encryptionKey, 'utf8').digest()
      : null;
    this.filePath = filePath ? path.resolve(filePath) : null;
    if (this.encryptionKey && this.filePath) this.load();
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
    const stored = this.sessions.get(id);
    if (stored) {
      this.sessions.delete(id);
      try {
        this.persist();
      } catch (error) {
        this.sessions.set(id, stored);
        throw error;
      }
    }
    return session;
  }

  private prune(now: number): void {
    const expired: Array<[string, StoredSession]> = [];
    for (const [id, session] of this.sessions) {
      if (session.expiresAt <= now) {
        expired.push([id, session]);
        this.sessions.delete(id);
      }
    }
    if (expired.length > 0) {
      try {
        this.persist();
      } catch (error) {
        for (const [id, session] of expired) this.sessions.set(id, session);
        throw error;
      }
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

    const stored: StoredSession = {
      ...metadata,
      encryptedCredentials,
      iv: iv.toString('base64url'),
      authTag: cipher.getAuthTag().toString('base64url'),
    };
    const previous = this.sessions.get(session.id);
    this.sessions.set(session.id, stored);
    try {
      this.persist();
    } catch (error) {
      if (previous) this.sessions.set(session.id, previous);
      else this.sessions.delete(session.id);
      throw error;
    }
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

  private load(): void {
    if (!this.filePath || !this.encryptionKey || !fs.existsSync(this.filePath)) return;
    try {
      const envelope = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
        iv: string;
        authTag: string;
        ciphertext: string;
      };
      if (!envelope.iv || !envelope.authTag || !envelope.ciphertext) {
        throw new Error('Invalid GitHub session store envelope.');
      }
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        Buffer.from(envelope.iv, 'base64url')
      );
      decipher.setAAD(SESSION_STORE_AAD);
      decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64url'));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(envelope.ciphertext, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
      const state = JSON.parse(plaintext) as {
        version: number;
        sessions: StoredSession[];
      };
      if (
        state.version !== 1 ||
        !Array.isArray(state.sessions) ||
        state.sessions.some((session) =>
          !session ||
          typeof session.id !== 'string' ||
          typeof session.login !== 'string' ||
          typeof session.csrfToken !== 'string' ||
          !Array.isArray(session.repositories) ||
          typeof session.encryptedCredentials !== 'string' ||
          typeof session.iv !== 'string' ||
          typeof session.authTag !== 'string' ||
          !Number.isFinite(session.expiresAt)
        )
      ) {
        throw new Error('Invalid GitHub session store contents.');
      }
      for (const session of state.sessions) this.sessions.set(session.id, session);
      this.prune(Date.now());
    } catch (error) {
      throw new Error(
        'GitHub session store is missing or could not be decrypted. Restore the correct SESSION_ENCRYPTION_KEY or remove the invalid state file.',
        { cause: error }
      );
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    if (!this.encryptionKey) {
      throw new Error('SESSION_ENCRYPTION_KEY is not configured.');
    }
    const directory = path.dirname(this.filePath);
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    fs.chmodSync(directory, 0o700);

    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    cipher.setAAD(SESSION_STORE_AAD);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify({ version: 1, sessions: [...this.sessions.values()] }), 'utf8'),
      cipher.final(),
    ]).toString('base64url');
    const envelope = JSON.stringify({
      iv: iv.toString('base64url'),
      authTag: cipher.getAuthTag().toString('base64url'),
      ciphertext,
    });

    const temporaryPath = `${this.filePath}.${process.pid}.${randomBytes(6).toString('base64url')}.tmp`;
    try {
      fs.writeFileSync(temporaryPath, envelope, { mode: 0o600 });
      fs.chmodSync(temporaryPath, 0o600);
      fs.renameSync(temporaryPath, this.filePath);
    } catch (error) {
      fs.rmSync(temporaryPath, { force: true });
      throw error;
    }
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
