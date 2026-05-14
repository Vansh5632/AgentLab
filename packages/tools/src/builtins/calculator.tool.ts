import { z } from 'zod';
import type { ToolDefinition } from '../types.js';
import { ToolValidationError } from '../types.js';

const calculatorInputSchema = z.object({
  expression: z.string().min(1).max(200),
});

type CalculatorInput = z.infer<typeof calculatorInputSchema>;

const SAFE_EXPRESSION = /^[\s\d+\-*/().]+$/;

function evaluateSafeExpression(expr: string): number {
  if (!SAFE_EXPRESSION.test(expr)) {
    throw new ToolValidationError(
      'Calculator expression contains disallowed characters',
      'calculator',
      { expression: expr },
    );
  }
  // Tokenize then evaluate using shunting-yard so we never call eval/Function.
  const tokens: Array<{ type: 'num' | 'op' | 'lp' | 'rp'; value: string }> = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[\d.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[\d.]/.test(expr[j]!)) j++;
      tokens.push({ type: 'num', value: expr.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: ch === '(' ? 'lp' : 'rp', value: ch });
      i++;
      continue;
    }
    if ('+-*/'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new ToolValidationError(
      `Unrecognized character in expression: "${ch}"`,
      'calculator',
      { expression: expr },
    );
  }

  const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2 };
  const output: typeof tokens = [];
  const ops: typeof tokens = [];
  for (const tok of tokens) {
    if (tok.type === 'num') {
      output.push(tok);
    } else if (tok.type === 'op') {
      while (
        ops.length &&
        ops[ops.length - 1]!.type === 'op' &&
        PREC[ops[ops.length - 1]!.value]! >= PREC[tok.value]!
      ) {
        output.push(ops.pop()!);
      }
      ops.push(tok);
    } else if (tok.type === 'lp') {
      ops.push(tok);
    } else if (tok.type === 'rp') {
      while (ops.length && ops[ops.length - 1]!.type !== 'lp') output.push(ops.pop()!);
      if (!ops.length) {
        throw new ToolValidationError('Mismatched parentheses', 'calculator', {
          expression: expr,
        });
      }
      ops.pop();
    }
  }
  while (ops.length) {
    const tok = ops.pop()!;
    if (tok.type === 'lp' || tok.type === 'rp') {
      throw new ToolValidationError('Mismatched parentheses', 'calculator', {
        expression: expr,
      });
    }
    output.push(tok);
  }

  const stack: number[] = [];
  for (const tok of output) {
    if (tok.type === 'num') {
      const n = Number(tok.value);
      if (!Number.isFinite(n)) {
        throw new ToolValidationError(`Invalid number "${tok.value}"`, 'calculator', {});
      }
      stack.push(n);
    } else if (tok.type === 'op') {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) {
        throw new ToolValidationError('Malformed expression', 'calculator', {
          expression: expr,
        });
      }
      switch (tok.value) {
        case '+':
          stack.push(a + b);
          break;
        case '-':
          stack.push(a - b);
          break;
        case '*':
          stack.push(a * b);
          break;
        case '/':
          if (b === 0) {
            throw new ToolValidationError('Division by zero', 'calculator', {
              expression: expr,
            });
          }
          stack.push(a / b);
          break;
      }
    }
  }
  if (stack.length !== 1) {
    throw new ToolValidationError('Malformed expression', 'calculator', { expression: expr });
  }
  return stack[0]!;
}

export interface CalculatorOutput {
  expression: string;
  result: number;
  [key: string]: unknown;
}

export const calculatorTool: ToolDefinition<CalculatorInput, CalculatorOutput> = {
  id: 'calculator',
  description: 'Evaluates a basic arithmetic expression with + - * / and parentheses.',
  inputSchema: calculatorInputSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      expression: {
        type: 'string',
        minLength: 1,
        maxLength: 200,
        description: 'A basic arithmetic expression using numbers, +, -, *, /, and parentheses.',
      },
    },
    required: ['expression'],
    additionalProperties: false,
  },
  execute(input) {
    const result = evaluateSafeExpression(input.expression);
    return { expression: input.expression, result };
  },
};
