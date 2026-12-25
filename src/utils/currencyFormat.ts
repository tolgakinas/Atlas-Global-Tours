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
  // A sale price can have cents (EUR 41.25): show them, so it is the price that is charged.
  return formatWithCode(cents / 100, currency, cents % 100 === 0 ? fractionDigits : 2);
}
