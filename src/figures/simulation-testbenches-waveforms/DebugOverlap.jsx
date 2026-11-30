import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { X, runTestbench, valueAt, formatState, stateDifferences } from './simModel.js';
import { WaveView } from './WaveView.jsx';
import { viewLayout, useWidth, MONO } from './viewLayout.js';

// A deliberate bug to find: the detector restarts at S0 after a match instead of falling back to S1.
// The checker fails at 95 ns. The learner walks the cursor back, comparing the DUT's state with the
// state the specification predicts (worked out by hand; here, the good design's state), until the
// first place they differ.

const BAD = runTestbench({ bug: 'overlap' });
const DIFF = stateDifferences();
const FIRST = DIFF.first; // 65 ns
const MISMATCH = BAD.firstMismatch; // 95 ns
const bit = (v) => (v === X ? 'x' : String(v));
const name = (s) => `${formatState(s, 'hex')} (${s})`;

function explain(t) {
  const got = valueAt(DIFF.bad, t);
  const want = valueAt(DIFF.good, t);
  const differs = got !== want;
  if (t >= MISMATCH - 5 && t < MISMATCH) {
    return { title: `${t} ns: the values the checker read at 95 ns`, body: `MISMATCH at 95 ns: x = 1, z = 0, expected 1. z depends on state and x. x is right, so look at state: ${name(got)} where the specification predicts ${name(want)}. Drag the cursor left to find where state first went wrong.`, tone: 'bad' };
  }
  if (t >= FIRST && t < FIRST + 10) {
    return { title: `Found it: state first differs at the ${FIRST} ns edge`, body: `Just before ${FIRST} ns the machine was in S101 with x = 1 and z = 1, all correct. At the edge it went to S0, where the specification says S1, so the overlap with the next 1011 is lost. The line to fix is the S101 case: next = S0 should be next = S1.`, tone: 'ok' };
  }
  if (differs && t < MISMATCH) return { title: `${t} ns: state ${name(got)}, predicted ${name(want)}`, body: 'They already differ here. Keep walking left until they agree.' };
  if (!differs && t < FIRST) return { title: `${t} ns: state ${name(got)} agrees with the prediction`, body: `Everything still agrees. Move right, towards the failure, and stop at the first clock edge where state and the prediction part.` };
  return { title: `${t} ns: state ${name(got)}, predicted ${name(want)}`, body: t > MISMATCH ? 'Later failures are usually knock-on effects. Start from the first mismatch, just before 95 ns, and walk back.' : 'Compare state with the prediction at each rising edge.' };
}

export default function DebugOverlap() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [t, setT] = useState(93);
  const L = viewLayout({ narrow, rows: 6, t0: 20, t1: 140, legend: false });
  const rows = [
    { key: 'x', name: 'x', wave: BAD.waves.x, kind: 'bit', fmt: bit },
    { key: 'state', name: narrow ? 'state' : 'dut.state', wave: DIFF.bad, kind: 'bus', fmt: (v) => formatState(v, 'hex') },
    { key: 'pred', name: narrow ? 'predicted' : 'spec predicts', wave: DIFF.good, kind: 'bus', fmt: (v) => formatState(v, 'hex'), ghost: true },
    { key: 'z', name: 'z', wave: BAD.waves.z, kind: 'bit', fmt: bit },
    { key: 'zexp', name: 'z_exp', wave: BAD.waves.zExp, kind: 'bit', fmt: bit, ghost: true },
  ];
  const checkY = L.rowsTop + 5 * L.rowH;
  const e = explain(t);
  const differs = valueAt(DIFF.bad, t) !== valueAt(DIFF.good, t);

  return (
    <FigureFrame
      title="Find the bug from the first mismatch"
      kind="interactive"
      hint="The cursor starts at the failing check (red ✗). Drag it left, edge by edge, and stop where dut.state first parts from the green prediction."
      caption="Start at the first failing check, not the last. Read what the failing output depends on, then walk back to the first clock edge where the state differs from what the specification predicts. That edge points at one line of code."
      illustrative="the green rows are what the specification predicts (here taken from the correct design). In real debugging you work them out from the specification."
      description={`Waveform of the buggy detector from 20 to 140 ns. x is the same pattern as before. The buggy state, in hex, is 0, then 1 at 35, 3 at 45, 2 at 55, 0 at 65, 1 at 85, 3 at 115, 2 at 125, 0 at 135. The predicted state is 1 at 65, 3 at 75, 2 at 85, 1 at 95. The checker passes every edge except 95 ns, where z = 0 and z_exp = 1. The first state difference is at 65 ns. Cursor at ${t} ns: state ${valueAt(DIFF.bad, t)}, predicted ${valueAt(DIFF.good, t)}.`}
      controls={
        <>
          <Readout label="Cursor" value={`${t} ns`} />
          <Readout label="state vs prediction" value={differs ? 'differ' : 'agree'} tone={differs ? 'bad' : 'good'} />
          <Readout label="Checker" value={`${BAD.errors} mismatch of ${BAD.checks.length} checks`} tone="bad" />
          <Button onClick={() => setT(93)}>Back to the failure</Button>
        </>
      }
    >
      <WaveView
        L={{ ...L, H: L.H + L.rowH + 14 }}
        footer={L.rowH}
        svgRef={svgRef}
        rows={rows}
        legend={false}
        marks={[{ t: MISMATCH, color: ui.bad }]}
        ariaLabel="Waveform of the buggy detector with the checker's results"
        cursors={[{ t, set: setT, color: ui.accent, label: 'Cursor' }]}
      >
        <text x={6} y={checkY + L.rowH / 2 + 4} fontSize={L.fs} fontFamily={MONO} fontWeight="600" fill={ui.ink}>checker</text>
        {BAD.checks.map((c) => (
          <text key={c.t} x={L.x(c.t)} y={checkY + L.rowH / 2 + 5} textAnchor="middle" fontSize={L.fs + 2} fontWeight="800" fill={c.mismatch ? ui.bad : ui.ok}>
            {c.mismatch ? '✗' : '✓'}
          </text>
        ))}
      </WaveView>
      <div className={`fk-panel${e.tone ? ` fk-panel--${e.tone}` : ''}`} aria-live="polite">
        <p className="fk-panel__title">{e.title}</p>
        <p>{e.body}</p>
      </div>
    </FigureFrame>
  );
}
