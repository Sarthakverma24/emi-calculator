/**
 * Pure EMI maths. No React, no formatting, no rounding: callers round for display.
 *
 *   EMI = P · r · (1 + r)^n / ((1 + r)^n − 1)
 *
 * where P is the principal, r the monthly rate (annual % / 12 / 100) and n the
 * number of monthly instalments.
 */

export interface EmiResult {
  /** Monthly instalment (unrounded). */
  emi: number;
  /** Sum of all instalments: emi × months. */
  totalPayment: number;
  /** totalPayment − principal. */
  totalInterest: number;
  principal: number;
  annualRate: number;
  months: number;
}

export interface ScheduleRow {
  /** 1-based instalment number. */
  month: number;
  payment: number;
  principal: number;
  interest: number;
  /** Outstanding principal after this instalment. */
  balance: number;
}

export interface YearlyRow {
  /** 1-based loan year. */
  year: number;
  principal: number;
  interest: number;
  payment: number;
  balance: number;
}

/** Monthly interest rate as a fraction (12 % p.a. → 0.01). */
export const monthlyRate = (annualRatePercent: number): number => annualRatePercent / 12 / 100;

/**
 * Monthly instalment for a reducing-balance loan.
 *
 * Uses the algebraically equivalent form  P·r / (1 − (1 + r)^−n)  evaluated with
 * log1p/expm1, which stays accurate for very small rates where the textbook
 * formula suffers catastrophic cancellation. A 0 % loan is simply P / n.
 */
export function calculateEmi(principal: number, annualRatePercent: number, months: number): number {
  assertInputs(principal, annualRatePercent, months);
  const r = monthlyRate(annualRatePercent);
  if (r === 0) return principal / months;
  return (principal * r) / -Math.expm1(-months * Math.log1p(r));
}

export function calculateLoan(
  principal: number,
  annualRatePercent: number,
  months: number,
): EmiResult {
  const emi = calculateEmi(principal, annualRatePercent, months);
  const totalPayment = emi * months;
  return {
    emi,
    totalPayment,
    // A 0 % loan must report exactly 0 interest, not floating-point dust.
    totalInterest: annualRatePercent === 0 ? 0 : totalPayment - principal,
    principal,
    annualRate: annualRatePercent,
    months,
  };
}

/** Month-by-month amortization schedule. The final balance is exactly 0. */
export function buildSchedule(
  principal: number,
  annualRatePercent: number,
  months: number,
): ScheduleRow[] {
  const emi = calculateEmi(principal, annualRatePercent, months);
  const r = monthlyRate(annualRatePercent);
  const rows: ScheduleRow[] = [];
  let balance = principal;

  for (let month = 1; month <= months; month++) {
    const interest = balance * r;
    // On the last instalment pay off whatever is left, absorbing float drift.
    const principalPart = month === months ? balance : emi - interest;
    balance = month === months ? 0 : balance - principalPart;
    rows.push({
      month,
      payment: principalPart + interest,
      principal: principalPart,
      interest,
      balance,
    });
  }
  return rows;
}

/** Collapse a monthly schedule into per-year totals. */
export function summariseByYear(schedule: ScheduleRow[]): YearlyRow[] {
  const years: YearlyRow[] = [];
  for (const row of schedule) {
    const year = Math.ceil(row.month / 12);
    let bucket = years[year - 1];
    if (!bucket) {
      bucket = { year, principal: 0, interest: 0, payment: 0, balance: row.balance };
      years.push(bucket);
    }
    bucket.principal += row.principal;
    bucket.interest += row.interest;
    bucket.payment += row.payment;
    bucket.balance = row.balance;
  }
  return years;
}

function assertInputs(principal: number, annualRatePercent: number, months: number): void {
  if (!Number.isFinite(principal) || principal <= 0) {
    throw new RangeError('principal must be a positive, finite number');
  }
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0) {
    throw new RangeError('annualRatePercent must be a non-negative, finite number');
  }
  if (!Number.isInteger(months) || months <= 0) {
    throw new RangeError('months must be a positive integer');
  }
}
