import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export interface MfaKey { id: string; key: Buffer }
export interface MfaKeyProvider {
  /** Active key used for new ciphertext. */
  currentKey(): Promise<MfaKey>;
  /** Resolve retained historical key ids for decryption/rotation. */
  keyById(id: string): Promise<Buffer | null>;
}
export interface EncryptedMfaSecret { ciphertext: Buffer; keyVersion: string }

/** AES-256-GCM envelope. Principal and purpose are authenticated and cannot be swapped in the DB. */
export async function encryptMfaSecret(provider: MfaKeyProvider, principalId: string, purpose: 'totp-factor' | 'totp-enrollment', plaintext: Buffer): Promise<EncryptedMfaSecret> {
  const { id, key } = await provider.currentKey();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(id) || key.length !== 32 || plaintext.length !== 20) throw new Error('MFA key provider returned invalid material.');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(`aviation-os:mfa:${principalId}:${purpose}:v1`, 'utf8'));
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { ciphertext: Buffer.concat([Buffer.from([1]), nonce, cipher.getAuthTag(), body]), keyVersion: id };
}

/** Decryption is server-only and fails closed on unknown key ids, malformed envelopes or AAD mismatch. */
export async function decryptMfaSecret(provider: MfaKeyProvider, principalId: string, purpose: 'totp-factor' | 'totp-enrollment', encrypted: EncryptedMfaSecret): Promise<Buffer> {
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(encrypted.keyVersion) || encrypted.ciphertext.length !== 49 || encrypted.ciphertext[0] !== 1) throw new Error('Unsupported MFA ciphertext.');
  const key = await provider.keyById(encrypted.keyVersion);
  if (!key || key.length !== 32) throw new Error('MFA decryption key is unavailable.');
  const decipher = createDecipheriv('aes-256-gcm', key, encrypted.ciphertext.subarray(1, 13));
  decipher.setAAD(Buffer.from(`aviation-os:mfa:${principalId}:${purpose}:v1`, 'utf8'));
  decipher.setAuthTag(encrypted.ciphertext.subarray(13, 29));
  const plaintext = Buffer.concat([decipher.update(encrypted.ciphertext.subarray(29)), decipher.final()]);
  if (plaintext.length !== 20) throw new Error('Invalid MFA secret size.');
  return plaintext;
}

/** Explicit local-only provider. Production composition must inject an approved KMS-backed provider. */
export class LocalDevelopmentMfaKeyProvider implements MfaKeyProvider {
  constructor(private readonly keyId: string, private readonly key: Buffer, nodeEnv = process.env.NODE_ENV) {
    if (nodeEnv === 'production') throw new Error('Local MFA key custody is forbidden in production.');
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(keyId) || key.length !== 32) throw new Error('Invalid local MFA key configuration.');
  }
  async currentKey(): Promise<MfaKey> { return { id: this.keyId, key: Buffer.from(this.key) }; }
  async keyById(id: string): Promise<Buffer | null> { return id === this.keyId ? Buffer.from(this.key) : null; }
}
