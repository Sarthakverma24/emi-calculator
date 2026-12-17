import { buildSchedule, calculateEmi, calculateLoan, summariseByYear } from './emi';

describe('calculateEmi', () => {
  // Reference values from the textbook formula P·r·(1+r)^n / ((1+r)^n − 1).
  it.each([
    [1_000_000, 10, 120, 13215.0737],
    [1_000_000, 9, 60, 20758.3552],
    [500_000, 12, 24, 23536.7361],
    [200_000, 7.5, 36, 6221.2436],
  ])('EMI for %i at %f%% over %i months ≈ %f', (principal, rate, months, expected) => {
    expect(calculateEmi(principal, rate, months)).toBeCloseTo(expected, 3);
  });

  it('divides evenly for a 0% loan', () => {
    expect(calculateEmi(120_000, 0, 12)).toBe(10_000);
  });

  it('handles a single instalment (principal + one month of interest)', () => {
    expect(calculateEmi(100_000, 12, 1)).toBeCloseTo(101_000, 6);
  });

  it('stays accurate for tiny rates where the naive formula loses precision', () => {
    const emi = calculateEmi(100_000, 0.01, 360);
    const interestOnlyBound = 100_000 / 360;
    expect(emi).toBeGreaterThan(interestOnlyBound);
    expect(emi - interestOnlyBound).toBeLessThan(1); // a hair above P / n
  });

  it('copes with the largest supported inputs', () => {
    const emi = calculateEmi(10_000_000, 50, 360);
    expect(Number.isFinite(emi)).toBe(true);
    expect(emi).toBeGreaterThan(10_000_000 * (0.5 / 12)); // at least the monthly interest
  });

  it.each([
    [0, 10, 12],
    [-1, 10, 12],
    [1000, -1, 12],
    [1000, 10, 0],
    [1000, 10, 1.5],
    [Number.NaN, 10, 12],
    [1000, Number.POSITIVE_INFINITY, 12],
  ])('rejects invalid input (%s, %s, %s)', (principal, rate, months) => {
    expect(() => calculateEmi(principal, rate, months)).toThrow(RangeError);
  });
});

describe('calculateLoan', () => {
  it('derives totals from the EMI', () => {
    const loan = calculateLoan(1_000_000, 10, 120);
    expect(loan.totalPayment).toBeCloseTo(1_585_808.84, 1);
    expect(loan.totalInterest).toBeCloseTo(585_808.84, 1);
    expect(loan.totalPayment).toBeCloseTo(loan.principal + loan.totalInterest, 6);
  });

  it('reports exactly zero interest at 0%', () => {
    expect(calculateLoan(50_000, 0, 10).totalInterest).toBe(0);
  });
});

describe('buildSchedule', () => {
  const principal = 1_000_000;
  const schedule = buildSchedule(principal, 10, 120);

  it('has one row per month and ends fully repaid', () => {
    expect(schedule).toHaveLength(120);
    expect(schedule.at(-1)?.balance).toBe(0);
  });

  it('repays exactly the principal, with interest matching calculateLoan', () => {
    const loan = calculateLoan(principal, 10, 120);
    const paidPrincipal = schedule.reduce((sum, row) => sum + row.principal, 0);
    const paidInterest = schedule.reduce((sum, row) => sum + row.interest, 0);
    expect(paidPrincipal).toBeCloseTo(principal, 4);
    expect(paidInterest).toBeCloseTo(loan.totalInterest, 4);
  });

  it('front-loads interest and keeps balance strictly decreasing', () => {
    expect(schedule[0].interest).toBeCloseTo((principal * 10) / 1200, 6);
    expect(schedule[0].interest).toBeGreaterThan(schedule[119].interest);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].balance).toBeLessThan(schedule[i - 1].balance);
    }
  });

  it('keeps every instalment equal to the EMI', () => {
    const emi = calculateEmi(principal, 10, 120);
    schedule.forEach((row) => expect(row.payment).toBeCloseTo(emi, 4));
  });
});

describe('summariseByYear', () => {
  it('groups 30 months into 3 years, the last one partial', () => {
    const years = summariseByYear(buildSchedule(300_000, 8, 30));
    expect(years.map((y) => y.year)).toEqual([1, 2, 3]);
    expect(years[2].balance).toBe(0);
    const totalPrincipal = years.reduce((sum, y) => sum + y.principal, 0);
    expect(totalPrincipal).toBeCloseTo(300_000, 4);
  });
});
