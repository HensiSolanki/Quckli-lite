import { highlightLenders } from './highlight';
import type { LenderResult } from './types';

const FOLLOW_UP_SUGGESTIONS = [
  'What if they paid off the car loan?',
  'How much would the limit change if the credit card limit dropped to $5,000?',
];

function formatLenderList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'this lender';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** Suggested questions follow the current calculator ranking. */
export function chatSuggestions(results: LenderResult[] | null): string[] {
  if (!results || results.length === 0) {
    return FOLLOW_UP_SUGGESTIONS;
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

  return [lead, ...FOLLOW_UP_SUGGESTIONS];
}
