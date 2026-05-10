import { ToolNotAllowedError } from '../types.js';

export function isAllowedDomain(url: string, allowed: string[]): boolean {
  try {
    const parsed = new URL(url);
    return allowed.some((d) => parsed.hostname === d || parsed.hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function assertAllowedDomain(toolId: string, url: string, allowed: string[]): void {
  if (!isAllowedDomain(url, allowed)) {
    throw new ToolNotAllowedError(toolId, `URL ${url} not in allowlist`);
  }
}
