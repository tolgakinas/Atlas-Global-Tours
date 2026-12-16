import React from 'react';
import { useCurrency } from '../context/CurrencyContext';

/**
 * Countries and territories that use Fahrenheit for everyday weather.
 * Everyone else sees Celsius.
 */
const FAHRENHEIT_COUNTRIES = new Set([
  'US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM', // United States and territories
  'BS', 'BZ', 'KY', 'PW', 'FM', 'MH', 'LR',
]);

export function usesFahrenheit(countryCode: string | null | undefined): boolean {
  return !!countryCode && FAHRENHEIT_COUNTRIES.has(countryCode.toUpperCase());
}

const toF = (c: number) => Math.round((c * 9) / 5 + 32);

/** Parse "20", "-3", "20-28" or "20–28" into one or two Celsius numbers. */
export function parseCelsius(value: string): number[] | null {
  const m = value.trim().match(/^(-?\d+(?:\.\d+)?)(?:\s*[-–]\s*(-?\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  return m[2] !== undefined ? [Number(m[1]), Number(m[2])] : [Number(m[1])];
}

const join = (nums: number[]) => nums.join('–');

/**
 * Shows a temperature in the visitor's unit, based on the country their IP
 * resolves to (shared with the currency detection). Until the country is
 * known, or if it cannot be found, both units are shown, which is also what
 * the prerendered HTML contains for search engines.
 *
 * Journal posts use it through <span data-temp-c="20-28">20–28°C (68–82°F)</span>.
 */
export const Temperature: React.FC<{ celsius: string; fallback?: React.ReactNode }> = ({
  celsius,
  fallback,
}) => {
  let detectedCountry: string | null = null;
  try {
    detectedCountry = useCurrency().detectedCountry;
  } catch {
    // Rendered outside the CurrencyProvider (e.g. a preview): show both units.
  }
  const values = parseCelsius(celsius);
  if (!values) return <>{fallback}</>;

  const c = `${join(values)}°C`;
  const f = `${join(values.map(toF))}°F`;

  if (!detectedCountry) return <span>{`${c} (${f})`}</span>;
  return <span title={usesFahrenheit(detectedCountry) ? c : f}>{usesFahrenheit(detectedCountry) ? f : c}</span>;
};
