import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { X, runTestbench, valueAt, formatState } from './simModel.js';
import { WaveView } from './WaveView.jsx';
import { viewLayout, useWidth } from './viewLayout.js';

// The first 140 ns of the testbench run, in a viewer. The learner drags the cursor (or clicks the
// waves), reads the values in the left column, switches the state's radix by clicking its name, and
// measures between two cursors.

const RUN = runTestbench();
const W = RUN.waves;
const PULSES = [55, 85, 125];
const RADIX = ['hex', 'bin', 'name'];
const RADIX_LABEL = { hex: 'hex', bin: 'binary', name: 'names' };
const bit = (v) => (v === X ? 'x' : String(v));

function explain(t, radix) {
  const s = valueAt(W.state, t);
  const x = valueAt(W.x, t);
  const z = valueAt(W.z, t);
  const rst = valueAt(W.rst, t);
  const st = `${formatState(s, radix)}${radix === 'name' || s === X ? '' : ` (${s})`}`;
  if (s === X) return { title: `${t} ns: state is X (unknown)`, body: 'Nothing has reset the state register yet. The first rising edge, at 5 ns with rst = 1, sets it to 0. An X that comes back after reset is a bug to chase.', tone: 'bad' };
  if (rst === 1) return { title: `${t} ns: in reset`, body: `rst = 1 holds the state at ${st}. The testbench releases rst at the second falling edge, 20 ns.` };
  if (z === 1 && t % 10 >= 5) return { title: `${t} ns: z = 1, but nobody reads it yet`, body: `state has just become ${st} and x has not changed yet, so z is already 1. The checker reads z only at the next rising edge, after x has moved on to the next bit.` };
  if (z === 1) return { title: `${t} ns: z = 1, a match`, body: `state = ${st} (the last bits in were 1, 0, 1) and x = 1: that completes 1011. The checker reads z = 1 at the next rising edge.`, tone: 'ok' };
  return { title: `${t} ns: state = ${st}, x = ${bit(x)}, z = 0`, body: 'Registered signals (state) change only just after a rising clock edge. x changes on falling edges, because the testbench drives it there.' };
}

export default function DetectorWaveform() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [t, setT] = useState(58);
  const [t2, setT2] = useState(88);
  const [radix, setRadix] = useState('hex');
  const [seen, setSeen] = useState(() => new Set([55]));

  const setMain = (v) => {
    setT(v);
    const p = PULSES.find((s) => v >= s && v < s + 10);
    if (p !== undefined && !seen.has(p)) setSeen(new Set([...seen, p]));
  };
  const L = viewLayout({ narrow, rows: 5, t0: 0, t1: 140 });
  const nextRadix = () => setRadix(RADIX[(RADIX.indexOf(radix) + 1) % RADIX.length]);
  const rows = [
    { key: 'clk', name: 'clk', wave: W.clk, kind: 'bit', fmt: bit },
    { key: 'rst', name: 'rst', wave: W.rst, kind: 'bit', fmt: bit },
    { key: 'x', name: 'x', wave: W.x, kind: 'bit', fmt: bit },
    {
      key: 'state', name: narrow ? 'state' : 'dut.state', wave: W.state, kind: 'bus', fmt: (v) => formatState(v, radix),
      onName: nextRadix, nameLabel: `state shown in ${RADIX_LABEL[radix]}; press to change the radix`,
    },
    { key: 'z', name: 'z', wave: W.z, kind: 'bit', fmt: bit },
  ];
  const e = explain(t, radix);
  const dt = Math.abs(t2 - t);

  return (
    <FigureFrame
      title="Read the detector's waveform"
      kind="interactive"
      hint="Drag the orange cursor (or click the waves) and read each signal's value on the left. Find all three pulses on z. Click the state name to change how its value is written."
      caption="A viewer draws every signal against one time axis. The value column reads them all at the cursor. A bus such as state is written as a number. X (unknown) shows in red until the first reset edge."
      description={`Waveform of the 1011 detector testbench from 0 to 140 ns. clk has a 10 ns period with rising edges at 5, 15, 25 ns. rst is 1 until 20 ns. x is 0,1,0,1,1,0,1,1,1,0,1,1, changing at falling edges from 20 ns. state is X until 5 ns, then in hex 0, 1 at 35, 3 at 45, 2 at 55, 1 at 65, 3 at 75, 2 at 85, 1 at 95, 3 at 115, 2 at 125, 1 at 135. z is 0 except for pulses from 55 to 65, 85 to 95 and 125 to 135 ns. At the cursor, ${t} ns: rst = ${bit(valueAt(W.rst, t))}, x = ${bit(valueAt(W.x, t))}, state = ${formatState(valueAt(W.state, t), radix)}, z = ${bit(valueAt(W.z, t))}.`}
      controls={
        <>
          <Readout label="Cursor" value={`${t} ns`} />
          <Readout label="Second cursor" value={`${t2} ns`} />
          <Readout label="Between cursors" value={`${dt} ns = ${dt / 10} clock periods`} />
          <Readout label="z pulses found" value={`${seen.size} of 3`} tone={seen.size === 3 ? 'good' : undefined} />
          <Button onClick={() => { setT(58); setT2(88); setRadix('hex'); setSeen(new Set([55])); }}>Reset</Button>
        </>
      }
    >
      <WaveView
        L={L}
        svgRef={svgRef}
        rows={rows}
        snap={1}
        ariaLabel="Waveform viewer for the 1011 detector testbench"
        cursors={[
          { t, set: setMain, color: ui.accent, label: 'Cursor' },
          { t: t2, set: setT2, color: ui.blue, label: 'Second cursor' },
        ]}
      />
      <div className={`fk-panel${e.tone ? ` fk-panel--${e.tone}` : ''}`} aria-live="polite">
        <p className="fk-panel__title">{e.title}</p>
        <p>{e.body}</p>
      </div>
    </FigureFrame>
  );
}
