import {
  DEFAULT_LIMITS,
  convertTenure,
  parseDecimal,
  tenureToMonths,
  validateInputs,
  type RawInputs,
} from './validation';

const money = (n: number) => `$${n}`;
const valid: RawInputs = { amount: '500000', rate: '8.5', tenure: '5', tenureUnit: 'years' };
const validate = (overrides: Partial<RawInputs> = {}) =>
  validateInputs({ ...valid, ...overrides }, DEFAULT_LIMITS, money);

describe('parseDecimal', () => {
  it.each([
    ['100', 100],
    ['1,00,000', 100000],
    ['  2 500 ', 2500],
    ['0.5', 0.5],
    ['.5', 0.5],
    ['12.', 12],
  ])('accepts %j', (text, value) => {
    expect(parseDecimal(text)).toEqual({ ok: true, value });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['-5', 'negative'],
    ['abc', 'invalid'],
    ['1e5', 'invalid'],
    ['Infinity', 'invalid'],
    ['1.2.3', 'invalid'],
    ['+5', 'invalid'],
    ['1.234', 'decimals'],
  ])('rejects %j as %s', (text, error) => {
    expect(parseDecimal(text)).toEqual({ ok: false, error });
  });
});

describe('validateInputs', () => {
  it('accepts a good set of inputs and returns parsed values', () => {
    expect(validate()).toEqual({
      errors: {},
      values: { principal: 500000, annualRate: 8.5, months: 60 },
    });
  });

  it('accepts a 0% rate', () => {
    expect(validate({ rate: '0' }).values?.annualRate).toBe(0);
  });

  it('accepts the exact boundaries', () => {
    expect(validate({ amount: String(DEFAULT_LIMITS.minAmount) }).errors).toEqual({});
    expect(validate({ amount: String(DEFAULT_LIMITS.maxAmount) }).errors).toEqual({});
    expect(validate({ rate: '50' }).errors).toEqual({});
    expect(validate({ tenure: '1', tenureUnit: 'months' }).errors).toEqual({});
    expect(validate({ tenure: '30', tenureUnit: 'years' }).errors).toEqual({});
  });

  describe('amount', () => {
    it('requires a value', () => {
      expect(validate({ amount: '' }).errors.amount).toMatch(/enter the amount/i);
    });
    it('rejects non-numeric text', () => {
      expect(validate({ amount: '5 lakh' }).errors.amount).toMatch(/valid number/i);
    });
    it('rejects negatives', () => {
      expect(validate({ amount: '-100' }).errors.amount).toMatch(/negative/i);
    });
    it('rejects zero and values below the minimum, quoting the range', () => {
      expect(validate({ amount: '0' }).errors.amount).toBe(
        'Amount must be between $10000 and $10000000.',
      );
      expect(validate({ amount: '9999' }).errors.amount).toBeDefined();
    });
    it('rejects values above the maximum', () => {
      expect(validate({ amount: '10000001' }).errors.amount).toBeDefined();
    });
  });

  describe('rate', () => {
    it('requires a value', () => {
      expect(validate({ rate: '' }).errors.rate).toBeDefined();
    });
    it('rejects negatives and values above the maximum', () => {
      expect(validate({ rate: '-1' }).errors.rate).toMatch(/negative/i);
      expect(validate({ rate: '50.01' }).errors.rate).toMatch(/between 0% and 50%/);
    });
    it('rejects more than two decimal places', () => {
      expect(validate({ rate: '8.123' }).errors.rate).toMatch(/2 decimal/);
    });
  });

  describe('tenure', () => {
    it('requires a value', () => {
      expect(validate({ tenure: '' }).errors.tenure).toBeDefined();
    });
    it('rejects zero and values above the maximum', () => {
      expect(validate({ tenure: '0' }).errors.tenure).toMatch(/between 1 month and 30 years/);
      expect(validate({ tenure: '31' }).errors.tenure).toBeDefined();
      expect(validate({ tenure: '361', tenureUnit: 'months' }).errors.tenure).toBeDefined();
    });
    it('rejects fractional months', () => {
      expect(validate({ tenure: '6.5', tenureUnit: 'months' }).errors.tenure).toMatch(/whole/);
    });
    it('resolves fractional years to whole months', () => {
      expect(validate({ tenure: '2.5' }).values?.months).toBe(30);
      expect(validate({ tenure: '0.58' }).values?.months).toBe(7); // what 7 months converts to
    });
    it('rejects years that fall between months', () => {
      expect(validate({ tenure: '2.55' }).errors.tenure).toMatch(/whole number of months/);
    });
  });

  it('reports every invalid field at once and returns no values', () => {
    const result = validate({ amount: '', rate: 'x', tenure: '0' });
    expect(Object.keys(result.errors).sort()).toEqual(['amount', 'rate', 'tenure']);
    expect(result.values).toBeNull();
  });

  it('honours custom limits', () => {
    const result = validateInputs(valid, { ...DEFAULT_LIMITS, maxAmount: 100_000 }, money);
    expect(result.errors.amount).toBeDefined();
  });
});

describe('tenure helpers', () => {
  it('tenureToMonths resolves both units and bad input', () => {
    expect(tenureToMonths('5', 'years')).toBe(60);
    expect(tenureToMonths('18', 'months')).toBe(18);
    expect(tenureToMonths('abc', 'years')).toBeNull();
  });

  it('convertTenure round-trips and trims zeros', () => {
    expect(convertTenure('5', 'years', 'months')).toBe('60');
    expect(convertTenure('24', 'months', 'years')).toBe('2');
    expect(convertTenure('18', 'months', 'years')).toBe('1.5');
    expect(convertTenure('7', 'months', 'years')).toBe('0.58');
    expect(convertTenure('abc', 'years', 'months')).toBe('abc');
    expect(convertTenure('5', 'years', 'years')).toBe('5');
  });

  it('a converted value is always accepted by the validator', () => {
    for (let months = 1; months <= 360; months++) {
      const years = convertTenure(String(months), 'months', 'years');
      expect(tenureToMonths(years, 'years')).toBe(months);
    }
  });
});
