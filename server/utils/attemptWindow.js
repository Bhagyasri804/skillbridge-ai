export function createAttemptWindow({ limit, windowMs, maxKeys = 10000, now = Date.now }) {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowMs) || windowMs < 1 || !Number.isSafeInteger(maxKeys) || maxKeys < 1 || typeof now !== 'function') {
    throw new RangeError('Invalid attempt window configuration');
  }
  const entries = new Map();
  return function consume(key) {
    const time = now();
    let entry = entries.get(key);
    if (entry && entry.until <= time) { entries.delete(key); entry = undefined; }
    if (!entry) {
      if (entries.size >= maxKeys) {
        for (const [id, value] of entries) if (value.until <= time) entries.delete(id);
        if (entries.size >= maxKeys) {
          let earliest = Infinity;
          for (const value of entries.values()) earliest = Math.min(earliest, value.until);
          return { allowed: false, retryAfter: Math.max(1, Math.ceil((earliest - time) / 1000)) };
        }
      }
      entry = { count: 0, until: time + windowMs };
      entries.set(key, entry);
    }
    if (entry.count >= limit) return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.until - time) / 1000)) };
    entry.count++;
    return { allowed: true, remaining: limit - entry.count };
  };
}
