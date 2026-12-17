export type TenureUnit = 'years' | 'months';
export type FieldName = 'amount' | 'rate' | 'tenure';

/** What the user has typed: raw strings, exactly as in the text boxes. */
export interface RawInputs {
  amount: string;
  rate: string;
  tenure: string;
  tenureUnit: TenureUnit;
}

export interface Limits {
  minAmount: number;
  maxAmount: number;
  /** Annual interest rate, in percent. */
  minRate: number;
  maxRate: number;
  minTenureMonths: number;
  maxTenureMonths: number;
}

export const DEFAULT_LIMITS: Limits = {
  minAmount: 10_000,
  maxAmount: 10_000_000,
  minRate: 0,
  maxRate: 50,
  minTenureMonths: 1,
  maxTenureMonths: 360,
};

/** Parsed, trusted values that are safe to feed to the EMI maths. */
export interface ValidInputs {
  principal: number;
  annualRate: number;
  months: number;
}

export interface ValidationResult {
  errors: Partial<Record<FieldName, string>>;
  /** Present only when every field is valid. */
  values: ValidInputs | null;
}

type Parsed =
  | { ok: true; value: number }
  | { ok: false; error: 'empty' | 'negative' | 'invalid' | 'decimals' };

/**
 * Strict numeric parser. Accepts digits with an optional decimal part and
 * thousands separators ("1,00,000.50"); rejects exponents, signs, "Infinity", etc.
 * Number("") and Number("1e5") would otherwise slip through.
 */
export function parseDecimal(text: string, maxDecimals = 2): Parsed {
  const cleaned = text.replace(/[,\s]/g, '');
  if (cleaned === '') return { ok: false, error: 'empty' };
  if (cleaned.startsWith('-')) return { ok: false, error: 'negative' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return { ok: false, error: 'invalid' };
  const decimals = cleaned.split('.')[1]?.length ?? 0;
  if (decimals > maxDecimals) return { ok: false, error: 'decimals' };
  return { ok: true, value: Number(cleaned) };
}

/** Largest gap between "years with 2 decimals" and a whole number of months. */
const MONTH_TOLERANCE = 0.06;

export function validateInputs(
  raw: RawInputs,
  limits: Limits,
  formatMoney: (value: number) => string,
): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  // Amount
  const amount = parseDecimal(raw.amount);
  let principal = 0;
  if (!amount.ok) {
    errors.amount = describe(amount.error, 'amount');
  } else if (amount.value < limits.minAmount || amount.value > limits.maxAmount) {
    errors.amount = `Amount must be between ${formatMoney(limits.minAmount)} and ${formatMoney(limits.maxAmount)}.`;
  } else {
    principal = amount.value;
  }

  // Interest rate
  const rate = parseDecimal(raw.rate);
  let annualRate = 0;
  if (!rate.ok) {
    errors.rate = describe(rate.error, 'interest rate');
  } else if (rate.value < limits.minRate || rate.value > limits.maxRate) {
    errors.rate = `Interest rate must be between ${limits.minRate}% and ${limits.maxRate}%.`;
  } else {
    annualRate = rate.value;
  }

  // Tenure (stored in whatever unit the user picked; resolved to whole months)
  const tenure = parseDecimal(raw.tenure);
  let months = 0;
  if (!tenure.ok) {
    errors.tenure = describe(tenure.error, 'tenure');
  } else {
    const exactMonths = raw.tenureUnit === 'years' ? tenure.value * 12 : tenure.value;
    const rounded = Math.round(exactMonths);
    const tolerance = raw.tenureUnit === 'years' ? MONTH_TOLERANCE : 1e-9;
    if (Math.abs(exactMonths - rounded) > tolerance) {
      errors.tenure =
        raw.tenureUnit === 'years'
          ? 'Tenure must be a whole number of months (e.g. 2.5 years = 30 months).'
          : 'Tenure must be a whole number of months.';
    } else if (rounded < limits.minTenureMonths || rounded > limits.maxTenureMonths) {
      errors.tenure = `Tenure must be between ${describeTenure(limits.minTenureMonths)} and ${describeTenure(limits.maxTenureMonths)}.`;
    } else {
      months = rounded;
    }
  }

  const hasErrors = Object.keys(errors).length > 0;
  return {
    errors,
    values: hasErrors ? null : { principal, annualRate, months },
  };
}

function describe(error: Exclude<Parsed, { ok: true }>['error'], label: string): string {
  switch (error) {
    case 'empty':
      return `Enter the ${label}.`;
    case 'negative':
      return `The ${label} can't be negative.`;
    case 'decimals':
      return `Use at most 2 decimal places for the ${label}.`;
    default:
      return `Enter a valid number for the ${label}.`;
  }
}

function describeTenure(months: number): string {
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return `${months} ${months === 1 ? 'month' : 'months'}`;
}

/** Whole months implied by the raw tenure text, or null if it can't be resolved. */
export function tenureToMonths(text: string, unit: TenureUnit): number | null {
  const parsed = parseDecimal(text);
  if (!parsed.ok) return null;
  return Math.round(unit === 'years' ? parsed.value * 12 : parsed.value);
}

/** Re-express a tenure when the user flips the Years/Months toggle. */
export function convertTenure(text: string, from: TenureUnit, to: TenureUnit): string {
  if (from === to) return text;
  const parsed = parseDecimal(text);
  if (!parsed.ok) return text;
  const converted = from === 'years' ? parsed.value * 12 : parsed.value / 12;
  // Trim to 2 dp and drop trailing zeros: 18 months → "1.5", 24 → "2".
  return String(Number(converted.toFixed(2)));
}
