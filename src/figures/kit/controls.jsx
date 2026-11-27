import { useId } from 'react';

// Shared, accessible controls for every figure. Use these instead of hand-rolled inputs so all figures
// look and behave alike (keyboard, labels, focus rings, touch targets of at least 32 px).

export function Slider({ label, value, min, max, step = 1, onChange, format = (v) => v, unit = '' }) {
  const id = useId();
  return (
    <div className="fk-slider">
      <label htmlFor={id} className="fk-slider__label">
        <span>{label}</span>
        <output htmlFor={id} className="fk-num">
          {format(value)}
          {unit ? ` ${unit}` : ''}
        </output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="fk-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** A row of mutually exclusive options. `options`: [{ value, label }] */
export function Segmented({ label, value, options, onChange }) {
  const id = useId();
  return (
    <div className="fk-seg">
      <span id={id} className="fk-seg__label">{label}</span>
      <div role="radiogroup" aria-labelledby={id} className="fk-seg__row">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className="fk-seg__btn"
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Button({ children, onClick, primary = false, disabled = false, ...rest }) {
  return (
    <button type="button" className={`fk-btn${primary ? ' fk-btn--primary' : ''}`} onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  );
}

/**
 * Transport for step-through figures. Pass the object from useStepper(), the total step count and a
 * caption for the current step (shown in an aria-live region so screen readers hear each step).
 */
export function StepControls({ stepper, count, caption }) {
  const { step, playing, play, pause, next, prev, reset } = stepper;
  return (
    <div className="fk-steps">
      <div className="fk-steps__row">
        <Button onClick={reset} aria-label="Back to the start">Reset</Button>
        <Button onClick={prev} disabled={step === 0} aria-label="Previous step">Back</Button>
        {playing ? (
          <Button onClick={pause} primary>Pause</Button>
        ) : (
          <Button onClick={play} primary>Play</Button>
        )}
        <Button onClick={next} disabled={step >= count - 1} aria-label="Next step">Next</Button>
        <span className="fk-steps__count fk-num">
          {step + 1} / {count}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={count - 1}
        value={step}
        onChange={(e) => stepper.setStep(Number(e.target.value))}
        aria-label="Step"
        className="fk-steps__scrub"
      />
      {caption && (
        <p className="fk-steps__caption" aria-live="polite">
          {caption}
        </p>
      )}
    </div>
  );
}

/** A labelled read-out, e.g. <Readout label="Current" value="13.9 mA" />. */
export function Readout({ label, value, tone }) {
  return (
    <div className={`fk-readout${tone ? ` fk-readout--${tone}` : ''}`}>
      <span className="fk-readout__label">{label}</span>
      <span className="fk-readout__value fk-num">{value}</span>
    </div>
  );
}
