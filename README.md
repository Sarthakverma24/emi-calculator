# Loan EMI Calculator

A small, accessible loan EMI calculator built as a reusable **React + TypeScript** component.
Enter a loan amount, interest rate and tenure and it shows the **monthly EMI**, **total interest**,
**total payment**, a principal-vs-interest chart and a full amortization schedule.

**Live demo:** https://sarthakverma24.github.io/emi-calculator/

## Features

- **Inputs:** amount, annual interest rate and tenure (years *or* months), each with a text box and a synced slider.
- **Validation:** per-field, inline error messages (required, non-numeric, negative, out of range, too many decimals, fractional months). Errors appear once a field is touched, are announced to screen readers (`role="alert"`, `aria-invalid`, `aria-describedby`), and results are hidden until the inputs are valid.
- **Outputs:** monthly EMI, total interest, total payment, interest share, donut chart.
- **Amortization schedule:** collapsible, yearly or monthly view; the balance ends at exactly 0.
- **Edge cases:** 0 % interest, 1-month loans, thousands separators (`10,00,000`), very small rates (numerically stable maths), `years ↔ months` conversion that never changes the loan.
- **UI:** responsive, light/dark via `prefers-color-scheme`, keyboard accessible, no UI libraries (React is the only runtime dependency).
- **Locale aware:** currency and digit grouping via `Intl.NumberFormat` (defaults to INR / `en-IN`).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 78 unit + component tests
npm run build      # type-check + production build into dist/
```

Requires Node 20+.

## The maths

For principal **P**, annual rate **R %** and **n** monthly instalments, with monthly rate `r = R / 12 / 100`:

```
EMI            = P · r · (1 + r)^n / ((1 + r)^n − 1)
Total payment  = EMI × n
Total interest = Total payment − P
```

- A 0 % loan is `P / n` (the formula divides by zero there).
- The code evaluates the equivalent `P·r / (1 − (1+r)^−n)` with `Math.log1p` / `Math.expm1`, which stays accurate for tiny rates where the textbook form loses precision.
- Everything is computed at full precision and **rounded only for display**, so `EMI × n` shown on screen can differ from the displayed total by a few paise. That is rounding, not an error.
- Sanity check: ₹10,00,000 at 10 % for 10 years → EMI **₹13,215.07**, total interest **₹5,85,808.84**.

## Using the component

```tsx
import { EmiCalculator } from './components/EmiCalculator';

<EmiCalculator
  currency="USD"
  locale="en-US"
  defaultValues={{ amount: 250000, rate: 6.5, tenure: 30, tenureUnit: 'years' }}
  limits={{ maxAmount: 5_000_000, maxRate: 25 }}
  onResult={(result) => console.log(result)} // null while inputs are invalid
/>;
```

| Prop            | Type                                              | Default                          |
| --------------- | ------------------------------------------------- | -------------------------------- |
| `defaultValues` | `{ amount, rate, tenure, tenureUnit }` (partial)  | 1,000,000 · 9 % · 5 years        |
| `limits`        | `{ minAmount, maxAmount, minRate, maxRate, minTenureMonths, maxTenureMonths }` (partial) | 10,000 – 10,000,000 · 0 – 50 % · 1 – 360 months |
| `currency`      | ISO 4217 code                                     | `INR`                            |
| `locale`        | BCP 47 tag                                        | `en-IN`                          |
| `onResult`      | `(result: EmiResult \| null) => void`             | –                                |
| `title`         | `string`                                          | `Loan EMI Calculator`            |
| `className`     | `string`                                          | –                                |

All styles are scoped under `.emi` / `.emi-*` and driven by CSS custom properties (`--emi-primary`, `--emi-bg`, …), so it can be themed from the outside.

## Project structure

```
src/
  lib/
    emi.ts            pure maths: calculateEmi, calculateLoan, buildSchedule, summariseByYear
    validation.ts     strict parsing + per-field validation, tenure unit conversion
    format.ts         Intl-based currency / percent formatters
  components/
    EmiCalculator.tsx the component (state, validation wiring, results)
    Field.tsx         label + input + slider + hint/error, accessibility wiring
    DonutChart.tsx    SVG principal-vs-interest ring
    ScheduleTable.tsx lazy yearly/monthly amortization table
```

The maths and validation are framework-free and fully unit-tested; the component only wires them to the UI.

## Design decisions

- **Strict parsing instead of `Number()`.** `Number('')` is `0` and `Number('1e5')` is `100000`; both would silently pass. A small parser accepts digits, an optional decimal part and thousands separators, and nothing else.
- **Text inputs, not `type="number"`.** Native number inputs hide invalid text from the app and behave inconsistently across browsers; text + `inputMode="decimal"` gives a numeric mobile keyboard and lets us show precise messages.
- **Tenure resolves to whole months.** `2.5 years` is 30 months; `2.55 years` is rejected rather than silently rounded. A hint under the field always shows how the value resolves.
- **Errors on interaction, not on load.** Fields only complain once touched, so a fresh form is never red.
- **Schedule is lazy.** The (up to 360-row) table is built only when the section is opened.

## Testing

`npm test` runs Vitest + Testing Library (78 tests):

- **Maths:** reference EMI values, 0 % and 1-month loans, tiny rates, max inputs, invalid-input errors, and schedule invariants (balance ends at 0, principal repaid = P, interest matches the closed-form total).
- **Validation:** every field and boundary, parser edge cases, unit-conversion round trip for all 1–360 months.
- **Component:** rendering, live recalculation, each error path, accessibility attributes, unit toggle, sliders, reset, `onResult`, schedule.

CI (`.github/workflows/ci.yml`) type-checks, tests and builds on every push; `pages.yml` deploys `dist/` to GitHub Pages from `main`.

## Possible next steps

- Prepayment / extra-EMI modelling and a stacked-area balance chart.
- Persist inputs in the URL so a scenario can be shared as a link.
- Ship as a framework-agnostic custom element wrapper (`<emi-calculator>`).

## License

MIT
