import { loadConfig } from '../packages/config/src/index';
import { access } from 'node:fs/promises';
const config = loadConfig();
await access('package-lock.json');
console.log(`Aviation OS workspace setup checks passed (Node ${process.version}, ${config.NODE_ENV}).`);
console.log('Next: copy .env.example to .env.local, configure DATABASE_URL, then run npm run db:migrate and npm run dev.');
