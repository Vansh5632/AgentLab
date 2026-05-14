import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = process.env.AGENTLAB_WEB_URL ?? 'http://localhost:5173';
const apiUrl = process.env.AGENTLAB_API_URL ?? `${baseUrl}/api`;
const chromePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const headed = process.env.PLAYWRIGHT_HEADED === '1' || Boolean(process.env.DISPLAY);

const checks = [];
const apiResponses = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function pass(name, details = '') {
  checks.push({ name, details });
  console.log(`PASS ${name}${details ? ` - ${details}` : ''}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function apiPath(url) {
  const parsed = new URL(url);
  return `${parsed.pathname}${parsed.search}`;
}

async function apiJson(path) {
  const res = await fetch(`${apiUrl}${path}`);
  assert(res.ok, `API ${path} returned ${res.status}`);
  return res.json();
}

async function pollRun(runId, expectedStatus) {
  const deadline = Date.now() + 15_000;
  let last;
  while (Date.now() < deadline) {
    last = await apiJson(`/runs/${runId}`);
    if (last.status === expectedStatus) return last;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Run ${runId} did not reach ${expectedStatus}; last status: ${last?.status}`);
}

async function ensureRunButtonReady(page) {
  await page.waitForFunction(() => {
    const run = [...document.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Run',
    );
    return Boolean(run && !run.disabled);
  });
}

async function runScenario(page, scenario, expectedStatus, expectedEvents) {
  await ensureRunButtonReady(page);
  await page.getByLabel('Scenario').selectOption(scenario);

  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/runs' && response.request().method() === 'POST';
  });
  await page.getByRole('button', { name: /^Run$/ }).click();
  const response = await responsePromise;
  assert(response.status() === 201, `starting run for ${scenario} returned ${response.status()}`);
  const { runId } = await response.json();

  const terminalEvent =
    expectedStatus === 'completed'
      ? 'run.completed'
      : expectedStatus === 'failed'
        ? 'run.failed'
        : 'run.canceled';
  await page.locator(`[data-event-type="${terminalEvent}"]`).last().waitFor({ timeout: 15_000 });

  const run = await pollRun(runId, expectedStatus);
  const events = await apiJson(`/runs/${runId}/events`);
  const eventTypes = events.map((event) => event.type);
  for (const eventType of expectedEvents) {
    assert(eventTypes.includes(eventType), `${scenario} did not emit ${eventType}`);
  }

  pass(`scenario ${scenario}`, `${expectedStatus}; events: ${expectedEvents.join(', ')}`);
  return { runId, run, events, eventTypes, evals: await apiJson(`/runs/${runId}/evals`) };
}

async function ensureEvalSelected(page, kind) {
  const checkbox = page.locator('label.check-pill', { hasText: kind }).locator('input');
  if (!(await checkbox.isChecked())) await checkbox.check();
}

async function checkDuplicateCoreNode(page, label) {
  await page.locator('section[aria-label="Core"]').getByRole('button', { name: new RegExp(label) }).click();
  await page.getByText('DUPLICATE_REQUIRED_NODE').waitFor();
  assert(await page.getByRole('button', { name: 'Save Version' }).isDisabled(), `${label} duplicate should disable save`);
  pass(`duplicate ${label} validation`, 'Save Version disabled with validation error');
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'AgentLab' }).waitFor();
}

async function main() {
  const browser = await chromium.launch({
    channel: chromePath ? undefined : 'chrome',
    executablePath: chromePath,
    headless: !headed,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await context.newPage();

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.method()} ${apiPath(request.url())}: ${request.failure()?.errorText}`);
  });
  page.on('response', (response) => {
    if (response.url().includes('/api/')) {
      apiResponses.push({
        method: response.request().method(),
        status: response.status(),
        path: apiPath(response.url()),
      });
    }
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'AgentLab' }).waitFor();
    const hasOverlay = await page.evaluate(() =>
      Boolean(document.querySelector('vite-error-overlay, .vite-error-overlay, [data-nextjs-dialog]')),
    );
    assert(!hasOverlay, 'framework error overlay is visible');
    assert((await page.locator('body').innerText()).trim().length > 0, 'page body is blank');
    pass('initial render', 'AgentLab shell loaded without a framework overlay');

    const providers = await apiJson('/providers');
    assert(providers.some((provider) => provider.id === 'mock'), 'mock provider metadata is missing');
    pass('backend providers endpoint', 'mock provider available');

    const projectOptionsBefore = await page.getByLabel('Project').locator('option').count();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.waitForResponse((response) => new URL(response.url()).pathname === '/api/projects');
    assert(await page.getByLabel('Project').locator('option').count() >= projectOptionsBefore, 'refresh lost projects');
    pass('workspace refresh', 'projects reload through API');

    const createProject = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/projects' && response.request().method() === 'POST';
    });
    await page.getByRole('button', { name: 'Project' }).click();
    assert((await createProject).status() === 201, 'project create did not return 201');
    await page.waitForFunction(() => document.querySelectorAll('label select')[1]?.options.length === 0);
    pass('create project', 'new project selected');

    const createAgent = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return /\/api\/projects\/[^/]+\/agents$/.test(url.pathname) && response.request().method() === 'POST';
    });
    await page.getByRole('button', { name: 'Agent' }).click();
    assert((await createAgent).status() === 201, 'agent create did not return 201');
    await page.waitForFunction(() => document.querySelectorAll('label select')[1]?.options.length > 0);
    pass('create agent', 'new agent selected');

    const saveVersion = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return /\/api\/agents\/[^/]+\/versions$/.test(url.pathname) && response.request().method() === 'POST';
    });
    await page.getByRole('button', { name: 'Save Version' }).click();
    assert((await saveVersion).status() === 201, 'save version did not return 201');
    await page.getByText(/^v\d+$/).waitFor();
    pass('save graph version', 'version badge updated');

    await page.locator('section[aria-label="Context"]').getByRole('button', { name: /Memory/ }).click();
    await page.getByText('strategy: buffer_window').waitFor();
    await page.locator('section[aria-label="Capabilities"]').getByRole('button', { name: /Tool/ }).click();
    await page.getByText('tool: calculator').waitFor();
    await page.getByRole('button', { name: /^Tool node Tool$/ }).last().click();
    await page.getByText('Configure: Tool').waitFor();
    assert(await page.locator('section[aria-label="Future"]').getByRole('button', { name: /Router/ }).isDisabled(), 'Router should be disabled');
    assert(await page.locator('section[aria-label="Future"]').getByRole('button', { name: /Evaluator/ }).isDisabled(), 'Evaluator should be disabled');
    pass('node palette and configuration', 'memory/tool add, config panel opens, future nodes disabled');

    await page.getByLabel('Prompt').fill('Summarize what AgentLab can do for a QA smoke test.');
    const simple = await runScenario(page, 'simple_completion', 'completed', [
      'memory.read',
      'memory.write',
      'eval.started',
      'eval.completed',
      'run.completed',
    ]);
    assert(simple.run.finalOutput?.includes('Mock response to:'), 'simple run output is missing mock response');
    assert(simple.evals.some((evalResult) => evalResult.kind === 'non_empty_output'), 'non_empty_output eval missing');
    assert(simple.evals.some((evalResult) => evalResult.kind === 'latency_threshold'), 'latency_threshold eval missing');
    pass('run results panel', 'output, metrics, trace, and default evals rendered');

    const tool = await runScenario(page, 'tool_call_requested', 'completed', [
      'tool.requested',
      'tool.completed',
      'run.completed',
    ]);
    assert(tool.eventTypes.includes('llm.completed'), 'tool run did not complete LLM call');

    await ensureEvalSelected(page, 'json_schema_match');
    await ensureEvalSelected(page, 'required_terms');
    await ensureEvalSelected(page, 'cost_threshold');
    const invalidJson = await runScenario(page, 'invalid_json', 'completed', [
      'eval.started',
      'eval.completed',
      'run.completed',
    ]);
    assert(
      invalidJson.evals.some((evalResult) => evalResult.kind === 'json_schema_match' && evalResult.passed === false),
      'invalid_json should record a failed json_schema_match eval',
    );
    assert(invalidJson.evals.length >= 5, 'all selected deterministic evals were not recorded');
    pass('eval toggles', 'all deterministic eval kinds recorded');

    const highToken = await runScenario(page, 'high_token_usage', 'completed', ['run.completed']);
    assert(highToken.run.metrics.totalTokens > simple.run.metrics.totalTokens, 'high token run did not increase total tokens');
    pass('metrics variation', 'high_token_usage increases token metrics');

    const emptyOutput = await runScenario(page, 'empty_output', 'completed', ['run.completed']);
    assert(emptyOutput.run.finalOutput === '', 'empty_output did not produce an empty final output');
    pass('empty output scenario', 'completed with empty final output');

    const timeout = await runScenario(page, 'provider_timeout', 'failed', ['run.failed']);
    assert(timeout.run.failureReason, 'provider_timeout run did not record a failure reason');
    pass('failure scenario', timeout.run.failureReason);

    await page.getByLabel('Manual rating').fill('5');
    const manualComment = page.locator('textarea').nth(1);
    await manualComment.fill('Playwright manual eval passed.');
    const manualEvalPanel = page
      .locator('div[role="region"]')
      .filter({ has: page.getByRole('heading', { name: 'Manual Eval' }) });
    const [manualEval] = await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return /\/api\/runs\/[^/]+\/evals\/manual$/.test(url.pathname) && response.request().method() === 'POST';
      }),
      manualEvalPanel.getByRole('button', { name: /^Save$/ }).click(),
    ]);
    assert(manualEval.status() === 201, 'manual eval did not return 201');
    await page.getByText('manual_rating').waitFor();
    pass('manual eval', 'manual rating persisted and rendered');

    const [compare] = await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === '/api/compare/runs' && response.request().method() === 'GET';
      }),
      page.getByRole('button', { name: /^Compare$/ }).click(),
    ]);
    assert(compare.status() === 200, 'compare endpoint did not return 200');
    await page.getByText('Compare runs').waitFor();
    await page.getByText('Metric deltas').waitFor();
    pass('compare runs', 'comparison panel and metric deltas rendered');

    await checkDuplicateCoreNode(page, 'Input');
    await checkDuplicateCoreNode(page, 'LLM');
    await checkDuplicateCoreNode(page, 'Output');

    const badApiResponses = apiResponses.filter((response) => response.status >= 400);
    assert(badApiResponses.length === 0, `API returned errors: ${JSON.stringify(badApiResponses, null, 2)}`);
    assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join('\n')}`);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join('\n')}`);
    assert(failedRequests.length === 0, `Failed requests: ${failedRequests.join('\n')}`);

    await mkdir('test-results', { recursive: true });
    await page.screenshot({ path: 'test-results/agentlab-smoke.png', fullPage: true });

    const uniqueApiResponses = [
      ...new Map(apiResponses.map((response) => [`${response.method} ${response.path} ${response.status}`, response])).values(),
    ];
    console.log('\nAPI responses observed:');
    for (const response of uniqueApiResponses) {
      console.log(`${response.status} ${response.method} ${response.path}`);
    }
    console.log(`\nAll ${checks.length} Playwright smoke checks passed.`);
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
