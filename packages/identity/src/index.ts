import 'server-only';
import { hash, verify } from '@node-rs/argon2';
import { createCipheriv, createDecipheriv, createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { loadConfig } from '../../config/src/index';

const argonPolicy = { algorithm: 2 as const, memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;
function secretKey(name: 'CONTACT_ENCRYPTION_KEY' | 'CONTACT_LOOKUP_KEY'): Buffer {
  const value = loadConfig()[name];
  if (!value) throw new Error(`${name} must be configured before identity operations are enabled`);
  return Buffer.from(value, 'base64');
}
export function validatePassword(password: string): void {
  const length = [...password].length;
  if (length < 15 || Buffer.byteLength(password, 'utf8') > 1024) throw new Error('Password must contain at least 15 characters and no more than 1024 UTF-8 bytes.');
}
export async function hashPassword(password: string): Promise<string> {
  validatePassword(password);
  return hash(password, argonPolicy);
}
export async function verifyPassword(encodedHash: string, password: string): Promise<boolean> {
  if (!encodedHash.startsWith('$argon2id$') || Buffer.byteLength(password, 'utf8') > 1024) return false;
  try { return await verify(encodedHash, password); } catch { return false; }
}
export function normalizeEmail(email: string): string {
  const normalized = email.trim().normalize('NFKC').toLowerCase();
  if (normalized.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(normalized)) throw new Error('A valid email address is required.');
  return normalized;
}
export function contactLookupDigest(email: string): string {
  return createHmac('sha256', secretKey('CONTACT_LOOKUP_KEY')).update(normalizeEmail(email), 'utf8').digest('hex');
}
export function encryptSensitiveText(value: string): { keyVersion: string; ciphertext: Buffer } {
  const key = secretKey('CONTACT_ENCRYPTION_KEY');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { keyVersion: 'local-v1', ciphertext: Buffer.concat([Buffer.from([1]), nonce, tag, ciphertext]) };
}
export function encryptContact(email: string): { keyVersion: string; ciphertext: Buffer } {
  return encryptSensitiveText(normalizeEmail(email));
}
export function decryptSensitiveText(ciphertext: Buffer, keyVersion: string): string {
  if (keyVersion !== 'local-v1' || ciphertext.length < 30 || ciphertext[0] !== 1) throw new Error('Unsupported encrypted payload format.');
  const key = secretKey('CONTACT_ENCRYPTION_KEY');
  const decipher = createDecipheriv('aes-256-gcm', key, ciphertext.subarray(1, 13));
  decipher.setAuthTag(ciphertext.subarray(13, 29));
  return decipher.update(ciphertext.subarray(29)).toString('utf8') + decipher.final('utf8');
}
export function decryptContact(ciphertext: Buffer, keyVersion: string): string {
  return decryptSensitiveText(ciphertext, keyVersion);
}
export function challengeTokenDigest(token: string): string {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Challenge token is malformed.');
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
export function newChallengeToken(): string { return randomBytes(32).toString('base64url'); }

/** Generate a 160-bit secret for an authenticator factor. Persist only encrypted at rest. */
export function newTotpSecret(): Buffer { return randomBytes(20); }

/** RFC 6238 six-digit SHA-1 TOTP primitive. The caller must atomically consume the returned counter. */
export function totpCode(secret: Buffer, counter: number): string {
  if (secret.length < 16 || !Number.isSafeInteger(counter) || counter < 0) throw new Error('Invalid TOTP secret or counter.');
  const movingFactor = Buffer.alloc(8);
  movingFactor.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', secret).update(movingFactor).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  const binary = ((mac[offset]! & 0x7f) << 24) | (mac[offset + 1]! << 16) | (mac[offset + 2]! << 8) | mac[offset + 3]!;
  return String(binary % 1_000_000).padStart(6, '0');
}

/** Return the matched time-step for replay prevention, or null; no unbounded clock drift. */
export function verifyTotp(secret: Buffer, code: string, unixTimeMs = Date.now(), allowedDriftSteps = 1): number | null {
  if (secret.length < 16 || !/^\d{6}$/.test(code) || !Number.isFinite(unixTimeMs) || unixTimeMs < 0 || !Number.isInteger(allowedDriftSteps) || allowedDriftSteps < 0 || allowedDriftSteps > 1) return null;
  const currentStep = Math.floor(unixTimeMs / 30_000);
  const supplied = Buffer.from(code, 'ascii');
  for (let drift = -allowedDriftSteps; drift <= allowedDriftSteps; drift++) {
    const step = currentStep + drift;
    if (step < 0) continue;
    const expected = Buffer.from(totpCode(secret, step), 'ascii');
    if (timingSafeEqual(supplied, expected)) return step;
  }
  return null;
}
