import { highlightLenders } from './highlight';
import type { ClientInput, LenderResult } from './types';

function formatLenderList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'this lender';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function followUpSuggestions(inputs: ClientInput | null): string[] {
  const suggestions: string[] = [];
  if (
    inputs &&
    (inputs.monthlyLoanRepayments > 0 || inputs.loanBalances > 0)
  ) {
    suggestions.push('What if they paid off the car loan?');
  }
  if (inputs && inputs.creditCardLimits > 5000) {
    suggestions.push(
      'How much would the limit change if the credit card limit dropped to $5,000?',
    );
  } else if (inputs && inputs.creditCardLimits < 5000) {
    suggestions.push(
      'How much would the limit change if the credit card limit rose to $5,000?',
    );
  }
  return suggestions;
}

/** Suggested questions follow the current calculator ranking and inputs. */
export function chatSuggestions(
  results: LenderResult[] | null,
  inputs: ClientInput | null = null,
): string[] {
  if (!results || results.length === 0) {
    return followUpSuggestions(inputs);
  }

  const highlight = highlightLenders(results);
  let lead: string;

  if (highlight.allZero) {
    lead = 'Why is the borrowing amount $0 for these lenders?';
  } else if (highlight.tied) {
    lead = `Why are ${formatLenderList(highlight.highestLenders)} tied for the highest borrowing amount?`;
  } else {
    lead = `Why can this client borrow more from ${highlight.highestLenders[0]}?`;
  }

  return [lead, ...followUpSuggestions(inputs)];
}
