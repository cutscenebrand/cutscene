// Small in-memory limiter. ponytail: per-process only, move to a shared store if the server ever runs as several instances.
const WINDOW_MS = 15 * 60 * 1000;
const hits = new Map<string, { count: number; resetAt: number }>();

export function isLimited(key: string, max: number): boolean {
  const entry = hits.get(key);
  return !!entry && entry.resetAt > Date.now() && entry.count >= max;
}

export function recordHit(key: string): void {
  const now = Date.now();
  if (hits.size > 10000) {
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count++;
}

export function clearHits(key: string): void {
  hits.delete(key);
}
