import type { JsonValue } from '@agentlab/domain';

export interface MockToolCall {
  toolId: string;
  input: JsonValue;
  output: JsonValue;
}

export interface MockToolHandle {
  calls: MockToolCall[];
  invoke: (toolId: string, input: JsonValue) => JsonValue;
  setResponse: (toolId: string, response: JsonValue) => void;
  reset: () => void;
}

export function createMockTool(): MockToolHandle {
  const calls: MockToolCall[] = [];
  const responses = new Map<string, JsonValue>();
  return {
    calls,
    invoke(toolId, input) {
      const out = responses.get(toolId) ?? { ok: true, echoed: input };
      calls.push({ toolId, input, output: out });
      return out;
    },
    setResponse(toolId, response) {
      responses.set(toolId, response);
    },
    reset() {
      calls.length = 0;
      responses.clear();
    },
  };
}
