import {
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import OpenAI, {
  APIConnectionTimeoutError,
  APIUserAbortError,
  AuthenticationError,
} from 'openai';
import type {
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';

export interface LlmToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface LlmUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LlmCompletion {
  content: string | null;
  toolCalls: LlmToolCall[];
  usage: LlmUsage;
}

export interface LlmCompleteInput {
  messages: ChatCompletionMessageParam[];
  tools: ChatCompletionTool[];
  timeoutMs: number;
}

const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

type GroqChatParams = ChatCompletionCreateParamsNonStreaming & {
  include_reasoning?: boolean;
};

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  isConfigured(): boolean {
    return Boolean(process.env.GROQ_API_KEY?.trim());
  }

  model(): string {
    return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  }

  timeoutMs(): number {
    const raw = Number(process.env.CHAT_TIMEOUT_MS ?? 25_000);
    return Number.isFinite(raw) && raw > 0 ? raw : 25_000;
  }

  async complete(input: LlmCompleteInput): Promise<LlmCompletion> {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'The assistant is not configured. The calculator still works.',
      );
    }

    const client = new OpenAI({
      apiKey,
      baseURL: process.env.GROQ_BASE_URL?.trim() || DEFAULT_GROQ_BASE_URL,
      timeout: input.timeoutMs,
      maxRetries: 0,
    });

    try {
      const params: GroqChatParams = {
        model: this.model(),
        messages: input.messages,
        tools: input.tools,
        tool_choice: 'auto',
        include_reasoning: false,
        reasoning_effort: 'medium',
        max_completion_tokens: 2048,
      };
      const completion = await client.chat.completions.create(params, {
        timeout: input.timeoutMs,
      });

      const choice = completion.choices[0]?.message;
      const toolCalls: LlmToolCall[] = [];
      for (const call of choice?.tool_calls ?? []) {
        if (call.type !== 'function') continue;
        toolCalls.push({
          id: call.id,
          name: call.function.name,
          arguments: call.function.arguments,
        });
      }

      return {
        content: textFromContent(choice?.content),
        toolCalls,
        usage: {
          promptTokens: completion.usage?.prompt_tokens ?? 0,
          completionTokens: completion.usage?.completion_tokens ?? 0,
          totalTokens: completion.usage?.total_tokens ?? 0,
        },
      };
    } catch (error) {
      this.logger.warn({
        message: 'LLM request failed',
        errorName: error instanceof Error ? error.name : 'unknown',
        status:
          error && typeof error === 'object' && 'status' in error
            ? (error as { status?: number }).status
            : undefined,
      });

      if (
        error instanceof APIConnectionTimeoutError ||
        error instanceof APIUserAbortError
      ) {
        throw new GatewayTimeoutException(
          'The assistant took too long to respond. Try again. The calculator still works.',
        );
      }
      if (error instanceof AuthenticationError) {
        throw new ServiceUnavailableException(
          'The assistant is not configured. The calculator still works.',
        );
      }
      throw new ServiceUnavailableException(
        'The assistant is unavailable right now. The calculator still works.',
      );
    }
  }
}

function textFromContent(content: unknown): string | null {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return null;
  const text = content
    .map((part) =>
      part &&
      typeof part === 'object' &&
      'type' in part &&
      part.type === 'text' &&
      'text' in part &&
      typeof part.text === 'string'
        ? part.text
        : '',
    )
    .join('');
  return text || null;
}
