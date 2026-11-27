import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { BitButtons, Gate, InputSwitch, Junction, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from './circuitKit.jsx';
import { gatePins, valueAt } from './circuitGeom.js';
import { usePlayhead, useWidth } from './circuitHooks.js';
import { hazardRun } from './hazardModel.js';

// f = AB + A'C with unit gate delays (logic.js). The learner clicks the inputs on the drawing; the
// simulation is replayed one gate delay at a time. Clicking the dashed BC gate adds the consensus term
// and replays the same input change, so the glitch can be seen to vanish.

const W = 730;
const T1 = 5;
const GW = 40;
const GH = 34;

const AND1 = { x: 330, y: 54 };
const AND2 = { x: 330, y: 150 };
const AND3 = { x: 330, y: 226 };
const NOT = { x: 168, y: 133, w: 30, h: 26 };
const OR = { x: 500, y: 102, w: 46, h: 76 };

export default function StaticHazardTiming() {
  const [st, setSt] = useState({ from: { A: 1, B: 1, C: 1 }, to: { A: 1, B: 1, C: 1 }, cons: false, n: 0 });
  const run = useMemo(() => hazardRun(st.from, st.to, st.cons), [st]);
  const [t, , playing] = usePlayhead(run.settle, st.n, 650);
  const done = t >= run.settle;
  const [wrapRef, width] = useWidth();
  const v = (net) => valueAt(run.waves[net], t);
  const changing = (net) => t > 0 && run.waves[net].some((e) => e.time === t);

  const flip = (k) => setSt((s) => ({ ...s, from: s.to, to: { ...s.to, [k]: 1 - s.to[k] }, n: s.n + 1 }));
  const toggleCons = () => setSt((s) => ({ ...s, cons: !s.cons, n: s.n + 1 }));
  const dropA = () => setSt((s) => ({ ...s, from: { A: 1, B: 1, C: 1 }, to: { A: 0, B: 1, C: 1 }, n: s.n + 1 }));

  const p1 = gatePins('AND', AND1.x, AND1.y, GW, GH);
  const p2 = gatePins('AND', AND2.x, AND2.y, GW, GH);
  const p3 = gatePins('AND', AND3.x, AND3.y, GW, GH);
  const pn = gatePins('NOT', NOT.x, NOT.y, NOT.w, NOT.h);
  const po = gatePins('OR', OR.x, OR.y, OR.w, OR.h, st.cons ? 3 : 2);
  const { A, B, C } = st.to;

  const WAVE_Y = 312;
  const rows = [
    { label: 'A', wave: run.waves.A },
    { label: 'A′', wave: run.waves.An },
    { label: 'AB', wave: run.waves.AB },
    { label: 'A′C', wave: run.waves.AnC },
    ...(st.cons ? [{ label: 'BC', wave: run.waves.BC }] : []),
    { label: st.cons ? 'f (with BC)' : 'f', wave: run.waves.f },
  ];
  const ROWH = 28;
  const H = WAVE_Y + rows.length * ROWH + 40;
  const X0 = 40;
  const X1 = W - 30;
  const LW = 96;
  const xs = (tt) => X0 + LW + ((tt + 1) / (T1 + 1)) * (X1 - X0 - LW);
  const fRow = rows.length - 1;
  const g = run.glitch;

  const lastF = run.waves.f[run.waves.f.length - 1].value;
  const result = st.n === 0 ? 'click an input' : g ? `glitch: ${lastF} → ${g.level} → ${lastF} for ${g.to - g.from} gate delay` : 'no glitch';

  return (
    <FigureFrame
      title="A constant output that still glitches"
      kind="interactive"
      hint="Click A to make it fall from 1 to 0 and watch f blink to 0. Then click the dashed BC gate to add it and watch again."
      caption="With B = C = 1, f = AB + A′C is 1 whatever A does, yet when A falls the AB term turns off one gate delay before A′C turns on, and f drops to 0 for one delay. The redundant consensus term BC holds f at 1 across the change."
      description={`Circuit f = AB + A′C with one unit of delay per gate${st.cons ? ', plus the consensus gate BC feeding the OR gate' : ''}. Inputs now A = ${A}, B = ${B}, C = ${C}. ${
        g ? `After the last input change f went to ${g.level} at t = ${g.from} and back at t = ${g.to}: a static hazard.` : 'After the last input change f did not glitch.'
      } With B = C = 1 and A falling, the simulation gives A′ rising at t = 1, AB falling at t = 1, A′C rising at t = 2, and without BC the output falls at t = 2 and recovers at t = 3.`}
      controls={
        <>
          {width < 560 && (
            <BitButtons
              label="Inputs"
              bits={['A', 'B', 'C'].map((k) => ({ value: st.to[k], name: `${k} (button)`, label: `${k}=${st.to[k]}`, onToggle: () => flip(k) }))}
            />
          )}
          <Readout label="Output f" value={result} tone={st.n === 0 ? undefined : g ? 'bad' : 'good'} />
          <Button onClick={dropA} disabled={playing}>
            Drop A from 1 to 0
          </Button>
          <Button onClick={toggleCons}>{st.cons ? 'Remove BC gate' : 'Add BC gate'}</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The circuit AB plus A-bar C and its waveforms">
          <KitStyle />
          <text x={20} y={24} fontSize="13" fontWeight="800" fill={done ? ui.ok : ui.accent} className="fk-num">
            t = {t} gate delay{t === 1 ? '' : 's'}
            {done ? (st.n ? ' · settled' : '') : ' · signals moving…'}
          </text>
          <LevelLegend x={W - 160} y={24} />

          {/* A */}
          <Wire points={[[73, 65], [AND1.x, 65], [AND1.x, p1.ins[0][1]]]} value={v('A')} />
          <Wire points={[[120, 65], [120, pn.ins[0][1]], pn.ins[0]]} value={v('A')} />
          <Junction x={120} y={65} value={v('A')} />
          {/* B */}
          <Wire points={[[73, 112], [270, 112], [270, p1.ins[1][1]], p1.ins[1]]} value={v('B')} />
          <Wire points={[[240, 112], [240, p3.ins[0][1]], p3.ins[0]]} value={v('B')} dashed={!st.cons} opacity={st.cons ? 1 : 0.45} />
          <Junction x={240} y={112} value={v('B')} />
          {/* C */}
          <Wire points={[[73, 196], [290, 196], [290, p2.ins[1][1]], p2.ins[1]]} value={v('C')} />
          <Wire points={[[290, 196], [290, p3.ins[1][1]], p3.ins[1]]} value={v('C')} dashed={!st.cons} opacity={st.cons ? 1 : 0.45} />
          <Junction x={290} y={196} value={v('C')} />
          {/* A' */}
          <Wire points={[pn.out, [310, pn.out[1]], [310, p2.ins[0][1]], p2.ins[0]]} value={v('An')} />
          {/* to the OR */}
          <Wire points={[p1.out, [440, p1.out[1]], [440, po.ins[0][1]], po.ins[0]]} value={v('AB')} />
          <Wire points={[p2.out, [450, p2.out[1]], [450, po.ins[1][1]], po.ins[1]]} value={v('AnC')} />
          {st.cons ? (
            <Wire points={[p3.out, [462, p3.out[1]], [462, po.ins[2][1]], po.ins[2]]} value={v('BC')} />
          ) : (
            <path d={`M${p3.out[0]},${p3.out[1]} H462 V${OR.y + OR.h - 6} H${OR.x + 4}`} fill="none" stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="5 4" opacity="0.5" />
          )}
          <Wire points={[po.out, [640, po.out[1]]]} value={v('f')} width={3.4} />

          <Gate type="NOT" x={NOT.x} y={NOT.y} w={NOT.w} h={NOT.h} value={v('An')} highlight={changing('An')} />
          <Gate type="AND" x={AND1.x} y={AND1.y} w={GW} h={GH} highlight={changing('AB')} label="AB" />
          <Gate type="AND" x={AND2.x} y={AND2.y} w={GW} h={GH} highlight={changing('AnC')} label="A′C" />
          <Gate type="OR" x={OR.x} y={OR.y} w={OR.w} h={OR.h} highlight={changing('f')} />

          {/* the consensus gate: click to add or remove */}
          <g
            className="lg-click"
            role="switch"
            tabIndex={0}
            aria-checked={st.cons}
            aria-label={st.cons ? 'Consensus gate BC is in the circuit. Click to remove it.' : 'Consensus gate BC is not connected. Click to add it.'}
            onClick={toggleCons}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCons();
              }
            }}
          >
            <rect x={AND3.x - 14} y={AND3.y - 10} width={GW + 80} height={GH + 20} rx="10" fill={ui.accent} opacity={st.cons ? 0 : 0.1} />
            <rect className="lg-click__hover" x={AND3.x - 14} y={AND3.y - 10} width={GW + 80} height={GH + 20} rx="10" fill={ui.accent} opacity="0" />
            <Gate type="AND" x={AND3.x} y={AND3.y} w={GW} h={GH} dim={!st.cons} highlight={st.cons && changing('BC')} label="BC" />
            <text x={AND3.x + GW + 10} y={AND3.y + 14} fontSize="11" fontWeight="800" fill={ui.accent}>
              {st.cons ? 'consensus' : '+ add'}
            </text>
            <text x={AND3.x + GW + 10} y={AND3.y + 28} fontSize="11" fontWeight="700" fill={ui.accent}>
              {st.cons ? 'click: remove' : 'BC gate'}
            </text>
            <rect className="lg-click__focus" x={AND3.x - 16} y={AND3.y - 12} width={GW + 84} height={GH + 24} rx="11" fill="none" stroke={ui.accent} strokeWidth="2.5" />
          </g>

          {/* net values */}
          <ValueTag x={pn.out[0] + 64} y={pn.out[1] - 12} value={v('An')} size={14} />
          <text x={pn.out[0] + 76} y={pn.out[1] - 8} fontSize="11" fontWeight="700" fill={ui.ink2}>
            A′
          </text>
          <ValueTag x={p1.out[0] + 22} y={p1.out[1] - 12} value={v('AB')} size={14} />
          <ValueTag x={p2.out[0] + 22} y={p2.out[1] - 12} value={v('AnC')} size={14} />
          {st.cons && <ValueTag x={p3.out[0] + 22} y={p3.out[1] - 12} value={v('BC')} size={14} />}
          <ValueTag x={660} y={po.out[1]} value={v('f')} size={24} />
          <text x={676} y={po.out[1] + 6} fontSize="16" fontWeight="800" fill={ui.ink}>
            f
          </text>
          <text x={600} y={po.out[1] + 34} fontSize="11.5" fill={ui.ink2}>
            {st.cons ? 'f = AB + A′C + BC' : 'f = AB + A′C'}
          </text>

          <InputSwitch x={60} y={65} value={A} label="A" name="A" onToggle={() => flip('A')} />
          <InputSwitch x={60} y={112} value={B} label="B" name="B" onToggle={() => flip('B')} />
          <InputSwitch x={60} y={196} value={C} label="C" name="C" onToggle={() => flip('C')} />

          {/* waveforms */}
          {g && done && (
            <g>
              <rect x={xs(g.from)} y={WAVE_Y + fRow * ROWH - 2} width={xs(g.to) - xs(g.from)} height={ROWH + 4} fill={signal.unknown} opacity="0.12" />
              <text x={xs(g.to) + 8} y={WAVE_Y + fRow * ROWH} fontSize="11.5" fontWeight="800" fill={signal.unknown} stroke="#fbeed6" strokeWidth="3" paintOrder="stroke">
                static-1 hazard: a {g.to - g.from}-delay glitch
              </text>
            </g>
          )}
          <WaveStrip
            rows={rows}
            t0={-1}
            t1={T1}
            x0={X0}
            x1={X1}
            y0={WAVE_Y}
            rowH={ROWH}
            traceH={15}
            labelW={LW}
            tick={1}
            tMax={done ? T1 : t}
            cursor={done ? undefined : t}
            tickLabel={(tt) => (tt < 0 ? 'before' : `t=${tt}`)}
            highlightRows={[fRow]}
          />
          <text x={X0} y={WAVE_Y - 14} fontSize="12" fontWeight="800" fill={ui.ink}>
            The same change against time (one gate delay per step)
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
