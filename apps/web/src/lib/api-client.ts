import type {
  AgentGraph,
  CompareResult,
  EvalResult,
  Run,
  RunInput,
  TraceEvent,
} from '@agentlab/domain';

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface AgentRecord {
  id: string;
  projectId: string;
  name: string;
  currentVersionId: string | null;
  createdAt: string;
}

export interface AgentVersionRecord {
  id: string;
  agentId: string;
  versionNumber: number;
  graph: AgentGraph;
  layout: unknown;
  createdBy: string;
  createdAt: string;
}

export interface ProviderRecord {
  id: 'mock' | 'openai' | 'anthropic';
  label: string;
  models: string[];
  configured?: boolean;
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetcher?: typeof fetch;
}

export class ApiClient {
  private baseUrl: string;
  private fetcher: typeof fetch;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? '/api';
    this.fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await this.fetcher(`${this.baseUrl}${path}`, {
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
      ...init,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API ${res.status}: ${text}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  listProjects(): Promise<ProjectRecord[]> {
    return this.request('/projects');
  }
  createProject(input: { name: string; description?: string }): Promise<ProjectRecord> {
    return this.request('/projects', { method: 'POST', body: JSON.stringify(input) });
  }
  listAgents(projectId: string): Promise<AgentRecord[]> {
    return this.request(`/projects/${projectId}/agents`);
  }
  createAgent(projectId: string, name: string): Promise<AgentRecord> {
    return this.request(`/projects/${projectId}/agents`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  }
  saveVersion(agentId: string, graph: AgentGraph): Promise<AgentVersionRecord> {
    return this.request(`/agents/${agentId}/versions`, {
      method: 'POST',
      body: JSON.stringify({ graph }),
    });
  }
  getVersion(versionId: string): Promise<AgentVersionRecord> {
    return this.request(`/agent-versions/${versionId}`);
  }
  startRun(input: { agentVersionId: string; input: RunInput; evalKinds?: string[] }): Promise<{ runId: string }> {
    return this.request('/runs', { method: 'POST', body: JSON.stringify(input) });
  }
  getRun(runId: string): Promise<Run> {
    return this.request(`/runs/${runId}`);
  }
  listEvents(runId: string): Promise<TraceEvent[]> {
    return this.request(`/runs/${runId}/events`);
  }
  listEvals(runId: string): Promise<EvalResult[]> {
    return this.request(`/runs/${runId}/evals`);
  }
  submitManualEval(
    runId: string,
    payload: { passed?: boolean; rating?: number; comment?: string },
  ): Promise<EvalResult> {
    return this.request(`/runs/${runId}/evals/manual`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  compareRuns(leftRunId: string, rightRunId: string): Promise<CompareResult> {
    return this.request(`/compare/runs?leftRunId=${leftRunId}&rightRunId=${rightRunId}`);
  }
  cancelRun(runId: string): Promise<{ runId: string; canceling: boolean }> {
    return this.request(`/runs/${runId}/cancel`, { method: 'POST' });
  }
  listProviders(): Promise<ProviderRecord[]> {
    return this.request('/providers');
  }
}
