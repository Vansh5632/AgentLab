import type { EvalKind, RunMetrics } from '@agentlab/domain';
import { getDeterministicEval } from '@agentlab/evals';
import type { RuntimeContext } from '../context/RuntimeContext.js';

export interface RunEvalsArgs {
  ctx: RuntimeContext;
  finalOutput: string;
  metrics: RunMetrics;
  kinds: EvalKind[];
}

export interface RuntimeEvalResult {
  kind: EvalKind;
  passed: boolean | null;
  score: number | null;
  comment: string | null;
}

export function runEvals(args: RunEvalsArgs): RuntimeEvalResult[] {
  const { ctx, finalOutput, metrics, kinds } = args;
  if (kinds.length === 0) return [];
  ctx.sink.emit(ctx.runId, { type: 'eval.started', nodeId: null, payload: { kinds } });
  const out: RuntimeEvalResult[] = [];
  for (const kind of kinds) {
    try {
      const evalDef = getDeterministicEval(kind);
      const result = evalDef.run({ finalOutput, metrics }, evalDef.defaultConfig);
      out.push({
        kind: result.kind,
        passed: result.passed,
        score: result.score,
        comment: result.comment,
      });
      ctx.sink.emit(ctx.runId, {
        type: 'eval.completed',
        nodeId: null,
        payload: {
          kind: result.kind,
          passed: result.passed,
          score: result.score,
        },
      });
    } catch (err) {
      ctx.sink.emit(ctx.runId, {
        type: 'eval.completed',
        nodeId: null,
        payload: { kind, error: (err as Error).message },
      });
    }
  }
  return out;
}
