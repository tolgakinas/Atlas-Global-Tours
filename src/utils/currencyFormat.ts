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

/** Prices after a discount are rounded up to a whole unit: 2628 cents becomes 2700. whole_up() in payments.php does the same. */
export const wholeUp = (cents: number): number => Math.ceil(cents / 100) * 100;

/** Same as formatWithCode, from an amount in cents. */
export function formatCentsWithCode(cents: number, currency: string = 'USD', fractionDigits = 0): string {
  // Prices are whole; an amount that does have cents, such as a commission, shows them.
  return formatWithCode(cents / 100, currency, cents % 100 === 0 ? fractionDigits : 2);
}
