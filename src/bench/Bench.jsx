import BoardSvg from './BoardSvg.jsx';
import Multimeter from './Multimeter.jsx';
import { SUPPLIES } from './benchState.js';
import { colorBands, formatOhms } from '../sim/resistors.js';
import { LIMITS } from '../sim/ledCircuit.js';

function benchNotes(bench, result) {
  const notes = [];
  const mA = result.current * 1000;
  if (result.shortCircuit) {
    notes.push({ tone: 'danger', text: 'Short circuit: a bare wire runs straight across the supply.' });
  }
  if (bench.ledBlown) {
    notes.push({
      tone: 'danger',
      text: 'LED1 has failed. Too much current overheated it and it no longer conducts.',
      action: { label: 'Fit a new LED', type: 'replaceLed' },
    });
  }
  if (bench.resistorBurnt) {
    notes.push({
      tone: 'danger',
      text: 'R1 burnt out. It was turning more than four times its 0.25 W rating into heat.',
      action: { label: 'Fit a new resistor', type: 'replaceResistor' },
    });
  }
  if (result.warnings.includes('led-over-rating')) {
    notes.push({
      tone: 'warn',
      text: `LED1 is carrying ${mA.toFixed(1)} mA, over its 30 mA maximum. It runs hot and will fail early.`,
    });
  }
  if (result.warnings.includes('led-reverse-over-rating')) {
    notes.push({
      tone: 'warn',
      text: `LED1 is reversed with ${bench.supplyVolts.toFixed(1)} V across it, more than its 5 V reverse rating. A real LED can be damaged this way.`,
    });
  } else if (bench.led === 'reverse' && !bench.ledBlown) {
    notes.push({ tone: 'info', text: 'LED1 is in backwards, so it blocks current.' });
  }
  if (result.warnings.includes('resistor-hot')) {
    notes.push({
      tone: 'warn',
      text: `R1 is turning ${(result.pResistor * 1000).toFixed(0)} mW into heat, over its 250 mW rating. It would be too hot to touch.`,
    });
  }
  if (!bench.switchClosed) {
    notes.push({ tone: 'info', text: 'S1 is open. The loop is broken, so no current flows.' });
  }
  return notes;
}

function Gauge({ label, value, limit, unit }) {
  const ratio = Math.min(1.2, value / limit);
  const over = value > limit;
  return (
    <div className={`gauge${over ? ' gauge--over' : ''}`}>
      <div className="gauge__head">
        <span>{label}</span>
        <span className="num">
          {value.toFixed(unit === 'mA' ? 1 : 0)} {unit} <span className="gauge__limit">of {limit} {unit} max</span>
        </span>
      </div>
      <div className="gauge__track" aria-hidden="true">
        <div className="gauge__fill" style={{ width: `${(ratio / 1.2) * 100}%` }} />
        <div className="gauge__mark" style={{ left: `${100 / 1.2}%` }} />
      </div>
    </div>
  );
}

function ResistorPicker({ bench, choices, dispatch }) {
  const index = choices.indexOf(bench.ohms);
  const step = (d) => {
    const next = choices[Math.min(choices.length - 1, Math.max(0, index + d))];
    dispatch({ type: 'setOhms', ohms: next });
  };
  return (
    <div className="control">
      <label className="control__label" htmlFor="resistor-select">Resistor R1</label>
      <div className="stepper">
        <button type="button" className="stepper__btn" onClick={() => step(-1)} disabled={index <= 0} aria-label="Smaller resistor">−</button>
        <select
          id="resistor-select"
          value={bench.ohms}
          onChange={(e) => dispatch({ type: 'setOhms', ohms: Number(e.target.value) })}
        >
          {choices.map((ohms) => (
            <option key={ohms} value={ohms}>
              {ohms === 0 ? 'Plain wire (0 Ω)' : formatOhms(ohms)}
            </option>
          ))}
        </select>
        <button type="button" className="stepper__btn" onClick={() => step(1)} disabled={index >= choices.length - 1} aria-label="Larger resistor">+</button>
      </div>
      {bench.ohms > 0 && (
        <p className="control__note">
          Bands: {colorBands(bench.ohms).map((b) => b.name).join(', ')}
        </p>
      )}
    </div>
  );
}

export default function Bench({ bench, result, reading, dispatch, canRecord, onRecord }) {
  const { config } = bench;
  const supply = SUPPLIES[config.supply];
  const notes = benchNotes(bench, result);

  return (
    <div className="bench">
      <div className="bench__board">
        <BoardSvg bench={bench} result={result} dispatch={dispatch} />
        <p className="bench__legend">
          Moving dots show conventional current, from + to −. Part artwork: Fritzing project, CC-BY-SA 3.0;
          the USB charger, bench supply and probes are drawn by Dopant.
        </p>
        <details className="bench__labels">
          <summary>
            <span>Labels on the bench:</span> S1, R1, J1, P, A, B, G, COM, mA, V, DC
          </summary>
          <dl>
            <div><dt>S1</dt><dd>The switch. Closed, current can flow round the loop; open, it cannot.</dd></div>
            <div><dt>R1</dt><dd>The resistor. Its value is printed beside it: 1 kΩ is 1,000 ohms (k means a thousand).</dd></div>
            <div><dt>J1</dt><dd>A gap in the loop where the meter's two probes plug in, so all the current flows through the meter.</dd></div>
            <div><dt>P, A, B, G</dt><dd>Named points on the board. P is the supply's + side, G is ground (the − side, 0 V), A and B are the two ends of the resistor and switch.</dd></div>
            <div><dt>COM, mA, VΩ</dt><dd>The meter's sockets. The black lead always goes in COM. The red lead goes in mA to measure current in milliamps, or VΩ to measure volts.</dd></div>
            <div><dt>V, mA</dt><dd>V is volts, how hard the supply pushes. mA is milliamps, thousandths of an amp, the unit of current.</dd></div>
            <div><dt>DC</dt><dd>Direct current: the supply pushes steadily one way, like a battery.</dd></div>
            <div><dt>LED1</dt><dd>A light-emitting diode, a small lamp that lets current through one way only.</dd></div>
            <div><dt>USB charger</dt><dd>A common 5 V power source: USB is the standard plug on phone chargers and computers.</dd></div>
          </dl>
        </details>
      </div>

      <div className="bench__notes" aria-live="polite">
        {notes.map((n) => (
          <div key={n.text} className={`note note--${n.tone}`}>
            <span>{n.text}</span>
            {n.action && (
              <button type="button" className="btn btn--small" onClick={() => dispatch({ type: n.action.type })}>
                {n.action.label}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="bench__row">
        <div className="bench__controls">
          <div className="control">
            {supply.adjustable ? (
              <>
                <label className="control__label" htmlFor="supply-volts">
                  Supply voltage <output className="num">{bench.supplyVolts.toFixed(1)} V</output>
                </label>
                <input
                  id="supply-volts"
                  type="range"
                  min={supply.min}
                  max={supply.max}
                  step={supply.step}
                  value={bench.supplyVolts}
                  onChange={(e) => dispatch({ type: 'setVolts', volts: Number(e.target.value) })}
                />
              </>
            ) : (
              <>
                <span className="control__label">Supply</span>
                <span className="control__value">{supply.label}, {supply.volts} V</span>
              </>
            )}
          </div>

          {config.resistorChoices ? (
            <ResistorPicker bench={bench} choices={config.resistorChoices} dispatch={dispatch} />
          ) : (
            <div className="control">
              <span className="control__label">Resistor R1</span>
              <span className="control__value">{formatOhms(bench.ohms)}</span>
            </div>
          )}

          <div className="control control--buttons">
            {config.allowSwitch !== false && (
              <button type="button" className="btn" onClick={() => dispatch({ type: 'toggleSwitch' })}>
                {bench.switchClosed ? 'Open switch' : 'Close switch'}
              </button>
            )}
            {config.allowFlip && (
              <button type="button" className="btn" onClick={() => dispatch({ type: 'flipLed' })} disabled={bench.ledBlown}>
                Turn LED around
              </button>
            )}
          </div>

          {config.showPower && (
            <div className="control">
              <span className="control__label">Heat check</span>
              {bench.ohms > 0 && (
                <Gauge label="R1 power" value={result.pResistor * 1000} limit={LIMITS.resistorRating * 1000} unit="mW" />
              )}
              {bench.led !== 'none' && (
                <Gauge label="LED1 current" value={Number.isFinite(result.current) ? result.current * 1000 : 0} limit={LIMITS.ledMaxCurrent * 1000} unit="mA" />
              )}
            </div>
          )}
        </div>

        <Multimeter
          bench={bench}
          reading={reading}
          dispatch={dispatch}
          allowedModes={config.meterModes ?? ['V', 'mA']}
          canRecord={canRecord}
          onRecord={onRecord}
        />
      </div>
    </div>
  );
}
