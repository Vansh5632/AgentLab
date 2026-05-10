import { describe, expect, it } from 'vitest';
import { calculatorTool, getTool, hasTool, ToolValidationError, validateToolInput } from '../src/index.js';

describe('calculator tool', () => {
  it('handles + - * /', async () => {
    const out = await calculatorTool.execute({ expression: '2 + 3 * 4 - 1' });
    expect(out.result).toBe(13);
  });

  it('handles parentheses and division', async () => {
    const out = await calculatorTool.execute({ expression: '(10 - 2) / 4' });
    expect(out.result).toBe(2);
  });

  it('rejects malformed input via input schema', () => {
    expect(() => validateToolInput(calculatorTool, { expression: '' })).toThrowError(
      ToolValidationError,
    );
  });

  it('rejects unsafe characters', () => {
    expect(() => calculatorTool.execute({ expression: '2; process.exit()' })).toThrowError(
      ToolValidationError,
    );
  });

  it('rejects division by zero', () => {
    expect(() => calculatorTool.execute({ expression: '4 / 0' })).toThrowError(/Division by zero/);
  });

  it('is reachable via the registry', () => {
    expect(hasTool('calculator')).toBe(true);
    expect(getTool('calculator').id).toBe('calculator');
  });
});
