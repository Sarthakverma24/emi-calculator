import { useMemo, useState } from 'react';
import { buildSchedule, summariseByYear } from '../lib/emi';
import type { Formatters } from '../lib/format';
import type { ValidInputs } from '../lib/validation';

type View = 'yearly' | 'monthly';

interface ScheduleTableProps {
  inputs: ValidInputs;
  fmt: Formatters;
}

/** Collapsible amortization schedule. Rows are only computed once it's opened. */
export function ScheduleTable({ inputs, fmt }: ScheduleTableProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('yearly');

  return (
    <details
      className="emi-schedule"
      onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
    >
      <summary>Amortization schedule</summary>
      {open && <ScheduleBody inputs={inputs} fmt={fmt} view={view} onViewChange={setView} />}
    </details>
  );
}

function ScheduleBody({
  inputs,
  fmt,
  view,
  onViewChange,
}: ScheduleTableProps & { view: View; onViewChange: (view: View) => void }) {
  const { principal, annualRate, months } = inputs;
  const monthly = useMemo(
    () => buildSchedule(principal, annualRate, months),
    [principal, annualRate, months],
  );
  const yearly = useMemo(() => summariseByYear(monthly), [monthly]);

  const rows =
    view === 'yearly'
      ? yearly.map((row) => ({ key: row.year, period: `Year ${row.year}`, ...row }))
      : monthly.map((row) => ({ key: row.month, period: `Month ${row.month}`, ...row }));

  return (
    <div className="emi-schedule__body">
      <div className="emi-toggle" role="group" aria-label="Schedule view">
        {(['yearly', 'monthly'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => onViewChange(option)}
          >
            {option === 'yearly' ? 'Yearly' : 'Monthly'}
          </button>
        ))}
      </div>

      <div className="emi-schedule__scroll" tabIndex={0} role="region" aria-label="Schedule table">
        <table>
          <caption className="emi-sr-only">
            {view === 'yearly' ? 'Yearly' : 'Monthly'} principal and interest breakdown
          </caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col">Principal</th>
              <th scope="col">Interest</th>
              <th scope="col">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.period}</th>
                <td>{fmt.money(row.principal)}</td>
                <td>{fmt.money(row.interest)}</td>
                <td>{fmt.money(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
