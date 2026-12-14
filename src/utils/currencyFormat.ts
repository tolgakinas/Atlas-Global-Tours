/**
 * Prices are written with the three-letter currency code instead of a symbol:
 * "USD 1,575", "EUR 1,450.50". One place so the website, the prerendered HTML
 * and the agent files all read the same.
 */
export function formatWithCode(amount: number, currency: string = 'USD', fractionDigits = 0): string {
  const code = (currency || 'USD').toUpperCase();
  const number = amount.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${code} ${number}`;
}

/** Same, from an amount in cents. */
export function formatCentsWithCode(cents: number, currency: string = 'USD', fractionDigits = 0): string {
  const amount = fractionDigits === 0 ? Math.round(cents / 100) : cents / 100;
  return formatWithCode(amount, currency, fractionDigits);
}
