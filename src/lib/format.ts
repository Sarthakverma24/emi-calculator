export interface Formatters {
  /** Full currency string, e.g. "₹13,215.07". */
  money: (value: number) => string;
  /** Currency string without decimals, for limits and previews. */
  moneyWhole: (value: number) => string;
  /** Currency symbol only, e.g. "₹". */
  symbol: string;
  /** Plain grouped number, e.g. "1,00,000". */
  number: (value: number) => string;
  percent: (fraction: number) => string;
}

export const DEFAULT_LOCALE = 'en-IN';
export const DEFAULT_CURRENCY = 'INR';

/**
 * Builds locale-aware formatters. Falls back to the defaults if the host passes
 * a locale or currency code that Intl rejects, rather than crashing the page.
 */
export function createFormatters(
  locale: string = DEFAULT_LOCALE,
  currency: string = DEFAULT_CURRENCY,
): Formatters {
  try {
    return build(locale, currency);
  } catch {
    return build(DEFAULT_LOCALE, DEFAULT_CURRENCY);
  }
}

function build(locale: string, currency: string): Formatters {
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const whole = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const symbol =
    money.formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency;

  return {
    money: (value) => money.format(value),
    moneyWhole: (value) => whole.format(value),
    number: (value) => plain.format(value),
    percent: (fraction) => percent.format(fraction),
    symbol,
  };
}
