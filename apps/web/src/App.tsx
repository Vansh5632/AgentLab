import * as React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  ListFilter,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import {
  defaultGraph,
  type AgentGraph,
  type CompareResult,
  type EvalResult,
  type Run,
  type RunInput,
  type TraceEvent,
} from '@agentlab/domain';
import { Badge, Button, Card, EmptyState } from '@agentlab/ui';
import {
  ApiClient,
  type AgentRecord,
  type AgentVersionRecord,
  type ProjectRecord,
  type ProviderRecord,
} from './lib/api-client.js';
import { AgentBuilder } from './components/builder/AgentBuilder.js';
import { RunComparePage } from './components/compare/RunComparePage.js';
import { RunTraceDrawer } from './components/traces/RunTraceDrawer.js';
import { useRunStream } from './hooks/useRunStream.js';

type Scenario =
  | 'simple_completion'
  | 'tool_call_requested'
  | 'invalid_json'
  | 'provider_timeout'
  | 'high_token_usage'
  | 'empty_output';

type AppView = 'dashboard' | 'builder' | 'traces' | 'compare';

interface RunRecord {
  run: Run;
  events: TraceEvent[];
  evals: EvalResult[];
  label: string;
}

const api = new ApiClient({ baseUrl: '/api' });

const EVAL_KINDS = [
  'non_empty_output',
  'json_schema_match',
  'required_terms',
  'latency_threshold',
  'cost_threshold',
] as const;

const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: 'simple_completion', label: 'Simple completion' },
  { value: 'tool_call_requested', label: 'Tool call' },
  { value: 'invalid_json', label: 'Invalid JSON' },
  { value: 'provider_timeout', label: 'Provider timeout' },
  { value: 'high_token_usage', label: 'High token usage' },
  { value: 'empty_output', label: 'Empty output' },
];

const DEFAULT_PROVIDERS: ProviderRecord[] = [
  { id: 'mock', label: 'Mock (deterministic)', models: ['mock-deterministic', 'mock-expensive'] },
];

export function App(): JSX.Element {
  const [view, setView] = React.useState<AppView>('dashboard');
  const [projects, setProjects] = React.useState<ProjectRecord[]>([]);
  const [agents, setAgents] = React.useState<AgentRecord[]>([]);
  const [providers, setProviders] = React.useState<ProviderRecord[]>(DEFAULT_PROVIDERS);
  const [selectedProjectId, setSelectedProjectId] = React.useState('');
  const [selectedAgentId, setSelectedAgentId] = React.useState('');
  const [version, setVersion] = React.useState<AgentVersionRecord | null>(null);
  const [builderGraph, setBuilderGraph] = React.useState<AgentGraph>(() => defaultGraph());
  const [builderKey, setBuilderKey] = React.useState('empty');

  const [prompt, setPrompt] = React.useState('Summarize what AgentLab can do.');
  const [scenario, setScenario] = React.useState<Scenario>('simple_completion');
  const [selectedEvals, setSelectedEvals] = React.useState<string[]>([
    'non_empty_output',
    'latency_threshold',
  ]);

  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [activeRunLabel, setActiveRunLabel] = React.useState('');
  const [currentRun, setCurrentRun] = React.useState<Run | undefined>();
  const [currentEvents, setCurrentEvents] = React.useState<TraceEvent[]>([]);
  const [currentEvals, setCurrentEvals] = React.useState<EvalResult[]>([]);
  const [recentRuns, setRecentRuns] = React.useState<RunRecord[]>([]);
  const [compareResult, setCompareResult] = React.useState<CompareResult | null>(null);

  const [manualRating, setManualRating] = React.useState(4);
  const [manualPassed, setManualPassed] = React.useState(true);
  const [manualComment, setManualComment] = React.useState('Looks good.');

  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState('Loading workspace...');
  const [error, setError] = React.useState<string | null>(null);

  const stream = useRunStream({
    runId: activeRunId ?? '',
    enabled: activeRunId !== null,
    baseUrl: '/api',
  });
  const displayedEvents = activeRunId ? stream.events : currentEvents;

  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? null;
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId) ?? null;

  const loadProjects = React.useCallback(async () => {
    setError(null);
    const [projectList, providerList] = await Promise.all([
      api.listProjects(),
      api.listProviders().catch(() => DEFAULT_PROVIDERS),
    ]);
    setProjects(projectList);
    setProviders(providerList);
    setSelectedProjectId((current) => current || projectList[0]?.id || '');
    setNotice(projectList.length > 0 ? 'Workspace ready.' : 'No projects yet.');
  }, []);

  React.useEffect(() => {
    void loadProjects().catch((err) => {
      setError(messageFromError(err));
      setNotice('API unavailable.');
    });
  }, [loadProjects]);

  React.useEffect(() => {
    if (!selectedProjectId) {
      setAgents([]);
      setSelectedAgentId('');
      return;
    }
    void api
      .listAgents(selectedProjectId)
      .then((list) => {
        setAgents(list);
        setSelectedAgentId((current) =>
          list.some((agent) => agent.id === current) ? current : list[0]?.id || '',
        );
      })
      .catch((err) => setError(messageFromError(err)));
  }, [selectedProjectId]);

  React.useEffect(() => {
    const agent = agents.find((candidate) => candidate.id === selectedAgentId);
    if (!agent?.currentVersionId) {
      setVersion(null);
      setBuilderGraph(defaultGraph({ name: agent?.name ?? 'New Agent' }));
      setBuilderKey(agent?.id ?? 'empty');
      return;
    }
    void api
      .getVersion(agent.currentVersionId)
      .then((loaded) => {
        setVersion(loaded);
        setBuilderGraph(loaded.graph);
        setBuilderKey(loaded.id);
      })
      .catch((err) => setError(messageFromError(err)));
  }, [agents, selectedAgentId]);

  React.useEffect(() => {
    if (!activeRunId || stream.status !== 'closed') return;
    void finalizeRun(activeRunId, activeRunLabel, stream.events);
  }, [activeRunId, activeRunLabel, stream.status, stream.events]);

  const createProject = async (): Promise<void> => {
    setBusy(true);
    try {
      const project = await api.createProject({
        name: `Project ${projects.length + 1}`,
        description: 'Created from the local AgentLab UI.',
      });
      setProjects((prev) => [project, ...prev]);
      setSelectedProjectId(project.id);
      setView('dashboard');
      setNotice('Project created.');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const createAgent = async (): Promise<void> => {
    if (!selectedProjectId) return;
    setBusy(true);
    try {
      const agent = await api.createAgent(selectedProjectId, `Agent ${agents.length + 1}`);
      setAgents((prev) => [agent, ...prev]);
      setSelectedAgentId(agent.id);
      setView('builder');
      setNotice('Agent created.');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const saveGraph = async (graph: AgentGraph): Promise<AgentVersionRecord | null> => {
    if (!selectedAgent) {
      setError('Create or select an agent first.');
      return null;
    }
    setBusy(true);
    try {
      const saved = await api.saveVersion(selectedAgent.id, graph);
      setVersion(saved);
      setBuilderGraph(saved.graph);
      setBuilderKey(saved.id);
      setAgents((prev) =>
        prev.map((agent) =>
          agent.id === selectedAgent.id ? { ...agent, currentVersionId: saved.id } : agent,
        ),
      );
      setNotice(`Saved version ${saved.versionNumber}.`);
      return saved;
    } catch (err) {
      setError(messageFromError(err));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const runGraph = async (graph: AgentGraph): Promise<void> => {
    setCompareResult(null);
    const saved = await saveGraph(graph);
    if (!saved) return;
    setBusy(true);
    try {
      setCurrentRun(undefined);
      setCurrentEvents([]);
      setCurrentEvals([]);
      const input: RunInput = { prompt };
      if (scenario) input.scenario = scenario;
      const started = await api.startRun({
        agentVersionId: saved.id,
        input,
        evalKinds: selectedEvals,
      });
      setActiveRunId(started.runId);
      setActiveRunLabel(`${scenario} / ${new Date().toLocaleTimeString()}`);
      setNotice(`Run ${started.runId} started.`);
      setView('builder');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const finalizeRun = async (
    runId: string,
    label: string,
    fallbackEvents: TraceEvent[],
  ): Promise<void> => {
    try {
      const [run, events, evals] = await Promise.all([
        api.getRun(runId),
        api.listEvents(runId),
        api.listEvals(runId),
      ]);
      const record = { run, events: events.length > 0 ? events : fallbackEvents, evals, label };
      setCurrentRun(run);
      setCurrentEvents(record.events);
      setCurrentEvals(evals);
      setRecentRuns((prev) => [record, ...prev.filter((item) => item.run.id !== runId)].slice(0, 8));
      setNotice(`Run ${run.status}.`);
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setActiveRunId(null);
    }
  };

  const cancelRun = async (): Promise<void> => {
    if (!activeRunId) return;
    setBusy(true);
    try {
      await api.cancelRun(activeRunId);
      setNotice('Run canceling...');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const submitManualEval = async (): Promise<void> => {
    if (!currentRun) return;
    setBusy(true);
    try {
      const result = await api.submitManualEval(currentRun.id, {
        rating: manualRating,
        passed: manualPassed,
        comment: manualComment,
      });
      setCurrentEvals((prev) => [result, ...prev]);
      setRecentRuns((prev) =>
        prev.map((record) =>
          record.run.id === currentRun.id ? { ...record, evals: [result, ...record.evals] } : record,
        ),
      );
      setNotice('Manual eval saved.');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const compareLatestRuns = async (): Promise<void> => {
    if (recentRuns.length < 2) return;
    setBusy(true);
    try {
      const result = await api.compareRuns(recentRuns[1]!.run.id, recentRuns[0]!.run.id);
      setCompareResult(result);
      setNotice('Comparison ready.');
      setView('compare');
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleEval = (kind: string): void => {
    setSelectedEvals((prev) =>
      prev.includes(kind) ? prev.filter((item) => item !== kind) : [...prev, kind],
    );
  };

  return (
    <main className="app-frame">
      <Sidebar
        view={view}
        project={selectedProject}
        activeRunId={activeRunId}
        onView={setView}
        onCreateAgent={() => void createAgent()}
      />
      <section className="main-shell">
        <Topbar
          projects={projects}
          agents={agents}
          selectedProjectId={selectedProjectId}
          selectedAgentId={selectedAgentId}
          version={version}
          busy={busy}
          status={error ? 'error' : activeRunId ? stream.status : 'ready'}
          onProjectChange={setSelectedProjectId}
          onAgentChange={setSelectedAgentId}
          onRefresh={() => void loadProjects()}
          onCreateProject={() => void createProject()}
          onCreateAgent={() => void createAgent()}
        />

        {error && (
          <Card className="lab-panel error-panel">
            <div className="alert-row">
              <strong>{error}</strong>
              <Button variant="ghost" onClick={() => setError(null)}>Dismiss</Button>
            </div>
          </Card>
        )}

        <div className="content-surface">
          {view === 'dashboard' && (
            <DashboardView
              projects={projects}
              selectedProjectId={selectedProjectId}
              agents={agents}
              notice={notice}
              recentRuns={recentRuns}
              activeRunId={activeRunId}
              activeRunLabel={activeRunLabel}
              onCreateProject={() => void createProject()}
              onCreateAgent={() => void createAgent()}
              onOpenProject={(id) => {
                setSelectedProjectId(id);
                setView('builder');
              }}
              onOpenBuilder={() => setView('builder')}
              onOpenTraces={() => setView('traces')}
            />
          )}

          {view === 'builder' && (
            <div className="builder-view">
              <RunSetupPanel
                prompt={prompt}
                scenario={scenario}
                selectedEvals={selectedEvals}
                onPromptChange={setPrompt}
                onScenarioChange={setScenario}
                onToggleEval={toggleEval}
              />
              <AgentBuilder
                key={builderKey}
                initialGraph={builderGraph}
                onSave={(graph) => void saveGraph(graph)}
                onRun={(graph) => void runGraph(graph)}
                onCancelRun={() => void cancelRun()}
                onCompareRuns={() => void compareLatestRuns()}
                isRunning={busy || activeRunId !== null}
                run={currentRun}
                events={displayedEvents}
                providers={providers}
                canCompare={recentRuns.length >= 2}
                versionLabel={version ? `v${version.versionNumber}` : undefined}
              />
            </div>
          )}

          {view === 'traces' && (
            <TraceView
              run={currentRun}
              events={displayedEvents}
              evals={currentEvals}
              recentRuns={recentRuns}
              manualRating={manualRating}
              manualPassed={manualPassed}
              manualComment={manualComment}
              busy={busy}
              onManualRatingChange={setManualRating}
              onManualPassedChange={setManualPassed}
              onManualCommentChange={setManualComment}
              onSubmitManualEval={() => void submitManualEval()}
              onCompare={() => void compareLatestRuns()}
            />
          )}

          {view === 'compare' && (
            <CompareView
              compareResult={compareResult}
              recentRuns={recentRuns}
              busy={busy}
              onCompare={() => void compareLatestRuns()}
              onOpenBuilder={() => setView('builder')}
            />
          )}
        </div>
      </section>
    </main>
  );
}

function Sidebar({
  view,
  project,
  activeRunId,
  onView,
  onCreateAgent,
}: {
  view: AppView;
  project: ProjectRecord | null;
  activeRunId: string | null;
  onView: (view: AppView) => void;
  onCreateAgent: () => void;
}): JSX.Element {
  const nav = [
    { view: 'dashboard' as const, label: 'Projects', icon: LayoutDashboard },
    { view: 'builder' as const, label: 'Agents', icon: Bot },
    { view: 'traces' as const, label: 'Runs', icon: TerminalSquare },
    { view: 'compare' as const, label: 'Comparisons', icon: GitCompareArrows },
  ];
  return (
    <aside className="sidebar">
      <div className="brand-lockup">
        <span className="brand-mark">
          <FlaskConical size={18} />
        </span>
        <strong>AgentLab</strong>
      </div>
      <div className="sidebar-project">
        <span className="project-icon">
          <Rocket size={18} />
        </span>
        <div>
          <strong>{project?.name ?? 'No project'}</strong>
          <small>{project?.id.slice(-8) ?? 'create a lab'}</small>
        </div>
      </div>
      <Button variant="secondary" onClick={onCreateAgent} disabled={!project} className="sidebar-new-run">
        <Plus size={14} /> New Agent
      </Button>
      <nav className="sidebar-nav" aria-label="Primary">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.view}
              type="button"
              className={view === item.view ? 'active' : undefined}
              onClick={() => onView(item.view)}
            >
              <Icon size={15} />
              {item.label}
              {item.view === 'traces' && activeRunId && <span className="nav-live-dot" />}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-roadmap">
        <button type="button" disabled>
          <BarChart3 size={15} /> Experiments <span>soon</span>
        </button>
        <button type="button" disabled>
          <ShieldCheck size={15} /> Team <span>soon</span>
        </button>
        <button type="button" disabled>
          <Settings size={15} /> Settings
        </button>
      </div>
    </aside>
  );
}

function Topbar({
  projects,
  agents,
  selectedProjectId,
  selectedAgentId,
  version,
  busy,
  status,
  onProjectChange,
  onAgentChange,
  onRefresh,
  onCreateProject,
  onCreateAgent,
}: {
  projects: ProjectRecord[];
  agents: AgentRecord[];
  selectedProjectId: string;
  selectedAgentId: string;
  version: AgentVersionRecord | null;
  busy: boolean;
  status: string;
  onProjectChange: (id: string) => void;
  onAgentChange: (id: string) => void;
  onRefresh: () => void;
  onCreateProject: () => void;
  onCreateAgent: () => void;
}): JSX.Element {
  return (
    <header className="topbar">
      <div className="topbar-selectors">
        <label>
          Project
          <select value={selectedProjectId} onChange={(event) => onProjectChange(event.target.value)}>
            {projects.length === 0 && <option value="">No projects</option>}
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </label>
        <label>
          Agent
          <select value={selectedAgentId} onChange={(event) => onAgentChange(event.target.value)}>
            {agents.length === 0 && <option value="">No agents</option>}
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
        </label>
        <Badge tone={version ? 'accent' : 'neutral'}>{version ? `v${version.versionNumber}` : 'draft'}</Badge>
        <Badge tone={status === 'error' ? 'danger' : status === 'ready' ? 'success' : 'warning'}>{status}</Badge>
      </div>
      <div className="topbar-actions">
        <Button variant="secondary" onClick={onRefresh} disabled={busy}>
          <RefreshCw size={15} /> Refresh
        </Button>
        <Button variant="secondary" onClick={onCreateAgent} disabled={busy || !selectedProjectId}>
          <Plus size={15} /> New Agent
        </Button>
        <Button onClick={onCreateProject} disabled={busy}>
          <Plus size={15} /> New Project
        </Button>
        <button type="button" className="icon-button" aria-label="Notifications">
          <Bell size={16} />
        </button>
      </div>
    </header>
  );
}

function DashboardView({
  projects,
  selectedProjectId,
  agents,
  notice,
  recentRuns,
  activeRunId,
  activeRunLabel,
  onCreateProject,
  onCreateAgent,
  onOpenProject,
  onOpenBuilder,
  onOpenTraces,
}: {
  projects: ProjectRecord[];
  selectedProjectId: string;
  agents: AgentRecord[];
  notice: string;
  recentRuns: RunRecord[];
  activeRunId: string | null;
  activeRunLabel: string;
  onCreateProject: () => void;
  onCreateAgent: () => void;
  onOpenProject: (id: string) => void;
  onOpenBuilder: () => void;
  onOpenTraces: () => void;
}): JSX.Element {
  const [query, setQuery] = React.useState('');
  const filteredProjects = projects.filter((project) =>
    `${project.name} ${project.description ?? ''}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="dashboard-grid">
      <section className="dashboard-main">
        <div className="page-heading">
          <div>
            <h1>Projects Dashboard</h1>
            <p>{notice}</p>
          </div>
          <div className="button-row">
            <Button variant="secondary" onClick={onOpenBuilder}>
              <Bot size={15} /> Open Builder
            </Button>
            <Button onClick={onCreateProject}>
              <Plus size={15} /> New Project
            </Button>
          </div>
        </div>
        <Card className="lab-panel dashboard-controls">
          <label className="search-field">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects..."
            />
          </label>
          <div className="sort-control">
            <ListFilter size={15} />
            <span>Sort by:</span>
            <strong>Last Updated</strong>
          </div>
        </Card>
        {filteredProjects.length === 0 ? (
          <Card className="lab-panel empty-dashboard">
            <EmptyState
              title="Create your first lab."
              description="Build an agent, run it, and inspect every step."
              action={<Button onClick={onCreateProject}>New Project</Button>}
            />
          </Card>
        ) : (
          <div className="project-grid">
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                type="button"
                className={project.id === selectedProjectId ? 'project-tile selected' : 'project-tile'}
                onClick={() => onOpenProject(project.id)}
              >
                <span className="project-tile-icon">
                  <Bot size={17} />
                </span>
                <span className="project-tile-menu">⋮</span>
                <strong>{project.name}</strong>
                <small>ID: {project.id.slice(-8)}</small>
                <span className="project-tags">
                  <Badge>{project.id === selectedProjectId ? 'active' : 'lab'}</Badge>
                  <Badge>v1.0</Badge>
                </span>
                <span className="project-meta">
                  <span>
                    <small>Agents</small>
                    <strong>{project.id === selectedProjectId ? agents.length : 0}</strong>
                  </span>
                  <span>
                    <small>Updated</small>
                    <strong>{formatRelative(project.createdAt)}</strong>
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      <RecentActivityPanel
        recentRuns={recentRuns}
        activeRunId={activeRunId}
        activeRunLabel={activeRunLabel}
        onOpenTraces={onOpenTraces}
      />
      <Card className="lab-panel quick-actions">
        <h3>Quick Actions</h3>
        <Button onClick={onCreateAgent}>
          <Plus size={15} /> New Agent
        </Button>
        <Button variant="secondary" onClick={onOpenBuilder}>
          <Bot size={15} /> Open Builder
        </Button>
      </Card>
    </div>
  );
}

function RecentActivityPanel({
  recentRuns,
  activeRunId,
  activeRunLabel,
  onOpenTraces,
}: {
  recentRuns: RunRecord[];
  activeRunId: string | null;
  activeRunLabel: string;
  onOpenTraces: () => void;
}): JSX.Element {
  return (
    <Card
      className="lab-panel recent-activity"
      title={
        <span className="panel-title">
          <Activity size={15} />
          Recent Activity
        </span>
      }
    >
      <div className="activity-list">
        {activeRunId && (
          <ActivityItem
            status="running"
            label={activeRunLabel || activeRunId}
            meta="Just now"
            latency="streaming"
            cost="pending"
          />
        )}
        {recentRuns.length === 0 && !activeRunId ? (
          <p className="muted">Runs will appear here after the first execution.</p>
        ) : (
          recentRuns.slice(0, 4).map((record) => (
            <ActivityItem
              key={record.run.id}
              status={record.run.status}
              label={record.label}
              meta={record.run.completedAt ? formatRelative(record.run.completedAt) : 'recent'}
              latency={`${record.run.metrics.latencyMs}ms`}
              cost={`$${record.run.metrics.estimatedCostUsd.toFixed(4)}`}
            />
          ))
        )}
      </div>
      <Button size="sm" variant="ghost" onClick={onOpenTraces}>
        View All Logs
      </Button>
    </Card>
  );
}

function ActivityItem({
  status,
  label,
  meta,
  latency,
  cost,
}: {
  status: Run['status'] | 'running';
  label: string;
  meta: string;
  latency: string;
  cost: string;
}): JSX.Element {
  return (
    <div className={`activity-item activity-${status}`}>
      <div>
        <Badge tone={statusTone(status)}>{status}</Badge>
        <span>{meta}</span>
      </div>
      <p>{label}</p>
      <dl>
        <div>
          <dt>Latency</dt>
          <dd>{latency}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{cost}</dd>
        </div>
      </dl>
    </div>
  );
}

function RunSetupPanel({
  prompt,
  scenario,
  selectedEvals,
  onPromptChange,
  onScenarioChange,
  onToggleEval,
}: {
  prompt: string;
  scenario: Scenario;
  selectedEvals: string[];
  onPromptChange: (value: string) => void;
  onScenarioChange: (value: Scenario) => void;
  onToggleEval: (kind: string) => void;
}): JSX.Element {
  return (
    <Card
      className="lab-panel run-setup"
      title={
        <span className="panel-title">
          <Rocket size={15} />
          Run Setup
        </span>
      }
    >
      <label>
        Task Prompt
        <textarea value={prompt} onChange={(event) => onPromptChange(event.target.value)} rows={3} />
      </label>
      <div className="run-setup-grid">
        <label>
          Scenario
          <select value={scenario} onChange={(event) => onScenarioChange(event.target.value as Scenario)}>
            {SCENARIOS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <div>
          <span className="field-label">Evals</span>
          <div className="checks">
            {EVAL_KINDS.map((kind) => (
              <label key={kind} className="check-pill">
                <input
                  type="checkbox"
                  checked={selectedEvals.includes(kind)}
                  onChange={() => onToggleEval(kind)}
                />
                {kind}
              </label>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

function TraceView({
  run,
  events,
  evals,
  recentRuns,
  manualRating,
  manualPassed,
  manualComment,
  busy,
  onManualRatingChange,
  onManualPassedChange,
  onManualCommentChange,
  onSubmitManualEval,
  onCompare,
}: {
  run?: Run;
  events: TraceEvent[];
  evals: EvalResult[];
  recentRuns: RunRecord[];
  manualRating: number;
  manualPassed: boolean;
  manualComment: string;
  busy: boolean;
  onManualRatingChange: (value: number) => void;
  onManualPassedChange: (value: boolean) => void;
  onManualCommentChange: (value: string) => void;
  onSubmitManualEval: () => void;
  onCompare: () => void;
}): JSX.Element {
  return (
    <div className="trace-page-grid">
      <RunTraceDrawer run={run} events={events} title="Trace Workbench" />
      <Card className="lab-panel manual-eval-panel" title="Manual Eval">
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={manualPassed}
            onChange={(event) => onManualPassedChange(event.target.checked)}
          />
          Passed
        </label>
        <label>
          Rating
          <input
            type="number"
            min={1}
            max={5}
            value={manualRating}
            onChange={(event) => onManualRatingChange(Number(event.target.value))}
          />
        </label>
        <label>
          Comment
          <textarea
            value={manualComment}
            onChange={(event) => onManualCommentChange(event.target.value)}
            rows={3}
          />
        </label>
        <Button variant="secondary" disabled={!run || busy} onClick={onSubmitManualEval}>
          Save Eval
        </Button>
        <EvalList evals={evals} />
      </Card>
      <Card className="lab-panel run-history-panel" title="Run History">
        <RunList runs={recentRuns} />
        <Button variant="secondary" disabled={recentRuns.length < 2 || busy} onClick={onCompare}>
          <GitCompareArrows size={15} /> Compare Latest
        </Button>
      </Card>
    </div>
  );
}

function CompareView({
  compareResult,
  recentRuns,
  busy,
  onCompare,
  onOpenBuilder,
}: {
  compareResult: CompareResult | null;
  recentRuns: RunRecord[];
  busy: boolean;
  onCompare: () => void;
  onOpenBuilder: () => void;
}): JSX.Element {
  if (!compareResult) {
    return (
      <Card className="lab-panel compare-empty">
        <EmptyState
          title="Compare two runs."
          description="Run the same agent twice, then compare output, config, metrics, and trace behavior."
          action={
            <div className="button-row">
              <Button variant="secondary" onClick={onOpenBuilder}>
                Open Builder
              </Button>
              <Button disabled={recentRuns.length < 2 || busy} onClick={onCompare}>
                Compare Latest
              </Button>
            </div>
          }
        />
        <RunList runs={recentRuns} />
      </Card>
    );
  }
  return <RunComparePage result={compareResult} />;
}

function EvalList({ evals }: { evals: EvalResult[] }): JSX.Element {
  if (evals.length === 0) return <p className="muted">No evals recorded yet.</p>;
  return (
    <ul className="compact-list">
      {evals.map((item) => (
        <li key={item.id}>
          <Badge tone={item.passed === false ? 'danger' : 'success'}>{item.kind}</Badge>
          <span>{item.score ?? item.comment ?? 'recorded'}</span>
        </li>
      ))}
    </ul>
  );
}

function RunList({ runs }: { runs: RunRecord[] }): JSX.Element {
  if (runs.length === 0) return <p className="muted">Completed runs appear here.</p>;
  return (
    <ul className="compact-list">
      {runs.map((record) => (
        <li key={record.run.id}>
          <Activity size={14} />
          <span>{record.label}</span>
          <Badge tone={statusTone(record.run.status)}>{record.run.status}</Badge>
        </li>
      ))}
    </ul>
  );
}

function statusTone(status: Run['status'] | 'running'): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  if (status === 'completed') return 'success';
  if (status === 'failed' || status === 'canceled') return 'danger';
  if (status === 'running') return 'warning';
  return 'neutral';
}

function formatRelative(dateValue: string): string {
  const diffMs = Date.now() - new Date(dateValue).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'now';
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
