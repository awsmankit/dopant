import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Ground, Dot, ValueKnob, Label, SchematicSvg } from '../electronics/schematic.jsx';
import { farads } from '../electronics/format.js';
import { bouncePattern, DEBOUNCE, simulateDebounce } from './capModel.js';

// Aha: the capacitor cannot follow the fast bounces, so node A moves slowly and the Schmitt input
// switches once per press and once per release. Make C too small, or the bounce too long, and the
// bounces leak through as extra edges.

const T_END = 50e-3;
const PRESS = 3e-3;
const RELEASE = 22e-3;
const B_MIN = 0.5e-3;
const B_MAX = 6.2e-3; // Ganssle's worst ordinary switch
const C_OPTIONS = [0.1e-6, 0.22e-6, 0.47e-6, 1e-6, 2.2e-6, 4.7e-6];
const WS = 280;
const WW = 540;
const H = 400;
const X0 = 70;
const X1 = 520;
const xt = linear([0, T_END], [X0, X1]);
const ySw = (closed) => (closed ? 92 : 58);
const yv = linear([0, 5], [296, 152]);
const yOut = (high) => (high ? 338 : 366);
const ms = (t) => `${Number((t * 1e3).toPrecision(2))} ms`;

export default function DebounceWaveform() {
  const schRef = useRef(null);
  const waveRef = useRef(null);
  const [c, setC] = useState(DEBOUNCE.c);
  const [bounce, setBounce] = useState(1.6e-3);
  const p = { ...DEBOUNCE, c };
  const intervals = bouncePattern({ press: PRESS, release: RELEASE, bounce, tEnd: T_END });
  const sim = simulateDebounce(intervals, p);
  const extra = Math.max(0, sim.edges.length - 2);
  const pressEdge = sim.edges[0];
  const releaseEdge = sim.edges.length >= 2 && sim.edges[sim.edges.length - 1].level === 'high' ? sim.edges[sim.edges.length - 1] : null;
  const pressDelay = pressEdge ? pressEdge.t - sim.firstContact : null;
  const releaseDelay = releaseEdge ? releaseEdge.t - sim.lastOpen : null;
  const ok = extra === 0 && pressEdge && releaseEdge;

  const swPts = [];
  for (const s of intervals) swPts.push(`${xt(s.t0)},${ySw(s.closed)}`, `${xt(s.t1)},${ySw(s.closed)}`);
  const vPts = sim.samples.map(([t, v]) => `${xt(t).toFixed(1)},${yv(v).toFixed(1)}`).join(' ');
  const outPts = [`${xt(0)},${yOut(true)}`];
  let level = true;
  for (const e of sim.edges) {
    outPts.push(`${xt(e.t)},${yOut(level)}`);
    level = e.level === 'high';
    outPts.push(`${xt(e.t)},${yOut(level)}`);
  }
  outPts.push(`${xt(T_END)},${yOut(level)}`);

  return (
    <FigureFrame
      title="Debouncing a push-button with RC"
      kind="interactive"
      hint="Drag the orange handle on the top trace to make the bounce longer. Drag the knob beside C to change it."
      caption="The contacts bounce, but the capacitor cannot follow them: node A moves slowly, and the Schmitt input reports one press and one release. Make C small or the bounce long and the bounces leak through as extra edges."
      illustrative="the bounce pattern is invented, scaled to the length you drag; the 3.0 V and 1.5 V thresholds are assumed values (a real gate's are in its datasheet)."
      description={`Debouncer: R1 = 10 kΩ from 5 V to node A, C = ${farads(c)} from A to ground, the switch with R2 = 1 kΩ from A to ground, A into a Schmitt-trigger input with thresholds 3.0 V rising and 1.5 V falling. The contacts bounce for ${ms(bounce)} at the press (3 ms) and at the release (22 ms). ${ok ? `The input reports the press ${ms(pressDelay)} after first contact and the release ${ms(releaseDelay)} after the contacts last open, with no extra edges.` : `The input does not give one clean press and release: ${extra} extra edges${releaseEdge ? '' : ', and the release is not reported within 50 ms'}.`}`}
      controls={
        <>
          <Readout label="Press seen after" value={pressDelay != null ? ms(pressDelay) : 'never'} />
          <Readout label="Release seen after" value={releaseDelay != null ? ms(releaseDelay) : '> 50 ms window'} />
          <Readout label="Extra edges" value={String(extra)} tone={extra ? 'bad' : 'good'} />
          <Button onClick={() => { setC(DEBOUNCE.c); setBounce(1.6e-3); }}>Reset</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ flex: '1 1 250px', maxWidth: 300 }}>
        <SchematicSvg svgRef={schRef} width={WS} height={H} label="Debounce circuit">
          <Label x={40} y={30} anchor="middle" size={15} color={ui.ink} weight={700}>5 V</Label>
          <Wire pts={[[40, 38], [40, 60]]} />
          <Resistor x1={40} y1={60} x2={40} y2={140} body={46} />
          <Label x={54} y={96} size={14} color={ui.ink}>R1 10 kΩ</Label>
          <Wire pts={[[40, 140], [40, 170], [200, 170]]} />
          <Dot x={40} y={170} />
          <Dot x={150} y={170} />
          <Label x={84} y={162} size={15} color={ui.accent} weight={700}>A</Label>
          <Capacitor x1={40} y1={170} x2={40} y2={290} plate={30} />
          <Label x={54} y={244} size={15} color={ui.ink} weight={700}>C</Label>
          <Label x={54} y={260} size={14} color={ui.ink}>{farads(c)}</Label>
          <Wire pts={[[40, 290], [40, 330]]} />
          <Ground x={40} y={330} />
          <ValueKnob svgRef={schRef} x={108} y={250} length={86} value={c} options={C_OPTIONS} onChange={setC} label="Capacitance C" valueText={farads(c)} />
          <Resistor x1={150} y1={170} x2={150} y2={240} body={40} />
          <Label x={162} y={210} size={14} color={ui.ink}>R2 1 kΩ</Label>
          <Wire pts={[[150, 240], [150, 260]]} />
          <circle cx={150} cy={262} r="3.5" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
          <line x1={150} y1={302} x2={136} y2={266} stroke={ui.ink} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx={150} cy={302} r="3.5" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
          <Label x={162} y={290} size={14} color={ui.ink}>button</Label>
          <Wire pts={[[150, 306], [150, 330]]} />
          <Ground x={150} y={330} />
          <path d="M200,150 L240,170 L200,190 Z" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M207,176 h8 v-12 h6 M211,176 h6 v-12 h8" fill="none" stroke={ui.ink} strokeWidth="1.3" />
          <Wire pts={[[240, 170], [262, 170]]} />
          <Label x={220} y={130} anchor="middle" size={14} color={ui.ink}>Schmitt input</Label>
        </SchematicSvg>
        </div>
        <div style={{ flex: '2 1 330px', minWidth: 0 }}>
        <SchematicSvg svgRef={waveRef} width={WW} height={H} label="Switch contacts, node A and what the input reports, against time">
          <Label x={X0} y={30} size={14} color={ui.ink} weight={700}>button contacts</Label>
          <Label x={X0 - 6} y={ySw(false) + 4} anchor="end" size={12.5}>open</Label>
          <Label x={X0 - 6} y={ySw(true) + 4} anchor="end" size={12.5}>shut</Label>
          <polyline points={swPts.join(' ')} fill="none" stroke={ui.ink} strokeWidth="2" strokeLinejoin="round" />

          <Label x={X0} y={136} size={14} color={ui.ink} weight={700}>voltage at A</Label>
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <g key={v}>
              <line x1={X0} x2={X1} y1={yv(v)} y2={yv(v)} stroke={ui.grid} />
              <Label x={X0 - 6} y={yv(v) + 4} anchor="end" size={12.5}>{v} V</Label>
            </g>
          ))}
          {[[DEBOUNCE.vRise, 'rises past 3.0 V'], [DEBOUNCE.vFall, 'falls past 1.5 V']].map(([v, t]) => (
            <g key={t}>
              <line x1={X0} x2={X1} y1={yv(v)} y2={yv(v)} stroke={ui.ok} strokeDasharray="5 4" />
              <Label x={X1} y={yv(v) - 4} anchor="end" size={12.5} color={ui.ok}>{t}</Label>
            </g>
          ))}
          <polyline points={vPts} fill="none" stroke={ui.accent} strokeWidth="2.6" strokeLinejoin="round" />

          <Label x={X0} y={324} size={14} color={ui.ink} weight={700}>what the input reports</Label>
          <Label x={X0 - 6} y={yOut(true) + 4} anchor="end" size={12.5}>up</Label>
          <Label x={X0 - 6} y={yOut(false) + 4} anchor="end" size={12.5}>down</Label>
          <polyline points={outPts.join(' ')} fill="none" stroke={extra ? ui.bad : ui.ok} strokeWidth="2.6" strokeLinejoin="round" />

          {[0, 10, 20, 30, 40, 50].map((t) => (
            <Label key={t} x={xt(t / 1e3)} y={390} anchor="middle" size={12.5}>{t} ms</Label>
          ))}

          {/* bounce length: drag the end of the press burst */}
          <line x1={xt(PRESS)} x2={xt(PRESS + bounce)} y1={106} y2={106} stroke={ui.accent} strokeWidth="2" />
          <Label x={xt(PRESS + bounce) + 14} y={110} size={13} color={ui.accent} weight={700}>bounce {ms(bounce)}</Label>
          <DragHandle
            svgRef={waveRef}
            x={xt(PRESS + bounce)}
            y={106}
            axis="x"
            label="Length of the contact bounce"
            valueText={ms(bounce)}
            onDrag={({ x }) => setBounce(Math.min(B_MAX, Math.max(B_MIN, Math.round((xt.invert(x) - PRESS) * 1e4) / 1e4)))}
            onStep={(dir, big) => setBounce((b) => Math.min(B_MAX, Math.max(B_MIN, Number((b + dir * (big ? 1e-3 : 0.1e-3)).toFixed(4)))))}
          />
        </SchematicSvg>
        </div>
      </div>
    </FigureFrame>
  );
}
