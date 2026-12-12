import { loadConfig } from '../packages/config/src/index';
try {
  const config = loadConfig();
  console.log(`Configuration valid (mode=${config.NODE_ENV}, database=${config.DATABASE_URL ? 'configured' : 'not configured'}).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid configuration');
  process.exitCode = 1;
}
