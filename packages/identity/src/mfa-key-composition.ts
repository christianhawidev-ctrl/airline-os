import 'server-only';
import { loadConfig } from '../../config/src/index';
import { LocalDevelopmentMfaKeyProvider, type MfaKeyProvider } from './mfa-crypto';

/** Local composition only. Production deployment must inject a separately reviewed external KMS implementation. */
export function localMfaKeyProvider(): MfaKeyProvider {
  const config = loadConfig();
  if (config.NODE_ENV === 'production' || !config.MFA_LOCAL_KEY) throw new Error('A non-production MFA key provider is not configured.');
  const key = Buffer.from(config.MFA_LOCAL_KEY, 'base64');
  return new LocalDevelopmentMfaKeyProvider(config.MFA_LOCAL_KEY_ID, key, config.NODE_ENV);
}
