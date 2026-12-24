import type { CalculateResponse, ClientInput, LenderResult } from './types';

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

function readMessages(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];
  const message = (body as { message?: unknown }).message;
  if (typeof message === 'string') return [message];
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

export async function calculateBorrowing(
  input: ClientInput,
): Promise<CalculateResponse> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new ApiError(
      'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
      0,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${apiUrl}/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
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
        messages[0] ?? 'Some of the client details are not valid.',
        400,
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
    throw new ApiError(
      messages[0] ?? 'The calculator could not complete this request.',
      response.status,
      messages,
    );
  }

  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results) || !results.every(isLenderResult)) {
    throw new ApiError('The calculator returned an unexpected response.', response.status);
  }

  return { results };
}
