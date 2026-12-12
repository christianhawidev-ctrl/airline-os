import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword, validatePassword, contactLookupDigest, decryptContact, encryptContact, normalizeEmail, challengeTokenDigest, newChallengeToken, newTotpSecret, totpCode, verifyTotp } from '../../packages/identity/src/index';
import { decryptMfaSecret, encryptMfaSecret, LocalDevelopmentMfaKeyProvider } from '../../packages/identity/src/mfa-crypto';
import { digestRecoveryCode, generateRecoveryCodes } from '../../packages/identity/src/mfa';
const oldEncryption = process.env.CONTACT_ENCRYPTION_KEY;
const oldLookup = process.env.CONTACT_LOOKUP_KEY;
const testKey = Buffer.alloc(32, 0x2a).toString('base64');
beforeEach(() => {
  process.env.CONTACT_ENCRYPTION_KEY = testKey;
  process.env.CONTACT_LOOKUP_KEY = Buffer.alloc(32, 0x3b).toString('base64');
});
afterEach(() => {
  if (oldEncryption === undefined) delete process.env.CONTACT_ENCRYPTION_KEY; else process.env.CONTACT_ENCRYPTION_KEY = oldEncryption;
  if (oldLookup === undefined) delete process.env.CONTACT_LOOKUP_KEY; else process.env.CONTACT_LOOKUP_KEY = oldLookup;
});
describe('identity primitives', () => {
  it('enforces a long passphrase without truncation', () => {
    expect(() => validatePassword('short')).toThrow(/15 characters/);
    expect(() => validatePassword('a'.repeat(1025))).toThrow(/1024 UTF-8 bytes/);
    expect(() => validatePassword('correct horse battery staple')).not.toThrow();
  });
  it('hashes passwords with Argon2id and verifies without revealing the hash', async () => {
    const encoded = await hashPassword('a sufficiently long local test passphrase');
    expect(encoded.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(encoded, 'a sufficiently long local test passphrase')).resolves.toBe(true);
    await expect(verifyPassword(encoded, 'a different sufficiently long passphrase')).resolves.toBe(false);
  });
  it('normalizes contacts, uses keyed lookup digests and authenticated encryption', () => {
    expect(normalizeEmail('  Pilot@Example.COM ')).toBe('pilot@example.com');
    expect(contactLookupDigest('Pilot@Example.COM')).toBe(contactLookupDigest('pilot@example.com'));
    const encrypted = encryptContact('Pilot@Example.COM');
    expect(encrypted.ciphertext.toString('utf8')).not.toContain('pilot@example.com');
    expect(decryptContact(encrypted.ciphertext, encrypted.keyVersion)).toBe('pilot@example.com');
    const altered = Buffer.from(encrypted.ciphertext); altered[altered.length - 1] ^= 1;
    expect(() => decryptContact(altered, encrypted.keyVersion)).toThrow();
  });
  it('creates opaque 256-bit one-use challenge tokens and stores only a digest', () => {
    const token = newChallengeToken();
    expect(token).toHaveLength(43);
    expect(challengeTokenDigest(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(challengeTokenDigest(token)).not.toContain(token);
    expect(() => challengeTokenDigest('not-a-token')).toThrow(/malformed/);
  });
  it('encrypts TOTP secrets with principal/purpose-bound AAD and rejects unknown keys', async () => {
    const provider = new LocalDevelopmentMfaKeyProvider('local-key-v1', Buffer.alloc(32, 0x73), 'test');
    const seed = newTotpSecret();
    const encrypted = await encryptMfaSecret(provider, 'principal-a', 'totp-enrollment', seed);
    expect(encrypted.ciphertext).not.toEqual(seed);
    await expect(decryptMfaSecret(provider, 'principal-a', 'totp-enrollment', encrypted)).resolves.toEqual(seed);
    await expect(decryptMfaSecret(provider, 'principal-b', 'totp-enrollment', encrypted)).rejects.toThrow();
    await expect(decryptMfaSecret(provider, 'principal-a', 'totp-factor', encrypted)).rejects.toThrow();
    await expect(decryptMfaSecret({ currentKey: provider.currentKey.bind(provider), keyById: async () => null }, 'principal-a', 'totp-enrollment', encrypted)).rejects.toThrow(/unavailable/);
    expect(() => new LocalDevelopmentMfaKeyProvider('prod', Buffer.alloc(32), 'production')).toThrow(/forbidden/);
  });
  it('generates high-entropy recovery codes and stores only deterministic digests', () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    expect(codes.every((code) => /^[A-F0-9]{32}$/.test(code))).toBe(true);
    const digest = digestRecoveryCode(codes[0]!);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(digestRecoveryCode(codes[0]!.toLowerCase())).toBe(digest);
    expect(digest).not.toContain(codes[0]!.toLowerCase());
    expect(() => digestRecoveryCode('invalid')).toThrow(/malformed/);
  });
  it('generates six-digit TOTP and accepts only the bounded adjacent time steps', () => {
    const secret = Buffer.from('12345678901234567890');
    expect(totpCode(secret, 1)).toBe('287082');
    const timestamp = 59_000;
    expect(verifyTotp(secret, '287082', timestamp, 0)).toBe(1);
    expect(verifyTotp(secret, '287082', timestamp, 1)).toBe(1);
    expect(verifyTotp(secret, '287083', timestamp, 1)).toBeNull();
    expect(verifyTotp(secret, '287082', timestamp, 2)).toBeNull();
    expect(verifyTotp(secret, '287082', timestamp + 60_000, 0)).toBeNull();
    expect(verifyTotp(secret, '287082x', timestamp)).toBeNull();
    expect(() => totpCode(Buffer.alloc(8), 0)).toThrow(/Invalid TOTP/);
    expect(newTotpSecret()).toHaveLength(20);
  });
});
