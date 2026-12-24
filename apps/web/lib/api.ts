import type {
  CalculateResponse,
  ChatMessage,
  ChatResponse,
  ChatToolResult,
  ClientInput,
  LenderResult,
  Scenario,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldMessages: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getApiUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
  return url || null;
}

function isLenderResult(value: unknown): value is LenderResult {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.lender === 'string' &&
    typeof row.expensesUsed === 'number' &&
    typeof row.surplus === 'number' &&
    typeof row.servicingLimit === 'number' &&
    typeof row.dtiLimit === 'number' &&
    typeof row.maxBorrowing === 'number' &&
    (row.limitApplied === 'SERVICING' || row.limitApplied === 'DTI') &&
    typeof row.monthlyRepayment === 'number'
  );
}

function isClientInput(value: unknown): value is ClientInput {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    (row.applicantType === 'single' || row.applicantType === 'couple') &&
    typeof row.dependants === 'number' &&
    typeof row.netMonthlyIncome === 'number' &&
    typeof row.grossAnnualIncome === 'number' &&
    typeof row.monthlyRentalIncome === 'number' &&
    typeof row.declaredMonthlyExpenses === 'number' &&
    typeof row.monthlyLoanRepayments === 'number' &&
    typeof row.loanBalances === 'number' &&
    typeof row.creditCardLimits === 'number' &&
    typeof row.loanTermYears === 'number'
  );
}

function isChatToolResult(value: unknown): value is ChatToolResult {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    row.name === 'calculate_borrowing_power' &&
    isClientInput(row.inputs) &&
    Array.isArray(row.results) &&
    row.results.every(isLenderResult)
  );
}

function isScenario(value: unknown): value is Scenario {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'string' &&
    typeof row.name === 'string' &&
    isClientInput(row.inputs) &&
    Array.isArray(row.results) &&
    row.results.every(isLenderResult) &&
    typeof row.createdAt === 'string' &&
    typeof row.updatedAt === 'string'
  );
}

function readMessages(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];
  const message = (body as { message?: unknown }).message;
  if (typeof message === 'string') return [message];
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

async function requestJson(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: unknown }> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new ApiError(
      'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
      0,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, init);
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'TimeoutError') {
      throw new ApiError(
        'The assistant took too long to respond. Try again. The calculator still works.',
        0,
      );
    }
    throw new ApiError(
      'Could not reach the calculator. Check that the API is running.',
      0,
    );
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const messages = readMessages(body);
    if (response.status === 400) {
      throw new ApiError(
        messages[0] ?? 'Some of the details are not valid.',
        400,
        messages,
      );
    }
    if (response.status === 404) {
      throw new ApiError(messages[0] ?? 'That scenario was not found.', 404, messages);
    }
    if (response.status === 429) {
      throw new ApiError(
        messages[0] ??
          'The assistant is rate limited. Try again later. The calculator still works.',
        429,
        messages,
      );
    }
    if (response.status === 503) {
      throw new ApiError(
        messages[0] ?? 'Lender rules are not available right now.',
        503,
        messages,
      );
    }
    if (response.status === 504) {
      throw new ApiError(
        messages[0] ??
          'The assistant took too long to respond. Try again. The calculator still works.',
        504,
        messages,
      );
    }
    throw new ApiError(
      messages[0] ?? 'The calculator could not complete this request.',
      response.status,
      messages,
    );
  }

  return { status: response.status, body };
}

export async function calculateBorrowing(
  input: ClientInput,
): Promise<CalculateResponse> {
  const { body, status } = await requestJson('/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results) || !results.every(isLenderResult)) {
    throw new ApiError('The calculator returned an unexpected response.', status);
  }

  return { results };
}

export async function sendChat(
  inputs: ClientInput,
  messages: ChatMessage[],
): Promise<ChatResponse> {
  const { body, status } = await requestJson('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs, messages }),
    signal: AbortSignal.timeout(35_000),
  });

  const reply = (body as { reply?: unknown } | null)?.reply;
  const toolResults = (body as { toolResults?: unknown } | null)?.toolResults;
  if (
    typeof reply !== 'string' ||
    !Array.isArray(toolResults) ||
    !toolResults.every(isChatToolResult)
  ) {
    throw new ApiError('The assistant returned an unexpected response.', status);
  }

  return { reply, toolResults };
}

export async function listScenarios(): Promise<Scenario[]> {
  const { body, status } = await requestJson('/scenarios');
  if (!Array.isArray(body) || !body.every(isScenario)) {
    throw new ApiError('The scenario list returned an unexpected response.', status);
  }
  return body;
}

export async function getScenario(id: string): Promise<Scenario> {
  const { body, status } = await requestJson(`/scenarios/${id}`);
  if (!isScenario(body)) {
    throw new ApiError('The scenario returned an unexpected response.', status);
  }
  return body;
}

export async function createScenario(
  name: string,
  inputs: ClientInput,
): Promise<Scenario> {
  const { body, status } = await requestJson('/scenarios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, inputs }),
  });
  if (!isScenario(body)) {
    throw new ApiError('The saved scenario returned an unexpected response.', status);
  }
  return body;
}

export async function updateScenario(
  id: string,
  payload: { name?: string; inputs?: ClientInput },
): Promise<Scenario> {
  const { body, status } = await requestJson(`/scenarios/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!isScenario(body)) {
    throw new ApiError('The updated scenario returned an unexpected response.', status);
  }
  return body;
}
