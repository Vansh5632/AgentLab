import { expect, test } from '@playwright/test';
import {
  apiJson,
  collectBrowserDiagnostics,
  createProjectAndAgent,
  ensureEvalSelected,
  runScenario,
  saveCurrentVersion,
} from './helpers.js';

test.describe('AgentLab mock E2E', () => {
  test('full MVP loop stays deterministic with the mock provider @mock', async ({ page, request }, testInfo) => {
    const diagnostics = collectBrowserDiagnostics(page);

    await createProjectAndAgent(page);
    const hasOverlay = await page.evaluate(() =>
      Boolean(document.querySelector('vite-error-overlay, .vite-error-overlay, [data-nextjs-dialog]')),
    );
    expect(hasOverlay, 'framework error overlay should not be visible').toBe(false);
    expect((await page.locator('body').innerText()).trim().length, 'page body should not be blank').toBeGreaterThan(0);

    const providers = await apiJson<Array<{ id: string }>>(request, '/providers');
    expect(providers.some((provider) => provider.id === 'mock')).toBe(true);

    const projectOptionsBefore = await page.getByLabel('Project').locator('option').count();
    await page.getByRole('button', { name: /Refresh/ }).click();
    await page.waitForResponse((response) => new URL(response.url()).pathname === '/api/projects');
    await expect(page.getByLabel('Project').locator('option')).toHaveCount(projectOptionsBefore);

    await saveCurrentVersion(page);

    await page.locator('section[aria-label="Context"]').getByRole('button', { name: /Memory/ }).click();
    await expect(page.getByRole('button', { name: /^Memory Memory$/ })).toBeVisible();
    await expect(page.getByText('Configure: Memory')).toBeVisible();
    await page.locator('section[aria-label="Capabilities"]').getByRole('button', { name: /Tool/ }).click();
    await expect(page.getByRole('button', { name: /^Tool Tool$/ })).toBeVisible();
    await expect(page.getByText('Configure: Tool')).toBeVisible();
    await expect(page.locator('section[aria-label="Future"]').getByRole('button', { name: /Router/ })).toBeDisabled();
    await expect(page.locator('section[aria-label="Future"]').getByRole('button', { name: /Evaluator/ })).toBeDisabled();

    await page.getByLabel('Task Prompt').fill('Summarize what AgentLab can do for a QA smoke test.');
    const simple = await runScenario(page, request, 'simple_completion', 'completed', [
      'memory.read',
      'memory.write',
      'eval.started',
      'eval.completed',
      'run.completed',
    ]);
    expect(simple.run.finalOutput).toContain('Mock response to:');
    expect(simple.evals.some((evalResult) => evalResult.kind === 'non_empty_output')).toBe(true);
    expect(simple.evals.some((evalResult) => evalResult.kind === 'latency_threshold')).toBe(true);
    await expect(page.getByLabel('Final output')).toContainText('Mock response to:');

    const tool = await runScenario(page, request, 'tool_call_requested', 'completed', [
      'tool.requested',
      'tool.completed',
      'run.completed',
    ]);
    expect(tool.eventTypes).toContain('llm.completed');

    await ensureEvalSelected(page, 'json_schema_match');
    await ensureEvalSelected(page, 'required_terms');
    await ensureEvalSelected(page, 'cost_threshold');
    const invalidJson = await runScenario(page, request, 'invalid_json', 'completed', [
      'eval.started',
      'eval.completed',
      'run.completed',
    ]);
    expect(
      invalidJson.evals.some(
        (evalResult) => evalResult.kind === 'json_schema_match' && evalResult.passed === false,
      ),
    ).toBe(true);
    expect(invalidJson.evals.length).toBeGreaterThanOrEqual(5);

    const highToken = await runScenario(page, request, 'high_token_usage', 'completed', ['run.completed']);
    expect(highToken.run.metrics.totalTokens).toBeGreaterThan(simple.run.metrics.totalTokens);

    const emptyOutput = await runScenario(page, request, 'empty_output', 'completed', ['run.completed']);
    expect(emptyOutput.run.finalOutput).toBe('');

    const timeout = await runScenario(page, request, 'provider_timeout', 'failed', ['run.failed']);
    expect(timeout.run.failureReason).toBeTruthy();
    await expect(page.getByText('Run failed')).toBeVisible();

    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Runs' }).click();
    await page.getByLabel('Rating').fill('5');
    await page.getByLabel('Comment').fill('Playwright manual eval passed.');
    const [manualEval] = await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return /\/api\/runs\/[^/]+\/evals\/manual$/.test(url.pathname) && response.request().method() === 'POST';
      }),
      page.getByRole('button', { name: /^Save Eval$/ }).click(),
    ]);
    expect(manualEval.status()).toBe(201);
    await expect(page.getByText('manual_rating')).toBeVisible();

    const [compare] = await Promise.all([
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === '/api/compare/runs' && response.request().method() === 'GET';
      }),
      page.getByRole('button', { name: /Compare Latest/ }).click(),
    ]);
    expect(compare.status()).toBe(200);
    await expect(page.getByRole('heading', { name: /Compare:/ })).toBeVisible();
    await expect(page.getByText('Metric deltas')).toBeVisible();

    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Agents' }).click();
    await checkDuplicateCoreNode(page, 'Input');
    await checkDuplicateCoreNode(page, 'LLM');
    await checkDuplicateCoreNode(page, 'Output');

    await testInfo.attach('mock-final-ui', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
    diagnostics.expectClean();
  });
});

async function checkDuplicateCoreNode(page: import('@playwright/test').Page, label: string): Promise<void> {
  await page.locator('section[aria-label="Core"]').getByRole('button', { name: new RegExp(label) }).click();
  await expect(page.getByText('DUPLICATE_REQUIRED_NODE')).toBeVisible();
  await expect(page.getByRole('button', { name: /Save/ }).first()).toBeDisabled();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText('AgentLab').first()).toBeVisible();
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Agents' }).click();
}
