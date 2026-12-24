import { BadRequestException } from '@nestjs/common';
import { CalculatorService } from '../calculator/calculator.service';
import { ChatService } from './chat.service';
import type { ChatDto } from './chat.dto';
import { LlmService } from './llm.service';

const inputs = {
  applicantType: 'single' as const,
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130000,
  monthlyRentalIncome: 0,
  declaredMonthlyExpenses: 2200,
  monthlyLoanRepayments: 0,
  loanBalances: 0,
  creditCardLimits: 10000,
  loanTermYears: 30,
};

const results = [
  {
    lender: 'Lender A',
    expensesUsed: 2500,
    surplus: 4700,
    servicingLimit: 580000,
    dtiLimit: 780000,
    maxBorrowing: 579000,
    limitApplied: 'SERVICING' as const,
    monthlyRepayment: 3504.97,
  },
];

const body: ChatDto = {
  inputs,
  messages: [{ role: 'user', content: 'What if the card limit dropped to 5000?' }],
};

describe('ChatService', () => {
  const calculator = {
    calculate: jest.fn(),
  };
  const llm = {
    isConfigured: jest.fn(() => true),
    timeoutMs: jest.fn(() => 25_000),
    complete: jest.fn(),
  };

  const service = new ChatService(
    calculator as unknown as CalculatorService,
    llm as unknown as LlmService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    llm.isConfigured.mockReturnValue(true);
    llm.timeoutMs.mockReturnValue(25_000);
    calculator.calculate.mockResolvedValue({ results });
  });

  it('returns a clear error when the assistant is not configured', async () => {
    llm.isConfigured.mockReturnValue(false);
    await expect(service.chat(body)).rejects.toMatchObject({
      message: 'The assistant is not configured. The calculator still works.',
    });
  });

  it('rejects a conversation that does not end with a user message', async () => {
    await expect(
      service.chat({
        inputs,
        messages: [{ role: 'assistant', content: 'Hello' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('merges tool overrides onto the current inputs and returns tool results', async () => {
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{"creditCardLimits":5000}',
          },
        ],
        usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
      })
      .mockResolvedValueOnce({
        content: 'Lender A: $600,000 (SERVICING).',
        toolCalls: [],
        usage: { promptTokens: 20, completionTokens: 8, totalTokens: 28 },
      });

    const response = await service.chat(body);

    expect(calculator.calculate).toHaveBeenCalledWith({
      ...inputs,
      creditCardLimits: 5000,
    });
    expect(response.reply).toContain('Lender A');
    expect(response.toolResults).toEqual([
      {
        name: 'calculate_borrowing_power',
        inputs: { ...inputs, creditCardLimits: 5000 },
        results,
      },
    ]);
  });

  it('does not calculate when a tool override fails validation', async () => {
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{"loanTermYears":0}',
          },
        ],
        usage: { promptTokens: 8, completionTokens: 3, totalTokens: 11 },
      })
      .mockResolvedValueOnce({
        content: 'The loan term must be between 1 and 40 years.',
        toolCalls: [],
        usage: { promptTokens: 12, completionTokens: 6, totalTokens: 18 },
      });

    const response = await service.chat(body);

    expect(calculator.calculate).not.toHaveBeenCalled();
    expect(response.toolResults).toEqual([]);
    expect(response.reply).toMatch(/loan term/i);
  });
});
