type Level = 'debug' | 'info' | 'warn' | 'error';
const rank: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const sensitive = /password|secret|token|authorization|cookie|credential|private.?key/i;
function safe(value: unknown, key = ''): unknown {
  if (sensitive.test(key)) return '[REDACTED]';
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (Array.isArray(value)) return value.map((item) => safe(item));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, safe(v, k)]));
  return value;
}
export function createLogger(minimum: Level = 'info') {
  return Object.fromEntries((Object.keys(rank) as Level[]).map((level) => [level, (message: string, fields: Record<string, unknown> = {}) => {
    if (rank[level] < rank[minimum]) return;
    const line = JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...(safe(fields) as Record<string, unknown>) });
    (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
  }])) as Record<Level, (message: string, fields?: Record<string, unknown>) => void>;
}
