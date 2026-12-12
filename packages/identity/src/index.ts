import 'server-only';
import { hash, verify } from '@node-rs/argon2';
import { createCipheriv, createDecipheriv, createHmac, createHash, randomBytes } from 'node:crypto';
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
