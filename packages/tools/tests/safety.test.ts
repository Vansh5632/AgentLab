import { describe, expect, it } from 'vitest';
import {
  isAllowedDomain,
  assertAllowedDomain,
  redactSecrets,
  ToolNotAllowedError,
  ToolTimeoutError,
  withTimeout,
} from '../src/index.js';

describe('redactSecrets', () => {
  it('redacts api-key-like keys', () => {
    const out = redactSecrets({
      apiKey: 'super-secret-1234567890',
      payload: { token: 'sk-abcdefghijklmnopqr', body: 'hi' },
    });
    expect(out.apiKey).toBe('[REDACTED]');
    expect(out.payload.token).toBe('[REDACTED]');
    expect(out.payload.body).toBe('hi');
  });

  it('redacts Bearer tokens inside string fields', () => {
    const out = redactSecrets({ message: 'Authorization: Bearer abcdef.123' });
    expect(out.message).not.toContain('abcdef');
    expect(out.message).toContain('[REDACTED]');
  });
});

describe('withTimeout', () => {
  it('resolves when promise completes in time', async () => {
    const value = await withTimeout('demo', Promise.resolve(42), 100);
    expect(value).toBe(42);
  });

  it('rejects with ToolTimeoutError after the limit', async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 200));
    await expect(withTimeout('demo', slow, 20)).rejects.toBeInstanceOf(ToolTimeoutError);
  });
});

describe('allowlist', () => {
  it('accepts allowed domains', () => {
    expect(isAllowedDomain('https://api.example.com/v1', ['example.com'])).toBe(true);
  });

  it('rejects unrelated domains', () => {
    expect(isAllowedDomain('https://evil.test/', ['example.com'])).toBe(false);
    expect(() => assertAllowedDomain('http_get', 'https://evil.test/', ['example.com'])).toThrowError(
      ToolNotAllowedError,
    );
  });
});
