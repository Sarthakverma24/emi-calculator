import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { calculateLoan, type EmiResult } from '../lib/emi';
import { createFormatters } from '../lib/format';
import {
  DEFAULT_LIMITS,
  convertTenure,
  parseDecimal,
  tenureToMonths,
  validateInputs,
  type FieldName,
  type Limits,
  type TenureUnit,
} from '../lib/validation';
import { DonutChart } from './DonutChart';
import { Field } from './Field';
import { ScheduleTable } from './ScheduleTable';
import './EmiCalculator.css';

export interface EmiCalculatorProps {
  /** Initial field values. Anything omitted falls back to a sensible default. */
  defaultValues?: Partial<{
    amount: number;
    /** Annual interest rate in percent. */
    rate: number;
    tenure: number;
    tenureUnit: TenureUnit;
  }>;
  /** Override the accepted ranges (amount, rate, tenure in months). */
  limits?: Partial<Limits>;
  /** ISO 4217 currency code. Default `INR`. */
  currency?: string;
  /** BCP 47 locale used for number grouping. Default `en-IN`. */
  locale?: string;
  /** Called whenever the result changes; `null` while the inputs are invalid. */
  onResult?: (result: EmiResult | null) => void;
  title?: string;
  className?: string;
}

const FALLBACK_DEFAULTS = { amount: 1_000_000, rate: 9, tenure: 5, tenureUnit: 'years' as TenureUnit };

export function EmiCalculator({
  defaultValues,
  limits: limitOverrides,
  currency,
  locale,
  onResult,
  title = 'Loan EMI Calculator',
  className,
}: EmiCalculatorProps) {
  const titleId = useId();
  const initial = { ...FALLBACK_DEFAULTS, ...defaultValues };
  const limits: Limits = { ...DEFAULT_LIMITS, ...limitOverrides };
  const fmt = useMemo(() => createFormatters(locale, currency), [locale, currency]);

  const [amount, setAmount] = useState(String(initial.amount));
  const [rate, setRate] = useState(String(initial.rate));
  const [tenure, setTenure] = useState(String(initial.tenure));
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>(initial.tenureUnit);
  // Errors only appear for fields the user has interacted with.
  const [touched, setTouched] = useState<Set<FieldName>>(new Set());

  const touch = (field: FieldName) =>
    setTouched((current) => (current.has(field) ? current : new Set(current).add(field)));

  const { errors, values } = validateInputs(
    { amount, rate, tenure, tenureUnit },
    limits,
    fmt.moneyWhole,
  );
  const visibleError = (field: FieldName) => (touched.has(field) ? errors[field] : undefined);

  const principal = values?.principal;
  const annualRate = values?.annualRate;
  const months = values?.months;
  const result = useMemo(
    () =>
      principal !== undefined && annualRate !== undefined && months !== undefined
        ? calculateLoan(principal, annualRate, months)
        : null,
    [principal, annualRate, months],
  );

  // Keep the latest callback in a ref so an inline `onResult` can't cause re-fires.
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  useEffect(() => {
    onResultRef.current?.(result);
  }, [result]);

  const reset = () => {
    setAmount(String(initial.amount));
    setRate(String(initial.rate));
    setTenure(String(initial.tenure));
    setTenureUnit(initial.tenureUnit);
    setTouched(new Set());
  };

  const switchUnit = (unit: TenureUnit) => {
    if (unit === tenureUnit) return;
    setTenure(convertTenure(tenure, tenureUnit, unit));
    setTenureUnit(unit);
  };

  const parsedAmount = parseDecimal(amount);
  const parsedRate = parseDecimal(rate);
  const parsedTenure = parseDecimal(tenure);
  const tenureMonths = tenureToMonths(tenure, tenureUnit);

  const tenureSlider =
    tenureUnit === 'years'
      ? {
          min: Math.max(1, Math.ceil(limits.minTenureMonths / 12)),
          max: Math.floor(limits.maxTenureMonths / 12),
        }
      : { min: limits.minTenureMonths, max: limits.maxTenureMonths };

  const interestShare = result ? result.totalInterest / result.totalPayment : 0;

  return (
    <section className={['emi', className].filter(Boolean).join(' ')} aria-labelledby={titleId}>
      <header className="emi__header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="emi__reset" onClick={reset}>
          Reset
        </button>
      </header>

      <div className="emi__grid">
        <form className="emi__form" onSubmit={(event) => event.preventDefault()} noValidate>
          <Field
            label="Loan amount"
            prefix={fmt.symbol}
            value={amount}
            onChange={(value) => {
              setAmount(value);
              touch('amount');
            }}
            onBlur={() => touch('amount')}
            error={visibleError('amount')}
            hint={
              parsedAmount.ok
                ? fmt.moneyWhole(parsedAmount.value)
                : `${fmt.moneyWhole(limits.minAmount)} – ${fmt.moneyWhole(limits.maxAmount)}`
            }
            slider={{
              min: limits.minAmount,
              max: limits.maxAmount,
              step: sliderStep(limits.minAmount, limits.maxAmount),
              value: parsedAmount.ok ? parsedAmount.value : null,
              onChange: (value) => {
                setAmount(String(value));
                touch('amount');
              },
            }}
          />

          <Field
            label="Interest rate (per year)"
            suffix="%"
            value={rate}
            onChange={(value) => {
              setRate(value);
              touch('rate');
            }}
            onBlur={() => touch('rate')}
            error={visibleError('rate')}
            hint={`${limits.minRate}% – ${limits.maxRate}%, reducing balance`}
            slider={{
              min: limits.minRate,
              max: limits.maxRate,
              step: 0.1,
              value: parsedRate.ok ? parsedRate.value : null,
              onChange: (value) => {
                setRate(String(Number(value.toFixed(2))));
                touch('rate');
              },
            }}
          />

          <Field
            label="Loan tenure"
            suffix={tenureUnit === 'years' ? 'yr' : 'mo'}
            value={tenure}
            onChange={(value) => {
              setTenure(value);
              touch('tenure');
            }}
            onBlur={() => touch('tenure')}
            error={visibleError('tenure')}
            hint={describeTenureHint(tenureMonths)}
            labelAddon={
              <div className="emi-toggle" role="group" aria-label="Tenure unit">
                {(['years', 'months'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    aria-pressed={tenureUnit === unit}
                    onClick={() => switchUnit(unit)}
                  >
                    {unit === 'years' ? 'Years' : 'Months'}
                  </button>
                ))}
              </div>
            }
            slider={{
              ...tenureSlider,
              step: 1,
              value: parsedTenure.ok ? parsedTenure.value : null,
              onChange: (value) => {
                setTenure(String(value));
                touch('tenure');
              },
            }}
          />
        </form>

        <div className="emi__results" aria-live="polite" aria-atomic="true">
          {result && values ? (
            <>
              <div className="emi__hero">
                <span className="emi__hero-label">Monthly EMI</span>
                <strong className="emi__hero-value" data-testid="emi-value">
                  {fmt.money(result.emi)}
                </strong>
              </div>

              <div className="emi__breakdown">
                <DonutChart
                  principal={result.principal}
                  interest={result.totalInterest}
                  label={`Of every ${fmt.moneyWhole(100)} you repay, ${fmt.moneyWhole(
                    (1 - interestShare) * 100,
                  )} is principal and ${fmt.moneyWhole(interestShare * 100)} is interest.`}
                />
                <dl className="emi__stats">
                  <div>
                    <dt>
                      <i className="emi-dot emi-dot--principal" aria-hidden="true" />
                      Principal amount
                    </dt>
                    <dd>
                      {fmt.money(result.principal)}
                      <small>{fmt.percent(1 - interestShare)} of total</small>
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <i className="emi-dot emi-dot--interest" aria-hidden="true" />
                      Total interest
                    </dt>
                    <dd data-testid="interest-value">
                      {fmt.money(result.totalInterest)}
                      <small>{fmt.percent(interestShare)} of total</small>
                    </dd>
                  </div>
                  <div className="emi__total">
                    <dt>Total payment</dt>
                    <dd data-testid="total-value">{fmt.money(result.totalPayment)}</dd>
                  </div>
                </dl>
              </div>

              <ScheduleTable inputs={values} fmt={fmt} />
            </>
          ) : (
            <p className="emi__empty">
              Enter a valid loan amount, interest rate and tenure to see your monthly EMI.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** A slider step ~1/200th of the range, rounded down to a power of ten. */
function sliderStep(min: number, max: number): number {
  const raw = (max - min) / 200;
  return raw <= 1 ? 1 : 10 ** Math.floor(Math.log10(raw));
}

/** "30 months" → "2 years 6 months"; shows how years input resolves to whole months. */
function describeTenureHint(months: number | null): string {
  if (months === null || months <= 0) return 'Whole months only';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years ? `${years} ${years === 1 ? 'year' : 'years'}` : '',
    rest ? `${rest} ${rest === 1 ? 'month' : 'months'}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
