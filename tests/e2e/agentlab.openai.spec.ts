import { expect, test } from '@playwright/test';
import {
  apiJson,
  collectBrowserDiagnostics,
  createProjectAndAgent,
  runScenario,
} from './helpers.js';

test.describe('AgentLab real OpenAI E2E', () => {
  test.skip(
    process.env.REAL_OPENAI_E2E !== '1' || !process.env.OPENAI_API_KEY,
    'Real OpenAI E2E is opt-in. Set REAL_OPENAI_E2E=1 and OPENAI_API_KEY to run it.',
  );

  test('runs a real OpenAI model through the builder and trace UI @real-openai', async ({ page, request }, testInfo) => {
    const diagnostics = collectBrowserDiagnostics(page);
    const expectedModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    await createProjectAndAgent(page);

    const providers = await apiJson<Array<{ id: string; models: string[]; configured?: boolean }>>(request, '/providers');
    const openai = providers.find((provider) => provider.id === 'openai');
    expect(openai).toBeTruthy();
    expect(openai?.configured).toBe(true);
    expect(openai?.models).toContain(expectedModel);

    await page.getByRole('button', { name: /^LLM LLM$/ }).dispatchEvent('click');
    const configPanel = page.locator('.config-panel').filter({ hasText: 'Configure: LLM' });
    await configPanel.getByLabel('Provider').selectOption('openai');
    await expect(configPanel.getByLabel('Model')).toHaveValue(expectedModel);
    await configPanel
      .getByLabel('System Prompt')
      .fill('You are a concise QA assistant for an AgentLab real-provider smoke test.');
    await page.getByLabel('Task Prompt').fill('Write one short sentence confirming this real OpenAI smoke test ran.');

    const result = await runScenario(page, request, 'simple_completion', 'completed', [
      'llm.requested',
      'llm.completed',
      'eval.started',
      'eval.completed',
      'run.completed',
    ]);

    expect(result.run.finalOutput?.trim().length).toBeGreaterThan(0);
    expect(result.run.finalOutput).not.toContain('Mock response to:');
    expect(result.run.metrics.promptTokens).toBeGreaterThan(0);
    expect(result.run.metrics.completionTokens).toBeGreaterThan(0);
    expect(result.run.metrics.totalTokens).toBeGreaterThan(0);
    expect(result.run.metrics.estimatedCostUsd).toBeGreaterThanOrEqual(0);
    expect(result.evals.some((evalResult) => evalResult.kind === 'non_empty_output')).toBe(true);
    await expect(page.getByLabel('Final output')).not.toContainText('Mock response to:');
    await expect(page.getByText('llm.completed').last()).toBeVisible();

    await testInfo.attach('real-openai-final-ui', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
    diagnostics.expectClean();
  });
});
