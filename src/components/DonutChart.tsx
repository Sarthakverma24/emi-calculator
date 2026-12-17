interface DonutChartProps {
  principal: number;
  interest: number;
  /** Text read out by screen readers. */
  label: string;
}

/**
 * Principal-vs-interest split as an SVG ring. `pathLength=100` lets us express
 * the arcs directly as percentages.
 */
export function DonutChart({ principal, interest, label }: DonutChartProps) {
  const total = principal + interest;
  const interestShare = total > 0 ? (interest / total) * 100 : 0;

  return (
    <svg className="emi-donut" viewBox="0 0 120 120" role="img" aria-label={label}>
      <g transform="rotate(-90 60 60)" fill="none" strokeWidth="16">
        <circle cx="60" cy="60" r="46" pathLength="100" className="emi-donut__principal" />
        {interestShare > 0 && (
          <circle
            cx="60"
            cy="60"
            r="46"
            pathLength="100"
            className="emi-donut__interest"
            strokeDasharray={`${interestShare} ${100 - interestShare}`}
          />
        )}
      </g>
    </svg>
  );
}
