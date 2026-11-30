import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { STATES, traceTwoBit, traceOneBit, misses, DEFAULT_TRACE } from './branchModel.js';

// The two-bit saturating counter as a four-state machine above a 12-execution trace. The learner clicks
// a state to choose where the counter starts and clicks any outcome in the trace to flip it between
// taken and not taken; the trace, the misses and the highlighted transition update at once.

const N = DEFAULT_TRACE.length;
const PRESETS = {
  loop: DEFAULT_TRACE,
  alt: Array.from({ length: N }, (_, i) => i % 2 === 0),
  twice: [true, true, true, true, false, false, true, true, true, true, true, true],
};
const T_COL = signal.high; // taken
const N_COL = signal.low; // not taken

export default function BranchPredictorFsm() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const W = narrow ? 360 : 680;
  const [outcomes, setOutcomes] = useState(DEFAULT_TRACE);
  const [start, setStart] = useState(3);
  const [preset, setPreset] = useState('loop');
  const stepper = useStepper(N, { intervalMs: 800 });
  const k = stepper.step;

  const rows = traceTwoBit(outcomes, start);
  const one = traceOneBit(outcomes, start >= 2); // the one-bit predictor starts with the same prediction
  const m2 = misses(rows);
  const m1 = misses(one);
  const row = rows[k];

  // FSM geometry
  const fsmY = 92;
  const r = narrow ? 23 : 32;
  const loopW = narrow ? 22 : 34;
  const left = narrow ? r + loopW + 6 : 110;
  const gap = (W - 2 * left) / 3;
  const cx = (s) => left + s * gap;

  // Trace geometry
  const tY = narrow ? 196 : 200;
  const labelW = narrow ? 70 : 132;
  const colW = (W - labelW - 8) / N;
  const colX = (i) => labelW + i * colW;
  const rowH = narrow ? 26 : 28;
  const H = tY + rowH * 6 + 10;

  const flip = (i) => {
    setPreset(null);
    setOutcomes((o) => o.map((v, j) => (j === i ? !v : v)));
    stepper.setStep(i);
  };
  const choosePreset = (p) => {
    setPreset(p);
    setOutcomes(PRESETS[p]);
    stepper.reset();
  };

  const arcActive = (from, taken) => row.state === from && row.taken === taken;
  const fs = narrow ? 11.5 : 12.5;

  // arc between neighbouring states: taken arcs above (rightwards), not-taken below (leftwards)
  const arc = (from, taken) => {
    const to = taken ? from + 1 : from - 1;
    const x1 = cx(from) + (taken ? r * 0.55 : -r * 0.55);
    const x2 = cx(to) + (taken ? -r * 0.55 : r * 0.55);
    const yy = taken ? fsmY - r * 0.84 : fsmY + r * 0.84;
    const bend = taken ? -30 : 30;
    return `M${x1},${yy} Q${(x1 + x2) / 2},${yy + bend} ${x2},${yy}`;
  };
  const loop = (s, taken) => {
    const x = cx(s);
    const dir = taken ? 1 : -1;
    const y0 = fsmY - 8;
    const y1 = fsmY + 8;
    const xo = x + dir * r;
    return `M${xo},${y0} C${xo + dir * loopW},${y0 - 24} ${xo + dir * loopW},${y1 + 24} ${xo},${y1}`;
  };

  const caption = row.hit
    ? `Execution ${k + 1}: the counter is ${row.state} (${STATES[row.state].name.toLowerCase()}), so it predicts ${row.prediction ? 'taken' : 'not taken'}. The branch was ${row.taken ? 'taken' : 'not taken'}: correct. The counter ${row.next === row.state ? 'stays at' : 'moves to'} ${row.next}.`
    : `Execution ${k + 1}: the counter is ${row.state}, so it predicts ${row.prediction ? 'taken' : 'not taken'}, but the branch was ${row.taken ? 'taken' : 'not taken'}: a misprediction. The counter moves to ${row.next}${row.next >= 2 === row.prediction ? ', yet the prediction does not flip: one surprise is not enough' : ', and now the prediction flips'}.`;

  return (
    <FigureFrame
      title="A two-bit counter shrugs off one surprise"
      kind="interactive"
      hint="Click any outcome in the trace to flip it between taken and not taken, or click a state to start the counter there."
      caption="A loop branch is taken nine times, then not taken once at the exit. The two-bit counter mispredicts only the exit, because one not-taken outcome moves it from 3 to 2, which still predicts taken. A one-bit predictor would also miss the first branch of the next loop."
      description={`State diagram of a two-bit saturating counter with states 0 (strongly not taken), 1 (weakly not taken), 2 (weakly taken) and 3 (strongly taken). States 0 and 1 predict not taken, 2 and 3 predict taken. A taken outcome adds 1 up to 3, a not-taken outcome subtracts 1 down to 0. Below, a trace of ${N} executions starting at state ${start}, with outcomes ${outcomes.map((t) => (t ? 'T' : 'N')).join(' ')}. The counter values are ${rows.map((x) => x.state).join(', ')}. The two-bit counter mispredicts ${m2} of ${N}; a one-bit predictor would mispredict ${m1}.`}
      controls={
        <>
          <Readout label="Two-bit counter accuracy" value={`${N - m2} of ${N} right (${Math.round((100 * (N - m2)) / N)} %)`} tone={m2 <= 1 ? 'good' : m2 >= 5 ? 'bad' : undefined} />
          <Readout label="One-bit (last outcome) accuracy" value={`${N - m1} of ${N} right`} />
          <Segmented
            label="Outcome pattern"
            value={preset}
            onChange={choosePreset}
            options={[
              { value: 'loop', label: 'Loop exit' },
              { value: 'twice', label: 'Two not-taken' },
              { value: 'alt', label: 'Alternating' },
            ]}
          />
          <StepControls stepper={stepper} count={N} caption={caption} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two-bit counter state diagram and trace">
          <defs>
            {[
              ['bp-arT', T_COL],
              ['bp-arN', N_COL],
              ['bp-arG', ui.ink2],
            ].map(([id, c]) => (
              <marker key={id} id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={c} />
              </marker>
            ))}
          </defs>

          {/* prediction bands */}
          <rect x={4} y={fsmY - r - 46} width={W / 2 - 6} height={2 * r + 92} rx="12" fill={N_COL} opacity="0.07" />
          <rect x={W / 2 + 2} y={fsmY - r - 46} width={W / 2 - 6} height={2 * r + 92} rx="12" fill={T_COL} opacity="0.08" />
          <text x={12} y={fsmY - r - 30} fontSize={fs} fontWeight="700" fill={N_COL}>predicts not taken</text>
          <text x={W - 12} y={fsmY - r - 30} fontSize={fs} fontWeight="700" fill={T_COL} textAnchor="end">predicts taken</text>
          <line x1={W / 2} x2={W / 2} y1={fsmY - r - 40} y2={fsmY + r + 30} stroke={ui.ink2} strokeDasharray="3 4" />

          {/* arcs */}
          {[0, 1, 2].map((s) => (
            <path key={`t${s}`} d={arc(s, true)} fill="none" stroke={arcActive(s, true) ? T_COL : ui.ink2} strokeWidth={arcActive(s, true) ? 3.5 : 1.5} opacity={arcActive(s, true) ? 1 : 0.6} markerEnd={`url(#${arcActive(s, true) ? 'bp-arT' : 'bp-arG'})`} />
          ))}
          {[1, 2, 3].map((s) => (
            <path key={`n${s}`} d={arc(s, false)} fill="none" stroke={arcActive(s, false) ? N_COL : ui.ink2} strokeWidth={arcActive(s, false) ? 3.5 : 1.5} opacity={arcActive(s, false) ? 1 : 0.6} markerEnd={`url(#${arcActive(s, false) ? 'bp-arN' : 'bp-arG'})`} />
          ))}
          <path d={loop(3, true)} fill="none" stroke={arcActive(3, true) ? T_COL : ui.ink2} strokeWidth={arcActive(3, true) ? 3.5 : 1.5} opacity={arcActive(3, true) ? 1 : 0.6} markerEnd={`url(#${arcActive(3, true) ? 'bp-arT' : 'bp-arG'})`} />
          <path d={loop(0, false)} fill="none" stroke={arcActive(0, false) ? N_COL : ui.ink2} strokeWidth={arcActive(0, false) ? 3.5 : 1.5} opacity={arcActive(0, false) ? 1 : 0.6} markerEnd={`url(#${arcActive(0, false) ? 'bp-arN' : 'bp-arG'})`} />
          {[0, 1, 2].map((s) => (
            <text key={`tl${s}`} x={(cx(s) + cx(s + 1)) / 2} y={fsmY - r - 14} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={T_COL}>taken +1</text>
          ))}
          {[1, 2, 3].map((s) => (
            <text key={`nl${s}`} x={(cx(s) + cx(s - 1)) / 2} y={fsmY + r + 24} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={N_COL}>not taken −1</text>
          ))}

          {/* states: click to choose the starting value */}
          {STATES.map((st) => {
            const isNow = row.state === st.value;
            const isStart = start === st.value;
            return (
              <g
                key={st.value}
                role="button"
                tabIndex={0}
                aria-label={`Start the counter at ${st.value}, ${st.name}`}
                aria-pressed={isStart}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  setStart(st.value);
                  stepper.reset();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setStart(st.value);
                    stepper.reset();
                  }
                }}
              >
                <circle cx={cx(st.value)} cy={fsmY} r={r + 8} fill="transparent" />
                <circle
                  cx={cx(st.value)}
                  cy={fsmY}
                  r={r}
                  fill={isNow ? (st.predict ? T_COL : N_COL) : '#fffaf0'}
                  stroke={st.predict ? T_COL : N_COL}
                  strokeWidth={isNow ? 3 : 2}
                  style={{ transition: 'fill 200ms' }}
                />
                {isStart && <circle cx={cx(st.value)} cy={fsmY} r={r + 5} fill="none" stroke={ui.ink} strokeWidth="1.5" strokeDasharray="4 3" />}
                <text x={cx(st.value)} y={fsmY + 2} textAnchor="middle" fontSize={narrow ? 20 : 24} fontWeight="800" fill={isNow ? '#fff' : ui.ink} className="fk-num">{st.value}</text>
                <text x={cx(st.value)} y={fsmY + (narrow ? 15 : 18)} textAnchor="middle" fontSize={narrow ? 9 : 10.5} fontWeight="700" fill={isNow ? '#fff' : ui.ink2}>{st.short}</text>
              </g>
            );
          })}
          <text x={W / 2} y={fsmY + r + 46} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>dashed ring = starting value (click a state to change it)</text>

          {/* trace */}
          {[
            ['execution', 0],
            ['counter', 1],
            ['predicts', 2],
            [narrow ? 'actual' : 'actual (click)', 3],
          ].map(([t, i]) => (
            <text key={t} x={4} y={tY + i * rowH + rowH / 2 + 4} fontSize={fs} fontWeight="700" fill={i === 3 ? ui.accent : ui.ink2}>{t}</text>
          ))}
          <text x={4} y={tY + 4 * rowH + rowH / 2 + 6} fontSize={fs} fontWeight="700" fill={ui.ink2}>{narrow ? 'two-bit' : 'two-bit result'}</text>
          <text x={4} y={tY + 5 * rowH + rowH / 2 + 6} fontSize={fs} fontWeight="700" fill={ui.ink2} opacity="0.75">{narrow ? 'one-bit' : 'one-bit would'}</text>
          <line x1={labelW} x2={W - 4} y1={tY + 5 * rowH + 2} y2={tY + 5 * rowH + 2} stroke={ui.grid} />
          {rows.map((rw, i) => {
            const x = colX(i);
            const sel = i === k;
            return (
              <g key={i}>
                {sel && <rect x={x + 1} y={tY - 2} width={colW - 2} height={rowH * 6 + 4} rx="5" fill={ui.accent} opacity="0.12" />}
                <g style={{ cursor: 'pointer' }} onClick={() => stepper.setStep(i)}>
                  <rect x={x} y={tY} width={colW} height={rowH * 3} fill="transparent" />
                  <text x={x + colW / 2} y={tY + rowH / 2 + 4} textAnchor="middle" fontSize={fs} fill={ui.ink2} className="fk-num">{i + 1}</text>
                  <text x={x + colW / 2} y={tY + rowH * 1.5 + 4} textAnchor="middle" fontSize={fs + 1} fontWeight="700" fill={ui.ink} className="fk-num">{rw.state}</text>
                  <text x={x + colW / 2} y={tY + rowH * 2.5 + 4} textAnchor="middle" fontSize={fs + 1} fontWeight="700" fill={rw.prediction ? T_COL : N_COL}>{rw.prediction ? 'T' : 'N'}</text>
                </g>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`Execution ${i + 1}: actual outcome ${rw.taken ? 'taken' : 'not taken'}. Press to flip.`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => flip(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      flip(i);
                    }
                  }}
                >
                  <rect x={x + 2} y={tY + rowH * 3 + 2} width={colW - 4} height={rowH - 4} rx="5" fill={rw.taken ? T_COL : N_COL} stroke={ui.ink} strokeWidth={sel ? 1.5 : 0} />
                  <text x={x + colW / 2} y={tY + rowH * 3.5 + 4.5} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill="#fff">{rw.taken ? 'T' : 'N'}</text>
                </g>
                <text x={x + colW / 2} y={tY + rowH * 4.5 + 6} textAnchor="middle" fontSize={fs + 3} fontWeight="800" fill={rw.hit ? ui.ok : ui.bad}>{rw.hit ? '✓' : '✗'}</text>
                <text x={x + colW / 2} y={tY + rowH * 5.5 + 6} textAnchor="middle" fontSize={fs + 1} fontWeight="700" fill={one[i].hit ? ui.ok : ui.bad} opacity="0.7">{one[i].hit ? '✓' : '✗'}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
