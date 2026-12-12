export {};
const healthOrigin = process.env.HEALTH_ORIGIN ?? `http://${process.env.HOST ?? '127.0.0.1'}:${process.env.PORT ?? '3000'}`;
for (const path of ['/api/v1/health/live', '/api/v1/health/ready']) {
  try {
    const response = await fetch(new URL(path, healthOrigin), { signal: AbortSignal.timeout(3000), cache: 'no-store' });
    const body = await response.json() as { status?: string };
    console.log(`${path}: HTTP ${response.status} ${body.status ?? 'unknown'}`);
    if (!response.ok) process.exitCode = 1;
  } catch { console.error(`${path}: unreachable (start the app first)`); process.exitCode = 1; }
}
