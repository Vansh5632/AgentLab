const SECRET_KEY_PATTERN = /(api[_-]?key|secret|token|password|authorization)/i;
const SECRET_VALUE_PATTERNS = [/sk-[A-Za-z0-9_-]{16,}/g, /Bearer\s+[A-Za-z0-9._-]+/gi];

function redactValue(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'string') {
    let out = value;
    for (const pat of SECRET_VALUE_PATTERNS) out = out.replace(pat, '[REDACTED]');
    return out;
  }
  if (Array.isArray(value)) return value.map(redactValue);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_PATTERN.test(k)) out[k] = '[REDACTED]';
      else out[k] = redactValue(v);
    }
    return out;
  }
  return value;
}

export function redactSecrets<T>(value: T): T {
  return redactValue(value) as T;
}
