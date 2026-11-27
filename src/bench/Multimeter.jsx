import SevenSeg from './SevenSeg.jsx';

const MODES = [
  { id: 'off', label: 'Off', spoken: 'off' },
  { id: 'V', label: 'V⎓', spoken: 'DC volts' },
  { id: 'mA', label: 'mA', spoken: 'DC milliamps' },
];

const POINT_NAMES = { P: 'P', A: 'A', B: 'B', G: 'G' };

export default function Multimeter({ bench, reading, dispatch, allowedModes, canRecord, onRecord }) {
  const { mode, red, black, activeProbe } = bench.meter;
  const spokenUnit = reading.unit === 'mA' ? 'milliamps' : 'volts';
  const spoken = reading.idle
    ? mode === 'off'
      ? 'Meter off'
      : 'Place both probes to read a voltage'
    : reading.overload
      ? 'Overload'
      : `${reading.text} ${spokenUnit}`;

  return (
    <section className="meter" aria-label="Multimeter">
      <div className="meter__face">
        <div className="meter__lcd">
          <span className="sr-only" role="status" aria-live="polite">{spoken}</span>
          <span className="meter__ann" aria-hidden="true">{mode !== 'off' ? 'DC' : ''}</span>
          <SevenSeg text={mode === 'off' ? '    ' : reading.text} dim={mode === 'off'} />
          <span className="meter__unit" aria-hidden="true">{reading.unit}</span>
        </div>

        <div className="meter__dial" role="radiogroup" aria-label="Measurement mode">
          {MODES.map((m) => {
            const allowed = m.id === 'off' || allowedModes.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                aria-label={m.spoken}
                disabled={!allowed}
                className="meter__mode"
                onClick={() => dispatch({ type: 'setMode', mode: m.id })}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="meter__leads">
        {mode === 'V' ? (
          <>
            <p className="meter__hint">
              Choose a probe, then click a test point on the board.
            </p>
            <div className="meter__probe-row" role="radiogroup" aria-label="Probe to place">
              {['red', 'black'].map((probe) => {
                const at = probe === 'red' ? red : black;
                return (
                  <button
                    key={probe}
                    type="button"
                    role="radio"
                    aria-checked={activeProbe === probe}
                    className={`probe-chip probe-chip--${probe}`}
                    onClick={() => dispatch({ type: 'selectProbe', probe })}
                  >
                    <span className="probe-chip__dot" aria-hidden="true" />
                    {probe === 'red' ? 'Red' : 'Black'} probe
                    <span className="probe-chip__at">{at ? `on ${POINT_NAMES[at]}` : 'not placed'}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : mode === 'mA' ? (
          <p className="meter__hint">
            Measuring current: the meter is wired into the loop at J1, so every bit of
            current in the circuit passes through it.
          </p>
        ) : (
          <p className="meter__hint">Turn the dial to choose what to measure.</p>
        )}

        {canRecord && (
          <button
            type="button"
            className="btn btn--record"
            onClick={onRecord}
            disabled={reading.value === null}
          >
            Record reading
          </button>
        )}
      </div>
    </section>
  );
}
