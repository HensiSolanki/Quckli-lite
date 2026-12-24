export function formatAud(amount: number, fractionDigits = 0): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}

export function formatLimitApplied(limit: 'SERVICING' | 'DTI', surplus: number): string {
  if (limit === 'DTI') return 'DTI';
  if (surplus < 0) return 'Servicing (negative surplus)';
  return 'Servicing';
}
