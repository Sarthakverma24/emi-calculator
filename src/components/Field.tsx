import { useId, type ReactNode } from 'react';

export interface SliderConfig {
  min: number;
  max: number;
  step: number;
  /** Current numeric value, or null when the text box isn't a valid number. */
  value: number | null;
  onChange: (value: number) => void;
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
  hint?: ReactNode;
  prefix?: string;
  suffix?: string;
  /** Rendered on the right of the label row (e.g. the Years/Months toggle). */
  labelAddon?: ReactNode;
  slider?: SliderConfig;
  inputMode?: 'decimal' | 'numeric';
}

/** Label + text input + optional slider + hint/error, wired up for assistive tech. */
export function Field({
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  prefix,
  suffix,
  labelAddon,
  slider,
  inputMode = 'decimal',
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  let fill = 0;
  let sliderValue = 0;
  if (slider) {
    sliderValue = clamp(slider.value ?? slider.min, slider.min, slider.max);
    fill = ((sliderValue - slider.min) / (slider.max - slider.min)) * 100;
  }

  return (
    <div className="emi-field" data-invalid={error ? 'true' : undefined}>
      <div className="emi-field__head">
        <label htmlFor={id}>{label}</label>
        {labelAddon}
      </div>

      <div className="emi-input">
        {prefix && (
          <span className="emi-input__affix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
        />
        {suffix && (
          <span className="emi-input__affix" aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>

      {slider && (
        <input
          className="emi-slider"
          type="range"
          aria-label={`${label} slider`}
          min={slider.min}
          max={slider.max}
          step={slider.step}
          value={sliderValue}
          style={{ ['--fill' as string]: `${fill}%` }}
          onChange={(event) => slider.onChange(Number(event.target.value))}
        />
      )}

      {hint && (
        <p id={hintId} className="emi-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="emi-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
