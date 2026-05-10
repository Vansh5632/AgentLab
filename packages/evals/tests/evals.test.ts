import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  costThresholdEval,
  jsonSchemaEval,
  latencyThresholdEval,
  manualRatingPayloadSchema,
  nonEmptyOutputEval,
  requiredTermsEval,
  listDeterministicEvals,
} from '../src/index.js';
import type { DeterministicEvalContext } from '../src/types.js';
import type { RunMetrics } from '@agentlab/domain';

const baseMetrics: RunMetrics = {
  latencyMs: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  estimatedCostUsd: 0,
  toolCallCount: 0,
  errorCount: 0,
};

const ctx = (overrides: Partial<DeterministicEvalContext>): DeterministicEvalContext => ({
  finalOutput: 'hello',
  metrics: baseMetrics,
  ...overrides,
});

describe('non-empty-output eval', () => {
  it('passes for non-empty output', () => {
    const out = nonEmptyOutputEval.run(ctx({ finalOutput: 'hi' }), undefined);
    expect(out.passed).toBe(true);
  });
  it('fails for empty output', () => {
    const out = nonEmptyOutputEval.run(ctx({ finalOutput: '' }), undefined);
    expect(out.passed).toBe(false);
  });
});

describe('json-schema eval', () => {
  const config = { schema: z.object({ answer: z.string() }) };
  it('passes valid json', () => {
    const out = jsonSchemaEval.run(ctx({ finalOutput: '{"answer":"yes"}' }), config);
    expect(out.passed).toBe(true);
  });
  it('rejects malformed payloads', () => {
    const out = jsonSchemaEval.run(ctx({ finalOutput: '{"answer": 1}' }), config);
    expect(out.passed).toBe(false);
  });
  it('rejects non-json output', () => {
    const out = jsonSchemaEval.run(ctx({ finalOutput: 'not json' }), config);
    expect(out.passed).toBe(false);
  });
});

describe('required-terms eval', () => {
  it('passes when all terms present', () => {
    const out = requiredTermsEval.run(
      ctx({ finalOutput: 'AgentLab supports tools' }),
      { terms: ['AgentLab', 'tools'] },
    );
    expect(out.passed).toBe(true);
  });
  it('reports missing terms', () => {
    const out = requiredTermsEval.run(
      ctx({ finalOutput: 'no mentions here' }),
      { terms: ['AgentLab'] },
    );
    expect(out.passed).toBe(false);
    expect(out.comment).toContain('AgentLab');
  });
});

describe('latency-threshold eval', () => {
  it('passes when latency under threshold', () => {
    const out = latencyThresholdEval.run(
      ctx({ metrics: { ...baseMetrics, latencyMs: 100 } }),
      { maxLatencyMs: 1000 },
    );
    expect(out.passed).toBe(true);
  });
  it('fails when latency exceeds threshold', () => {
    const out = latencyThresholdEval.run(
      ctx({ metrics: { ...baseMetrics, latencyMs: 5000 } }),
      { maxLatencyMs: 1000 },
    );
    expect(out.passed).toBe(false);
  });
});

describe('cost-threshold eval', () => {
  it('passes when cost under threshold', () => {
    const out = costThresholdEval.run(
      ctx({ metrics: { ...baseMetrics, estimatedCostUsd: 0.001 } }),
      { maxCostUsd: 0.01 },
    );
    expect(out.passed).toBe(true);
  });
});

describe('manual rating schema', () => {
  it('accepts valid 1-5 rating', () => {
    expect(manualRatingPayloadSchema.safeParse({ rating: 3 }).success).toBe(true);
  });
  it('rejects rating 0 and 6', () => {
    expect(manualRatingPayloadSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(manualRatingPayloadSchema.safeParse({ rating: 6 }).success).toBe(false);
  });
  it('requires at least one field', () => {
    expect(manualRatingPayloadSchema.safeParse({}).success).toBe(false);
  });
});

describe('eval registry', () => {
  it('lists all 5 deterministic evals', () => {
    expect(listDeterministicEvals()).toHaveLength(5);
  });
});
