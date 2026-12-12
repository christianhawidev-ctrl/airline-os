import { spawn } from 'node:child_process';
import { loadConfig } from '../packages/config/src/index';
const action = process.argv[2] ?? 'dev';
const config = loadConfig();
const commands: Record<string, string[]> = {
  dev: ['next', 'dev', 'apps/web', '--hostname', config.HOST, '--port', String(config.PORT)],
  start: ['next', 'start', 'apps/web', '--hostname', config.HOST, '--port', String(config.PORT)],
  build: ['next', 'build', 'apps/web', '--webpack'],
  migrate: ['tsx', 'scripts/migrate.ts', ...process.argv.slice(3)],
  integration: ['vitest', 'run', 'tests/integration'],
  e2e: ['playwright', 'test'],
};
const command = commands[action];
if (!command) { console.error(`Unknown command: ${action}. Use dev, start, migrate, integration, e2e.`); process.exit(2); }
const child = spawn('node_modules/.bin/' + command[0], command.slice(1), { stdio: 'inherit', env: process.env, shell: process.platform === 'win32' });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
