import OpenAI from 'openai';
import type {
  Message,
  ModelRequest,
  ModelResponse,
  ProviderAdapter,
  ToolCallRequest,
  ToolDescriptor,
} from '../types.js';
import { ProviderInvocationError, ProviderTimeoutError } from '../types.js';

interface OpenAIChatClient {
  chat: {
    completions: {
      create: (request: Record<string, unknown>) => Promise<OpenAIChatCompletion>;
    };
  };
}

interface OpenAIChatCompletion {
  choices?: Array<{
    message?: {
      role?: string;
      content?: unknown;
      tool_calls?: OpenAIToolCall[] | null;
    };
    finish_reason?: string | null;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
}

interface OpenAIToolCall {
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}

export interface OpenAIAdapterOptions {
  apiKey?: string;
  client?: OpenAIChatClient;
}

export function createOpenAIAdapter(options: OpenAIAdapterOptions = {}): ProviderAdapter {
  let client: OpenAIChatClient | null = options.client ?? null;

  function resolveClient(): OpenAIChatClient {
    if (client) return client;
    const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new ProviderInvocationError('OPENAI_API_KEY is not configured', 'openai');
    }
    client = new OpenAI({ apiKey }) as unknown as OpenAIChatClient;
    return client;
  }

  return {
    providerId: 'openai',
    async invoke(request: ModelRequest): Promise<ModelResponse> {
      try {
        const completion = await resolveClient().chat.completions.create(toOpenAIRequest(request));
        const choice = completion.choices?.[0];
        const message = choice?.message;
        if (!message) {
          throw new ProviderInvocationError('OpenAI returned no completion choices', 'openai');
        }
        const promptTokens = completion.usage?.prompt_tokens ?? 0;
        const completionTokens = completion.usage?.completion_tokens ?? 0;
        return {
          content: extractContent(message.content),
          toolCalls: extractToolCalls(message.tool_calls),
          usage: {
            promptTokens,
            completionTokens,
            totalTokens: completion.usage?.total_tokens ?? promptTokens + completionTokens,
          },
          finishReason: mapFinishReason(choice?.finish_reason),
        };
      } catch (error) {
        if (error instanceof ProviderInvocationError || error instanceof ProviderTimeoutError) {
          throw error;
        }
        if (isTimeoutError(error)) {
          throw new ProviderTimeoutError('openai', request.modelId);
        }
        throw new ProviderInvocationError(openAIErrorMessage(error), 'openai');
      }
    },
  };
}

export const openAIAdapter = createOpenAIAdapter();

function toOpenAIRequest(request: ModelRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: request.modelId,
    messages: request.messages.map(toOpenAIMessage),
    temperature: request.temperature,
    max_tokens: request.maxTokens,
  };
  const tools = request.tools?.map(toOpenAITool).filter(Boolean);
  if (tools && tools.length > 0) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }
  if (request.responseFormat === 'json') {
    body.response_format = { type: 'json_object' };
  }
  return body;
}

function toOpenAIMessage(message: Message): Record<string, unknown> {
  if (message.role === 'tool') {
    if (!message.toolCallId) {
      throw new ProviderInvocationError('Tool messages sent to OpenAI require toolCallId', 'openai');
    }
    return {
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: message.content,
    };
  }
  if (message.role === 'assistant') {
    const out: Record<string, unknown> = {
      role: 'assistant',
      content: message.content || null,
    };
    if (message.toolCalls && message.toolCalls.length > 0) {
      out.tool_calls = message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: {
          name: call.name,
          arguments: JSON.stringify(call.arguments),
        },
      }));
    }
    return out;
  }
  return {
    role: message.role,
    content: message.content,
  };
}

function toOpenAITool(tool: ToolDescriptor): Record<string, unknown> {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description ?? '',
      parameters: normalizeJsonSchema(tool.inputSchema),
    },
  };
}

function normalizeJsonSchema(input: unknown): Record<string, unknown> {
  if (isRecord(input)) return input;
  return {
    type: 'object',
    properties: {},
    additionalProperties: true,
  };
}

function extractContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (isRecord(part) && typeof part.text === 'string') return part.text;
        if (isRecord(part) && typeof part.refusal === 'string') return part.refusal;
        return '';
      })
      .join('');
  }
  return '';
}

function extractToolCalls(calls: OpenAIToolCall[] | null | undefined): ToolCallRequest[] {
  if (!Array.isArray(calls)) return [];
  return calls
    .filter((call) => call?.type === 'function' && call.function?.name)
    .map((call, index) => ({
      id: call.id ?? `call_openai_${index + 1}`,
      name: call.function?.name ?? '',
      arguments: parseToolArguments(call.function?.arguments),
    }));
}

function parseToolArguments(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (isRecord(parsed)) return parsed;
    return { value: parsed };
  } catch {
    return { _raw: raw };
  }
}

function mapFinishReason(reason: string | null | undefined): ModelResponse['finishReason'] {
  if (reason === 'tool_calls') return 'tool_calls';
  if (reason === 'length') return 'length';
  if (reason === 'stop') return 'stop';
  return 'error';
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)
  );
}

function openAIErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const maybeRequestId =
    isRecord(error) && typeof error.request_id === 'string' ? ` (request ${error.request_id})` : '';
  return `OpenAI request failed: ${error.message}${maybeRequestId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
