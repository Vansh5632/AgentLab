import type { TraceEvent, TraceEventType } from '@agentlab/domain';

export class TraceAssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TraceAssertionError';
  }
}

export function expectTraceSequence(events: TraceEvent[], expected: TraceEventType[]): void {
  const actual = events.map((e) => e.type);
  for (let i = 0; i < expected.length; i++) {
    const want = expected[i];
    if (actual[i] !== want) {
      throw new TraceAssertionError(
        `Expected event[${i}] to be "${want}" but got "${actual[i] ?? '<missing>'}". ` +
          `Full sequence: [${actual.join(', ')}]`,
      );
    }
  }
}

export function expectMonotonicSequence(events: TraceEvent[]): void {
  for (let i = 1; i < events.length; i++) {
    const prev = events[i - 1]!.sequence;
    const cur = events[i]!.sequence;
    if (cur <= prev) {
      throw new TraceAssertionError(
        `Sequence went backwards at index ${i}: ${prev} -> ${cur}`,
      );
    }
  }
}

const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_-]{16,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
  /(api[_-]?key|secret)["':\s=]+[^\s"',}]{8,}/gi,
];

export function expectNoSecrets(events: TraceEvent[]): void {
  const blob = JSON.stringify(events);
  for (const re of SECRET_PATTERNS) {
    if (re.test(blob)) {
      throw new TraceAssertionError(
        `Trace events contained content matching secret pattern ${re.source}`,
      );
    }
  }
}
