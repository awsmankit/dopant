import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { WAVE_START, DATA_NAMES, evalHold } from './verifyModel.js';
import { useWidth, activate, MONO } from './layout.js';

// Aha: an assertion is checked at every clock edge and fails at the exact edge where the rule breaks,
// so the cause is one edge earlier, not a thousand cycles later at the scoreboard.

const N = WAVE_START.valid.length;

export default function AssertionWave() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [wave, setWave] = useState(WAVE_START);
  const r = evalHold(wave);

  const W = narrow ? 360 : 760;
  const nameW = narrow ? 78 : 130;
  const colW = (W - nameW - (narrow ? 14 : 30)) / N;
  const top = narrow ? 58 : 44;
  const rowH = narrow ? 36 : 38;
  const rows = ['clk', 'out_valid', 'out_ready', 'out_data', 'a_hold'];
  const H = top + rows.length * rowH + 30;
  const fs = narrow ? 11 : 12.5;
  const cx = (t) => nameW + t * colW;
  const ry = (i) => top + i * rowH;

  const toggle = (sig, t) =>
    setWave((w) => {
      const next = { valid: w.valid.slice(), ready: w.ready.slice(), data: w.data.slice() };
      if (sig === 'data') {
        if (next.valid[t]) next.data[t] = (next.data[t] + 1) % DATA_NAMES.length;
        return next;
      }
      next[sig][t] = next[sig][t] ? 0 : 1;
      if (sig === 'valid') next.data[t] = next.valid[t] ? (t > 0 && next.data[t - 1] !== null ? next.data[t - 1] : 0) : null;
      return next;
    });

  const bit = (sig, i) => {
    const vals = wave[sig];
    let d = '';
    const hi = ry(i) + 8;
    const lo = ry(i) + rowH - 8;
    vals.forEach((v, t) => {
      const y = v ? hi : lo;
      d += t === 0 ? `M${cx(0)},${y}` : `L${cx(t)},${y}`;
      d += `L${cx(t + 1)},${y}`;
    });
    return (
      <g>
        {vals.map((v, t) => (
          <rect key={`h${t}`} x={cx(t)} y={hi} width={colW} height={lo - hi} fill={signal.high} opacity={v ? 0.13 : 0} />
        ))}
        <path d={d} fill="none" stroke={ui.ink} strokeWidth="2" />
        {vals.map((v, t) => (
          <rect
            key={t} x={cx(t) + 1} y={ry(i) + 2} width={colW - 2} height={rowH - 4} fill="transparent" rx="4"
            className="vuf-cell" role="button" tabIndex={0}
            aria-label={`${sig === 'valid' ? 'out_valid' : 'out_ready'} at edge ${t + 1} is ${v}; press to flip`}
            onClick={() => toggle(sig, t)} onKeyDown={activate(() => toggle(sig, t))} style={{ cursor: 'pointer' }}
          />
        ))}
      </g>
    );
  };

  const fail = r.firstFail;
  const failMsg = fail >= 0
    ? `a_hold failed at edge ${fail + 1}: ${r.status[fail].why}. Look one edge back: at edge ${fail} out_valid was 1 and out_ready was 0, so the rule required the offer to stay.`
    : `a_hold holds at every edge. It had something to check at ${r.status.filter((s) => s.s === 'pass').length} edges; at the others out_valid && !out_ready was false the edge before, so there was nothing to check.`;

  return (
    <FigureFrame
      title="An assertion fails at the edge where the rule broke"
      kind="interactive"
      hint="Click any cell of out_valid or out_ready to flip it, or an out_data cell to change the value. Start by keeping out_valid high at edge 4."
      caption="The rule: once the stage offers data (out_valid) and the receiver is not ready, the offer must stay, with the same data, at the next edge. The assertion checks this at every edge, so it fails at the exact cycle the offer was withdrawn."
      description={`Waveform of out_valid, out_ready and out_data over ${N} clock edges, with the assertion a_hold evaluated at each edge. ${failMsg} The cover property c_stall (a stall followed by a transfer) was hit ${r.covers} times.`}
      controls={<Button onClick={() => setWave(WAVE_START)}>Reset the waveform</Button>}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Editable waveform with assertion results">
        <style>{'.vuf-cell:hover, .vuf-cell:focus-visible { fill: rgba(217, 98, 31, 0.12); outline: none; stroke: #d9621f; stroke-width: 1.5; }'}</style>
        <text x={8} y={18} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink}>
          {narrow ? 'a_hold: out_valid && !out_ready' : 'a_hold: assert property (out_valid && !out_ready |=> out_valid && $stable(out_data))'}
        </text>
        {narrow && <text x={8} y={34} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink}>{'  |=> out_valid && $stable(out_data)'}</text>}

        {rows.map((name, i) => (
          <text key={name} x={nameW - 8} y={ry(i) + rowH / 2 + 4} fontSize={fs} fontFamily={MONO} fontWeight={name === 'a_hold' ? 800 : 600} textAnchor="end" fill={name === 'a_hold' ? ui.accent : ui.ink}>
            {name}
          </text>
        ))}
        {/* clock: one rising edge at the right of each column */}
        <path
          d={Array.from({ length: N }, (_, t) => `${t === 0 ? 'M' : 'L'}${cx(t)},${ry(0) + rowH - 8} L${cx(t) + colW / 2},${ry(0) + rowH - 8} L${cx(t) + colW / 2},${ry(0) + 8} L${cx(t + 1)},${ry(0) + 8} L${cx(t + 1)},${ry(0) + rowH - 8}`).join(' ')}
          fill="none" stroke={ui.ink2} strokeWidth="1.5"
        />
        {Array.from({ length: N }, (_, t) => (
          <g key={t}>
            <line x1={cx(t + 1)} x2={cx(t + 1)} y1={ry(0) + 4} y2={ry(4) + rowH} stroke={ui.grid} strokeDasharray="3 3" />
            <text x={cx(t + 1)} y={H - 10} fontSize={fs - 2} textAnchor="middle" fill={ui.ink2}>{narrow ? t + 1 : `edge ${t + 1}`}</text>
          </g>
        ))}
        {bit('valid', 1)}
        {bit('ready', 2)}
        {/* data bus */}
        {wave.data.map((d, t) => {
          const y0 = ry(3) + 8;
          const y1 = ry(3) + rowH - 8;
          const valid = wave.valid[t];
          return (
            <g
              key={t} role="button" tabIndex={valid ? 0 : -1}
              aria-label={valid ? `out_data at edge ${t + 1} is ${DATA_NAMES[d]}; press to change` : `out_data at edge ${t + 1}: not valid`}
              onClick={() => toggle('data', t)} onKeyDown={activate(() => toggle('data', t))} style={{ cursor: valid ? 'pointer' : 'default' }}
            >
              <path d={`M${cx(t) + 3},${y0} L${cx(t + 1) - 3},${y0} L${cx(t + 1)},${(y0 + y1) / 2} L${cx(t + 1) - 3},${y1} L${cx(t) + 3},${y1} L${cx(t)},${(y0 + y1) / 2} Z`} fill={valid ? '#fff3df' : '#efe2c8'} stroke={ui.ink2} strokeWidth="1.2" className={valid ? 'vuf-cell' : undefined} />
              <text x={cx(t) + colW / 2} y={(y0 + y1) / 2 + 4} fontSize={fs - 1} fontFamily={MONO} textAnchor="middle" fill={valid ? ui.ink : ui.ink2}>{valid ? DATA_NAMES[d] : '–'}</text>
            </g>
          );
        })}
        {/* assertion row: result at each edge */}
        {r.status.map((s, t) => {
          const x = cx(t + 1);
          const y = ry(4) + rowH / 2;
          if (s.s === 'idle') return <circle key={t} cx={x} cy={y} r="2.5" fill={ui.ink2} />;
          const ok = s.s === 'pass';
          return (
            <g key={t}>
              <circle cx={x} cy={y} r={narrow ? 9 : 11} fill={ok ? ui.ok : ui.bad} />
              <text x={x} y={y + 4.5} fontSize={narrow ? 12 : 13} fontWeight="800" textAnchor="middle" fill="#fff">{ok ? '✓' : '✗'}</text>
            </g>
          );
        })}
        {fail >= 0 && (
          <g pointerEvents="none">
            <line x1={cx(fail + 1)} x2={cx(fail + 1)} y1={ry(1)} y2={ry(4) + rowH / 2 - 12} stroke={ui.bad} strokeWidth="2.5" />
            <path d={`M${cx(fail)},${ry(4) + rowH - 4} Q${(cx(fail) + cx(fail + 1)) / 2},${ry(4) + rowH + 6} ${cx(fail + 1) - 6},${ry(4) + rowH - 4}`} fill="none" stroke={ui.bad} strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx={cx(fail)} cy={ry(1) + rowH / 2} r={narrow ? 12 : 15} fill="none" stroke={ui.bad} strokeWidth="2" strokeDasharray="3 2" />
          </g>
        )}
      </svg>
      <div className={`fk-panel ${fail >= 0 ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">{fail >= 0 ? `Assertion a_hold failed at edge ${fail + 1}` : 'Assertion a_hold holds'}</p>
        <p>{failMsg}</p>
        <p className="fk-panel__meta">Cover c_stall (a stall, then a transfer): hit {r.covers} {r.covers === 1 ? 'time' : 'times'}. A cover that is never hit means the check above was never really exercised.</p>
      </div>
    </FigureFrame>
  );
}
