import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface PersistedProviderState {
  installed: boolean;
  connected: boolean;
  allowedToReceivePrompts: boolean;
  lastSuccessfulConnection: string | null;
}

export interface AiStoreState {
  version: 1;
  providers: Record<string, PersistedProviderState>;
}

const EMPTY_PROVIDERS: Record<string, PersistedProviderState> = {
  'google-gemini': {
    installed: false,
    connected: false,
    allowedToReceivePrompts: false,
    lastSuccessfulConnection: null,
  },
  'openai-api': {
    installed: false,
    connected: false,
    allowedToReceivePrompts: false,
    lastSuccessfulConnection: null,
  },
};

export class AiStoreStore {
  private readonly key: Buffer | null;
  private readonly filePath: string;
  private state: AiStoreState;

  constructor(encryptionKey: string | undefined, filePath: string) {
    this.key =
      encryptionKey && Buffer.byteLength(encryptionKey, 'utf8') >= 32
        ? createHash('sha256').update(encryptionKey, 'utf8').digest()
        : null;
    this.filePath = path.resolve(filePath);
    this.state = { version: 1, providers: { ...EMPTY_PROVIDERS } };
    if (this.key) this.state = this.load();
  }

  get configured(): boolean {
    return this.key !== null;
  }

  getProvider(providerId: string): PersistedProviderState {
    return { ...(this.state.providers[providerId] ?? EMPTY_PROVIDERS[providerId] ?? {
      installed: false,
      connected: false,
      allowedToReceivePrompts: false,
      lastSuccessfulConnection: null,
    }) };
  }

  updateProvider(providerId: string, patch: Partial<PersistedProviderState>): void {
    if (!this.key) throw new Error('SESSION_ENCRYPTION_KEY is not configured.');
    const current = this.getProvider(providerId);
    this.state = {
      version: 1,
      providers: {
        ...this.state.providers,
        [providerId]: { ...current, ...patch },
      },
    };
    this.save();
  }

  private load(): AiStoreState {
    if (!fs.existsSync(this.filePath)) return { version: 1, providers: { ...EMPTY_PROVIDERS } };
    try {
      const envelope = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
        iv: string;
        authTag: string;
        ciphertext: string;
      };
      if (!envelope.iv || !envelope.authTag || !envelope.ciphertext) {
        throw new Error('Invalid AI Store state envelope.');
      }
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.key!,
        Buffer.from(envelope.iv, 'base64url')
      );
      decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64url'));
      decipher.setAAD(Buffer.from('jarvis-ai-store:v1', 'utf8'));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(envelope.ciphertext, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
      const parsed = JSON.parse(plaintext) as AiStoreState;
      if (parsed.version !== 1 || typeof parsed.providers !== 'object') {
        throw new Error('Unsupported AI Store state version.');
      }
      return {
        version: 1,
        providers: {
          ...EMPTY_PROVIDERS,
          ...parsed.providers,
        },
      };
    } catch (error) {
      throw new Error(
        `AI Store state is missing or could not be decrypted. Restore the correct SESSION_ENCRYPTION_KEY or remove the invalid state file.`,
        { cause: error }
      );
    }
  }

  private save(): void {
    const directory = path.dirname(this.filePath);
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    fs.chmodSync(directory, 0o700);

    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key!, iv);
    cipher.setAAD(Buffer.from('jarvis-ai-store:v1', 'utf8'));
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(this.state), 'utf8'),
      cipher.final(),
    ]).toString('base64url');
    const envelope = {
      iv: iv.toString('base64url'),
      authTag: cipher.getAuthTag().toString('base64url'),
      ciphertext,
    };

    const temporaryPath = `${this.filePath}.${process.pid}.${randomBytes(6).toString('base64url')}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(envelope), { mode: 0o600 });
    fs.chmodSync(temporaryPath, 0o600);
    fs.renameSync(temporaryPath, this.filePath);
  }
}
