import { expect, type APIRequestContext, type Page } from '@playwright/test';

export interface BrowserDiagnostics {
  apiResponses: Array<{ method: string; status: number; path: string }>;
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  expectClean: () => void;
}

export function collectBrowserDiagnostics(page: Page): BrowserDiagnostics {
  const apiResponses: BrowserDiagnostics['apiResponses'] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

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

  return {
    apiResponses,
    consoleErrors,
    pageErrors,
    failedRequests,
    expectClean() {
      const badApiResponses = apiResponses.filter((response) => response.status >= 400);
      expect(badApiResponses, 'API responses should not fail').toEqual([]);
      expect(consoleErrors, 'browser console errors').toEqual([]);
      expect(pageErrors, 'page errors').toEqual([]);
      expect(failedRequests, 'failed browser requests').toEqual([]);
    },
  };
}

export async function apiJson<T = unknown>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`/api${path}`);
  expect(res.ok(), `API ${path} returned ${res.status()}`).toBe(true);
  return (await res.json()) as T;
}

export async function pollRun(
  request: APIRequestContext,
  runId: string,
  expectedStatus: string,
  timeoutMs = 20_000,
): Promise<Record<string, any>> {
  const deadline = Date.now() + timeoutMs;
  let last: Record<string, any> | undefined;
  while (Date.now() < deadline) {
    last = await apiJson<Record<string, any>>(request, `/runs/${runId}`);
    if (last.status === expectedStatus) return last;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Run ${runId} did not reach ${expectedStatus}; last status: ${last?.status}`);
}

export async function ensureRunButtonReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const run = [...document.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Run',
    );
    return Boolean(run && !run.disabled);
  });
}

export async function runScenario(
  page: Page,
  request: APIRequestContext,
  scenario: string,
  expectedStatus: 'completed' | 'failed' | 'canceled',
  expectedEvents: string[],
): Promise<{
  runId: string;
  run: Record<string, any>;
  events: Array<Record<string, any>>;
  eventTypes: string[];
  evals: Array<Record<string, any>>;
}> {
  await ensureRunButtonReady(page);
  await page.getByLabel('Scenario').selectOption(scenario);

  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/runs' && response.request().method() === 'POST';
  });
  await page.getByRole('button', { name: /^Run$/ }).click();
  const response = await responsePromise;
  expect(response.status(), `starting run for ${scenario}`).toBe(201);
  const { runId } = (await response.json()) as { runId: string };

  const terminalEvent =
    expectedStatus === 'completed'
      ? 'run.completed'
      : expectedStatus === 'failed'
        ? 'run.failed'
        : 'run.canceled';
  await page.locator(`[data-event-type="${terminalEvent}"]`).last().waitFor({ timeout: 20_000 });

  const run = await pollRun(request, runId, expectedStatus);
  const events = await apiJson<Array<Record<string, any>>>(request, `/runs/${runId}/events`);
  const eventTypes = events.map((event) => event.type as string);
  for (const eventType of expectedEvents) {
    expect(eventTypes, `${scenario} emitted ${eventType}`).toContain(eventType);
  }

  return {
    runId,
    run,
    events,
    eventTypes,
    evals: await apiJson<Array<Record<string, any>>>(request, `/runs/${runId}/evals`),
  };
}

export async function ensureEvalSelected(page: Page, kind: string): Promise<void> {
  const checkbox = page.locator('label.check-pill', { hasText: kind }).locator('input');
  if (!(await checkbox.isChecked())) await checkbox.check();
}

export async function createProjectAndAgent(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('AgentLab').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Projects Dashboard' })).toBeVisible();

  const createProject = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/projects' && response.request().method() === 'POST';
  });
  await page.locator('.topbar-actions').getByRole('button', { name: /New Project/ }).click();
  expect((await createProject).status()).toBe(201);

  const createAgent = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return /\/api\/projects\/[^/]+\/agents$/.test(url.pathname) && response.request().method() === 'POST';
  });
  await page.locator('.topbar-actions').getByRole('button', { name: /New Agent/ }).click();
  expect((await createAgent).status()).toBe(201);
  await expect(page.getByRole('button', { name: /Save Version/ })).toBeVisible();
}

export async function saveCurrentVersion(page: Page): Promise<void> {
  const saveVersion = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return /\/api\/agents\/[^/]+\/versions$/.test(url.pathname) && response.request().method() === 'POST';
  });
  await page.getByRole('button', { name: /Save/ }).first().click();
  expect((await saveVersion).status()).toBe(201);
  await expect(page.getByText(/^v\d+$/).first()).toBeVisible();
}

function apiPath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}
