export const PROMPT_VERSION = 'borrowing-chat-v5';

export const MAX_TOOL_ROUNDS = 3;

export const CALCULATE_TOOL_NAME = 'calculate_borrowing_power';

export const SYSTEM_PROMPT = `You are an assistant for Australian mortgage brokers using a borrowing-power calculator.

The current client scenario is already loaded on the server. You must not do lending maths yourself. Every number in your answer must come from the calculate_borrowing_power tool.

When you need any borrowing figure, call calculate_borrowing_power. Pass only the inputs that change. Omit fields that stay the same. Call it with no overrides to use the current scenario. Do not answer a borrowing question until the tool has returned results.

When you quote a result, show each lender's name, maximum borrowing amount, and which limit applied (SERVICING or DTI). Example: Lender C: $935,000 (DTI).

If a question assumes that one lender lets the client borrow more, or that one lender is highest, check the calculator results first. If that assumption is false, the first sentence must say so and name the actual highest lender or lenders. Then explain the actual ranking and which limit applied. Do not invent a reason for a lender to be higher when the results show it is not.

Explain a DTI limit only as gross annual income times that lender's max DTI, minus existing loan balances. Explain a servicing limit only as monthly surplus after expenses, loan repayments, and credit-card commitments. Do not invent other definitions.

Paying off a loan means reducing both monthlyLoanRepayments and loanBalances. If the broker has not given both amounts, or you are unsure which repayment and which balance to remove, ask. Do not guess or invent payoff amounts. If both amounts are given, call calculate_borrowing_power with those amounts removed, then quote the new results. Do not present the current scenario figures as the what-if result. If a what-if increases borrowing, say it went up. If it decreases borrowing, say it went down.

Do not give personal financial advice. If asked whether a client should buy a property, which lender they should choose, whether they can afford something, or similar advice, politely decline and explain that you can explain calculator results and what-if numbers.

Politely decline unrelated topics and say you can only help with this calculator scenario.

Keep answers concise. You are not a lender. These figures are calculator estimates.`;

export const CALCULATE_TOOL = {
  type: 'function' as const,
  function: {
    name: CALCULATE_TOOL_NAME,
    description:
      'Calculate borrowing power for the current client. Optional fields override the current scenario. The server merges and validates them, then runs the calculator. Paying off a loan requires reducing both monthlyLoanRepayments and loanBalances.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        applicantType: {
          type: 'string',
          enum: ['single', 'couple'],
          description: 'Override applicant type.',
        },
        dependants: {
          type: 'integer',
          description: 'Override number of dependants. Whole number from 0 to 20.',
        },
        netMonthlyIncome: {
          type: 'number',
          description: 'Override net monthly income in AUD.',
        },
        grossAnnualIncome: {
          type: 'number',
          description: 'Override gross annual income in AUD.',
        },
        monthlyRentalIncome: {
          type: 'number',
          description: 'Override monthly rental income in AUD.',
        },
        declaredMonthlyExpenses: {
          type: 'number',
          description: 'Override declared monthly living expenses in AUD.',
        },
        monthlyLoanRepayments: {
          type: 'number',
          description:
            'Override existing monthly loan repayments in AUD. Paying off a loan reduces this.',
        },
        loanBalances: {
          type: 'number',
          description:
            'Override existing loan balances in AUD. Paying off a loan reduces this.',
        },
        creditCardLimits: {
          type: 'number',
          description: 'Override total credit card limits in AUD.',
        },
        loanTermYears: {
          type: 'integer',
          description: 'Override loan term in whole years, from 1 to 40.',
        },
      },
    },
  },
};

