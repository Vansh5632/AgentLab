export const MOCK_PROVIDER_SCENARIOS = [
  'simple_completion',
  'tool_call_requested',
  'invalid_json',
  'provider_timeout',
  'high_token_usage',
  'empty_output',
] as const;

export type MockProviderScenario = (typeof MOCK_PROVIDER_SCENARIOS)[number];

export interface MockProviderHandle {
  setScenario: (scenario: MockProviderScenario) => void;
  getScenario: () => MockProviderScenario;
}

export function createMockProviderHandle(initial: MockProviderScenario = 'simple_completion'): MockProviderHandle {
  let scenario = initial;
  return {
    setScenario: (s) => {
      scenario = s;
    },
    getScenario: () => scenario,
  };
}
