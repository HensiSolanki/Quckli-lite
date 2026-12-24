import type { LenderResult } from './types';

export interface HighlightState {
  highestAmount: number;
  allZero: boolean;
  tied: boolean;
  highestLenders: string[];
}

/** Compare API max-borrowing amounts. Does not recompute any lending figure. */
export function highlightLenders(results: LenderResult[]): HighlightState {
  if (results.length === 0) {
    return { highestAmount: 0, allZero: false, tied: false, highestLenders: [] };
  }

  const highestAmount = Math.max(...results.map((row) => row.maxBorrowing));
  const allZero = results.every((row) => row.maxBorrowing === 0);
  const highestLenders = allZero
    ? []
    : results
        .filter((row) => row.maxBorrowing === highestAmount)
        .map((row) => row.lender);

  return {
    highestAmount,
    allZero,
    tied: highestLenders.length > 1,
    highestLenders,
  };
}
