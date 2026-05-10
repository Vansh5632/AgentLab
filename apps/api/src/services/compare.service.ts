import {
  TRACE_EVENT_TYPES,
  type CompareResult,
  type Run,
  type TraceEvent,
} from '@agentlab/domain';

function configFromGraph(graph: Run['graphSnapshot']): Record<string, unknown> {
  const llm = graph.nodes.find((n) => n.type === 'llm');
  const memory = graph.nodes.find((n) => n.type === 'memory');
  const tools = graph.nodes.filter((n) => n.type === 'tool');
  if (!llm || llm.type !== 'llm') {
    return {
      providerId: null,
      modelId: null,
      systemPrompt: null,
      temperature: null,
      memoryStrategy: memory?.type === 'memory' ? memory.config.strategy : null,
      toolIds: tools.flatMap((t) => (t.type === 'tool' ? [t.config.toolId] : [])),
    };
  }
  return {
    providerId: llm.config.providerId,
    modelId: llm.config.modelId,
    systemPrompt: llm.config.systemPrompt,
    temperature: llm.config.temperature,
    memoryStrategy: memory && memory.type === 'memory' ? memory.config.strategy : null,
    toolIds: tools.flatMap((t) => (t.type === 'tool' ? [t.config.toolId] : [])),
  };
}

function summariseTrace(events: TraceEvent[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of TRACE_EVENT_TYPES) out[t] = 0;
  for (const event of events) out[event.type] = (out[event.type] ?? 0) + 1;
  return out;
}

export function buildCompareResult(input: {
  left: Run;
  right: Run;
  leftEvents: TraceEvent[];
  rightEvents: TraceEvent[];
  leftEvals: CompareResult['evals']['left'];
  rightEvals: CompareResult['evals']['right'];
}): CompareResult {
  const { left, right } = input;
  const metricKeys: (keyof Run['metrics'])[] = [
    'latencyMs',
    'promptTokens',
    'completionTokens',
    'totalTokens',
    'estimatedCostUsd',
    'toolCallCount',
    'errorCount',
  ];
  const metricDeltas = metricKeys.map((k) => ({
    key: k,
    left: left.metrics[k],
    right: right.metrics[k],
    delta: Number((right.metrics[k] - left.metrics[k]).toFixed(6)),
  }));
  const leftCfg = configFromGraph(left.graphSnapshot);
  const rightCfg = configFromGraph(right.graphSnapshot);
  const configDiffs: CompareResult['configDiffs'] = [];
  const keys = new Set([...Object.keys(leftCfg), ...Object.keys(rightCfg)]);
  for (const k of keys) {
    if (JSON.stringify(leftCfg[k]) !== JSON.stringify(rightCfg[k])) {
      configDiffs.push({ path: k, left: leftCfg[k], right: rightCfg[k] });
    }
  }

  // Winner: defer to eval scores when available.
  const leftScore = input.leftEvals.reduce(
    (sum, e) => sum + (e.score ?? (e.passed ? 1 : 0)),
    0,
  );
  const rightScore = input.rightEvals.reduce(
    (sum, e) => sum + (e.score ?? (e.passed ? 1 : 0)),
    0,
  );
  let winner: CompareResult['winner'] = 'unknown';
  if (input.leftEvals.length > 0 || input.rightEvals.length > 0) {
    if (leftScore > rightScore) winner = 'left';
    else if (rightScore > leftScore) winner = 'right';
    else winner = 'tie';
  }

  return {
    left,
    right,
    metricDeltas,
    configDiffs,
    evals: { left: input.leftEvals, right: input.rightEvals },
    traceSummaries: {
      left: summariseTrace(input.leftEvents),
      right: summariseTrace(input.rightEvents),
    },
    winner,
  };
}
