import { ToolTimeoutError } from '../types.js';

export async function withTimeout<T>(
  toolId: string,
  promise: Promise<T> | T,
  timeoutMs: number,
): Promise<T> {
  if (timeoutMs <= 0) return await promise;
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ToolTimeoutError(toolId, timeoutMs)), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve(promise), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
