import { formatOhms } from '../sim/resistors.js';

const SERIES_COLORS = { 1000: '#1e2b45', 2200: '#c8102e', 4700: '#2e7d4f' };
const colorFor = (ohms) => SERIES_COLORS[ohms] ?? '#5b6478';

const W = 320;
const H = 200;
const M = { l: 40, r: 12, t: 12, b: 32 };
const X_MAX = 12;

function Plot({ entries }) {
  const yMax = Math.max(12, Math.ceil(Math.max(...entries.map((e) => e.value)) / 2) * 2);
  const x = (v) => M.l + (v / X_MAX) * (W - M.l - M.r);
  const y = (mA) => H - M.b - (mA / yMax) * (H - M.t - M.b);
  const resistances = [...new Set(entries.map((e) => e.ohms))];
  const yStep = yMax > 16 ? 4 : 2;

  return (
    <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Plot of current against supply voltage for each resistor you recorded">
      {Array.from({ length: X_MAX / 2 + 1 }, (_, i) => i * 2).map((v) => (
        <g key={`x${v}`}>
          <line x1={x(v)} y1={M.t} x2={x(v)} y2={H - M.b} className="plot__grid" />
          <text x={x(v)} y={H - M.b + 14} className="plot__tick">{v}</text>
        </g>
      ))}
      {Array.from({ length: yMax / yStep + 1 }, (_, i) => i * yStep).map((v) => (
        <g key={`y${v}`}>
          <line x1={M.l} y1={y(v)} x2={W - M.r} y2={y(v)} className="plot__grid" />
          <text x={M.l - 6} y={y(v) + 3} className="plot__tick plot__tick--y">{v}</text>
        </g>
      ))}
      <text x={(W + M.l) / 2} y={H - 4} className="plot__axis">supply voltage (V)</text>
      <text x={10} y={(H - M.b) / 2} className="plot__axis" transform={`rotate(-90 10 ${(H - M.b) / 2})`}>current (mA)</text>

      {resistances.map((ohms) => {
        // The ideal Ohm's-law line, clipped to the plot.
        const vEnd = Math.min(X_MAX, (yMax * ohms) / 1000);
        return (
          <line
            key={`line${ohms}`}
            x1={x(0)} y1={y(0)}
            x2={x(vEnd)} y2={y((vEnd / ohms) * 1000)}
            stroke={colorFor(ohms)}
            className="plot__fit"
          />
        );
      })}
      {entries.map((e) => (
        <circle key={e.id} cx={x(e.supplyVolts)} cy={y(e.value)} r="4" fill={colorFor(e.ohms)} className="plot__pt" />
      ))}
    </svg>
  );
}

export default function Notebook({ entries, onClear }) {
  const currentEntries = entries.filter((e) => e.mode === 'mA' && e.led === 'none');
  return (
    <section className="notebook" aria-label="Lab notebook">
      <div className="notebook__head">
        <h3 className="pad__subhead">Lab notebook</h3>
        {entries.length > 0 && (
          <button type="button" className="link-btn" onClick={onClear}>Clear readings</button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="small">No readings yet. Press Record reading on the meter to note one down.</p>
      ) : (
        <>
          {currentEntries.length > 0 && <Plot entries={currentEntries} />}
          <table className="readings">
            <caption className="sr-only">Recorded readings</caption>
            <thead>
              <tr><th scope="col">Supply</th><th scope="col">R1</th><th scope="col">Reading</th></tr>
            </thead>
            <tbody>
              {entries.slice(-8).map((e) => (
                <tr key={e.id}>
                  <td className="num">{e.supplyVolts.toFixed(1)} V</td>
                  <td className="num">
                    <span className="swatch" style={{ background: colorFor(e.ohms) }} aria-hidden="true" />
                    {formatOhms(e.ohms)}
                  </td>
                  <td className="num">{e.text} {e.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
