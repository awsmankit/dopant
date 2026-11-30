import SevenSeg from './SevenSeg.jsx';

const MODES = [
  { id: 'off', label: 'Off', spoken: 'off' },
  { id: 'V', label: 'V⎓', spoken: 'DC volts' },
  { id: 'mA', label: 'mA', spoken: 'DC milliamps' },
];

const POINT_NAMES = { P: 'P', A: 'A', B: 'B', G: 'G' };

// The meter's input jacks, as on a real handheld meter: black lead always in COM, red lead in mA for
// current or in VΩ for voltage. Drawn by Dopant; for looks only.
function Jacks({ mode }) {
  const jacks = [
    { x: 40, label: 'mA', ring: '#c8102e', plug: mode === 'mA' ? '#c8102e' : null },
    { x: 120, label: 'COM', ring: '#2a2a2c', plug: mode === 'off' ? null : '#1f1f22' },
    { x: 200, label: 'VΩ', ring: '#c8102e', plug: mode === 'V' ? '#c8102e' : null },
  ];
  return (
    <svg viewBox="0 0 240 64" aria-hidden="true" style={{ display: 'block', width: '100%', height: 'auto', maxHeight: 70 }}>
      <defs>
        <radialGradient id="mm-socket" cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#3b3e44" />
          <stop offset="1" stopColor="#0d0e10" />
        </radialGradient>
      </defs>
      {jacks.map((j) => (
        <g key={j.label}>
          <circle cx={j.x} cy="24" r="15" fill={j.ring} stroke="#000" strokeOpacity="0.45" />
          <circle cx={j.x} cy="24" r="10" fill="url(#mm-socket)" />
          <circle cx={j.x} cy="24" r="3" fill="#8d9197" />
          {j.plug && (
            <g>
              <circle cx={j.x} cy="24" r="11.5" fill={j.plug} stroke={j.plug === "#1f1f22" ? "#6b6f75" : "#000"} strokeOpacity="0.6" strokeWidth="1.5" />
              <circle cx={j.x - 3.5} cy="20.5" r="3.5" fill="#fff" opacity="0.28" />
              <circle cx={j.x} cy="24" r="5" fill="#000" opacity="0.25" />
            </g>
          )}
          <text x={j.x} y="56" textAnchor="middle" fontSize="12" fontWeight="700" fill="#e9ebee" fontFamily="system-ui, sans-serif">{j.label}</text>
        </g>
      ))}
    </svg>
  );
}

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
      <div className="meter__face" style={{ backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.07), rgba(0,0,0,0.18))' }}>
        <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, letterSpacing: '0.12em', fontWeight: 700, color: '#b9bec6' }}>
          <span>DIGITAL MULTIMETER</span>
          <span>DC</span>
        </div>
        <div className="meter__lcd" style={{ backgroundImage: 'linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0) 45%)' }}>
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
        <Jacks mode={mode} />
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
