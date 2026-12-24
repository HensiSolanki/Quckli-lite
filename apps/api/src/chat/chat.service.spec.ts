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

const case2Inputs = {
  ...inputs,
  applicantType: 'couple' as const,
  dependants: 2,
  monthlyLoanRepayments: 650,
  loanBalances: 25000,
  creditCardLimits: 15000,
};

const currentCase2Results = [
  {
    lender: 'Lender A',
    expensesUsed: 6000,
    surplus: 5000,
    servicingLimit: 900000,
    dtiLimit: 935000,
    maxBorrowing: 935000,
    limitApplied: 'DTI' as const,
    monthlyRepayment: 5660.01,
  },
  {
    lender: 'Lender B',
    expensesUsed: 6000,
    surplus: 4900,
    servicingLimit: 926000,
    dtiLimit: 1095000,
    maxBorrowing: 926000,
    limitApplied: 'SERVICING' as const,
    monthlyRepayment: 5486.52,
  },
  {
    lender: 'Lender C',
    expensesUsed: 5100,
    surplus: 5200,
    servicingLimit: 940000,
    dtiLimit: 935000,
    maxBorrowing: 935000,
    limitApplied: 'DTI' as const,
    monthlyRepayment: 5781.3,
  },
];

const payoffResults = [
  { ...currentCase2Results[0], maxBorrowing: 960000, dtiLimit: 960000 },
  { ...currentCase2Results[1], maxBorrowing: 1007000 },
  { ...currentCase2Results[2], maxBorrowing: 960000, dtiLimit: 960000 },
];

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

  it('recalculates a payoff what-if when the model keeps the current loan amounts', async () => {
    calculator.calculate.mockImplementation(async (next: typeof case2Inputs) => ({
      results:
        next.monthlyLoanRepayments === 0 && next.loanBalances === 0
          ? payoffResults
          : currentCase2Results,
    }));
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{}',
          },
        ],
        usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
      })
      .mockResolvedValueOnce({
        content:
          'After the car loan is removed: Lender A: $935,000 (DTI). Lender B: $926,000 (SERVICING). Lender C: $935,000 (DTI).',
        toolCalls: [],
        usage: { promptTokens: 20, completionTokens: 8, totalTokens: 28 },
      })
      .mockResolvedValueOnce({
        content:
          'After the car loan is removed: Lender A: $935,000 (DTI). Lender B: $926,000 (SERVICING). Lender C: $935,000 (DTI).',
        toolCalls: [],
        usage: { promptTokens: 24, completionTokens: 8, totalTokens: 32 },
      });

    const response = await service.chat({
      inputs: case2Inputs,
      messages: [
        {
          role: 'user',
          content:
            'What if they paid off the car loan? The repayment is $650 a month and the balance is $25,000.',
        },
      ],
    });

    expect(calculator.calculate).toHaveBeenCalledWith({
      ...case2Inputs,
      monthlyLoanRepayments: 0,
      loanBalances: 0,
    });
    expect(response.toolResults.at(-1)?.inputs.monthlyLoanRepayments).toBe(0);
    expect(response.toolResults.at(-1)?.inputs.loanBalances).toBe(0);
    expect(response.reply).toContain('$960,000');
    expect(response.reply).toContain('$1,007,000');
  });

  it('corrects a card what-if that describes an increase as a decrease', async () => {
    const currentResults = [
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
    const droppedResults = [
      { ...currentResults[0], maxBorrowing: 597000, servicingLimit: 598000 },
    ];
    calculator.calculate.mockImplementation(async (next: typeof inputs) => ({
      results: next.creditCardLimits === 5000 ? droppedResults : currentResults,
    }));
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
        content:
          'The credit card limit reduction lowers the borrowing power. Lender A: $597,000 (SERVICING).',
        toolCalls: [],
        usage: { promptTokens: 20, completionTokens: 8, totalTokens: 28 },
      })
      .mockResolvedValueOnce({
        content:
          'The credit card limit reduction lowers the borrowing power. Lender A: $597,000 (SERVICING).',
        toolCalls: [],
        usage: { promptTokens: 24, completionTokens: 8, totalTokens: 32 },
      });

    const response = await service.chat({
      inputs,
      messages: [
        {
          role: 'user',
          content:
            'How much would the limit change if the credit card limit dropped to $5,000?',
        },
      ],
    });

    expect(response.reply).toMatch(/up \$18,000/);
    expect(response.reply).toContain('$597,000');
  });

  it('corrects a false highest-lender claim even when the reply also names the real winner', async () => {
    const ranked = [
      {
        lender: 'Lender A',
        expensesUsed: 2500,
        surplus: 8300,
        servicingLimit: 1000000,
        dtiLimit: 792000,
        maxBorrowing: 792000,
        limitApplied: 'DTI' as const,
        monthlyRepayment: 4794.36,
      },
      {
        lender: 'Lender B',
        expensesUsed: 2700,
        surplus: 8100,
        servicingLimit: 980000,
        dtiLimit: 924000,
        maxBorrowing: 924000,
        limitApplied: 'DTI' as const,
        monthlyRepayment: 5474.67,
      },
      {
        lender: 'Lender C',
        expensesUsed: 2400,
        surplus: 8400,
        servicingLimit: 1050000,
        dtiLimit: 792000,
        maxBorrowing: 792000,
        limitApplied: 'DTI' as const,
        monthlyRepayment: 4897.1,
      },
    ];
    calculator.calculate.mockResolvedValue({ results: ranked });
    const falseReply =
      'Lender C can borrow more. Lender A: $792,000 (DTI). Lender B: $924,000 (DTI). Lender C: $792,000 (DTI).';
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{}',
          },
        ],
        usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
      })
      .mockResolvedValueOnce({
        content: falseReply,
        toolCalls: [],
        usage: { promptTokens: 20, completionTokens: 8, totalTokens: 28 },
      })
      .mockResolvedValueOnce({
        content: falseReply,
        toolCalls: [],
        usage: { promptTokens: 24, completionTokens: 8, totalTokens: 32 },
      });

    const response = await service.chat({
      inputs: {
        ...inputs,
        netMonthlyIncome: 11000,
        grossAnnualIncome: 132000,
      },
      messages: [
        {
          role: 'user',
          content: 'Why can this client borrow more from Lender C?',
        },
      ],
    });

    expect(response.reply).toMatch(/Lender C is not the highest/);
    expect(response.reply).toContain('Lender B');
    expect(response.reply).toContain('$924,000');
  });

  it('asks for both loan amounts before quoting a payoff what-if', async () => {
    calculator.calculate.mockResolvedValue({ results: currentCase2Results });
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{}',
          },
        ],
        usage: { promptTokens: 10, completionTokens: 4, totalTokens: 14 },
      })
      .mockResolvedValueOnce({
        content:
          'After paying off the car loan: Lender A: $935,000 (DTI). Lender B: $926,000 (SERVICING). Lender C: $935,000 (DTI).',
        toolCalls: [],
        usage: { promptTokens: 20, completionTokens: 8, totalTokens: 28 },
      })
      .mockResolvedValueOnce({
        content:
          'After paying off the car loan: Lender A: $935,000 (DTI). Lender B: $926,000 (SERVICING). Lender C: $935,000 (DTI).',
        toolCalls: [],
        usage: { promptTokens: 24, completionTokens: 8, totalTokens: 32 },
      });

    const response = await service.chat({
      inputs: case2Inputs,
      messages: [
        {
          role: 'user',
          content: 'What if they paid off the car loan?',
        },
      ],
    });

    expect(response.reply).toMatch(/monthly repayment/i);
    expect(response.reply).toMatch(/balance/i);
    expect(response.reply).not.toContain('$935,000');
  });
});
