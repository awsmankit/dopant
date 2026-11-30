import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BitButtons, Gate, InputSwitch, Junction, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { QBar } from './parts.jsx';
import { runDLatch } from './seqModel.js';

// A gated D latch: two AND gates and an inverter in front of the NOR SR latch of lesson 1. The learner
// clicks D and EN on the drawing; every wire shows its value, and a strip below records each click.

const W = 480;
const WINDOW = 10; // clicks shown on the strip
const AS = { x: 172, y: 32, w: 48, h: 40 };
const AR = { x: 172, y: 128, w: 48, h: 40 };
const pS = gatePins('AND', AS.x, AS.y, AS.w, AS.h);
const pR = gatePins('AND', AR.x, AR.y, AR.w, AR.h);
const NOT = { x: 110, y: pR.ins[0][1] - 11, w: 24, h: 22 };
const pN = gatePins('NOT', NOT.x, NOT.y, NOT.w, NOT.h);
const SR = { x: 252, y: 26, w: 92, h: 148 };
const yS = pS.out[1];
const yR = pR.out[1];
const xD = 96; // where D branches down to the inverter
const xEN = 80; // where EN branches up to the top gate

export default function DLatchGated() {
  const [actions, setActions] = useState([{ d: 0, en: 0 }]);
  const [wrapRef, width] = useWidth();
  const narrow = width < 520;
  const fs = narrow ? 1.25 : 1;
  const states = useMemo(() => runDLatch(actions), [actions]);
  const st = states[states.length - 1];
  const prev = states.length > 1 ? states[states.length - 2] : null;

  const apply = (d, en) => setActions((a) => [...a, { d, en }].slice(-40));
  const flipD = () => apply(1 - st.d, st.en);
  const flipEN = () => apply(st.d, 1 - st.en);

  // waves: one time unit per click
  const n = states.length;
  const wave = (key) => states.map((s, i) => ({ time: i, value: s[key] })).concat([{ time: n, value: st[key] }]);
  const t1 = Math.max(WINDOW, n);
  const t0 = t1 - WINDOW;
  const WAVE_Y = 228;
  const ROW = 26;
  const H = WAVE_Y + 3 * ROW + 28;
  const LABEL_W = 44;
  const X0 = 10;
  const X1 = W - 12;
  const xs = (t) => X0 + LABEL_W + ((t - t0) / (t1 - t0)) * (X1 - X0 - LABEL_W);

  const ignored = prev && st.en === 0 && prev.en === 0 && prev.d !== st.d;
  const status = st.en
    ? `EN = 1: the latch is open (transparent), so Q copies D = ${st.d}`
    : ignored
      ? `EN = 0: the latch is closed. D changed, but Q stays ${st.q}`
      : `EN = 0: the latch is closed and holds Q = ${st.q}`;

  return (
    <FigureFrame
      title="A D latch: a window that is open while EN = 1"
      kind="interactive"
      hint="Set EN to 1 and click D a few times: Q follows. Then set EN to 0 and click D again: Q holds."
      caption="Two AND gates feed the SR latch from lesson 1. While EN = 1, S = D and R = not D, so Q copies D: the latch is transparent. While EN = 0, S = R = 0 and the latch holds its bit, whatever D does. Because R is fed by not D, S and R can never both be 1."
      description={`Gated D latch: D and EN feed two AND gates, S = D and EN, R = (not D) and EN, which drive a NOR SR latch. Now D = ${st.d}, EN = ${st.en}, so S = ${st.s}, R = ${st.r} and Q = ${st.q}. ${status}. The strip below records D, EN and Q for the last ${WINDOW} clicks.`}
      controls={
        <>
          {narrow && (
            <BitButtons
              label="Inputs (click to flip)"
              bits={[
                { value: st.d, name: 'D (data)', label: `D=${st.d}`, onToggle: flipD },
                { value: st.en, name: 'EN (enable)', label: `EN=${st.en}`, onToggle: flipEN },
              ]}
            />
          )}
          <Readout label="Latch is" value={st.en ? 'open: Q follows D' : 'closed: Q holds'} tone={st.en ? undefined : 'good'} />
          <Readout label="S, R" value={`${st.s}, ${st.r}`} />
          <Button onClick={() => setActions([{ d: 0, en: 0 }])}>Start again</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Gated D latch built from an inverter, two AND gates and an SR latch, with a waveform strip">
          <KitStyle />
          {!narrow && <LevelLegend x={W - 150} y={14} items={[1, 0]} />}

          {/* D: straight to the top gate, and down through the inverter to the bottom gate */}
          <Wire points={[[56, pS.ins[0][1]], pS.ins[0]]} value={st.d} width={3} />
          <Wire points={[[xD, pS.ins[0][1]], [xD, pN.ins[0][1]], pN.ins[0]]} value={st.d} width={3} />
          <Junction x={xD} y={pS.ins[0][1]} value={st.d} />
          <Wire points={[pN.out, pR.ins[0]]} value={st.nd} width={3} />
          {/* EN: straight to the bottom gate, and up to the top gate (crosses D without connecting) */}
          <Wire points={[[56, pR.ins[1][1]], pR.ins[1]]} value={st.en} width={3} />
          <Wire points={[[xEN, pR.ins[1][1]], [xEN, pS.ins[1][1]], pS.ins[1]]} value={st.en} width={3} />
          <Junction x={xEN} y={pR.ins[1][1]} value={st.en} />
          <Gate type="NOT" x={NOT.x} y={NOT.y} w={NOT.w} h={NOT.h} value={st.nd} />
          <Gate type="AND" x={AS.x} y={AS.y} w={AS.w} h={AS.h} label="AND" />
          <Gate type="AND" x={AR.x} y={AR.y} w={AR.w} h={AR.h} label="AND" />
          <Wire points={[pS.out, [SR.x, yS]]} value={st.s} width={3} />
          <Wire points={[pR.out, [SR.x, yR]]} value={st.r} width={3} />
          <text x={AS.x + AS.w / 2} y={AS.y - 8} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.ink2}>
            S = D and EN
          </text>
          <text x={AR.x + AR.w / 2} y={AR.y + AR.h + 18} textAnchor="middle" fontSize={11 * fs} fontWeight="700" fill={ui.ink2}>
            R = (not D) and EN
          </text>
          <ValueTag x={SR.x - 14} y={yS - 13} value={st.s} size={14} />
          <ValueTag x={SR.x - 14} y={yR - 13} value={st.r} size={14} />

          {/* the SR latch of lesson 1, as a block */}
          <rect x={SR.x} y={SR.y} width={SR.w} height={SR.h} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
          <text x={SR.x + 7} y={yS + 4} fontSize={12 * fs} fontWeight="800" fill={ui.ink2}>S</text>
          <text x={SR.x + 7} y={yR + 4} fontSize={12 * fs} fontWeight="800" fill={ui.ink2}>R</text>
          <text x={SR.x + SR.w - 7} y={yS + 4} textAnchor="end" fontSize={12 * fs} fontWeight="800" fill={ui.ink2}>Q</text>
          <text x={SR.x + SR.w - 7} y={yR + 4} textAnchor="end" fontSize={12 * fs} fontWeight="800" fill={ui.ink2}><QBar /></text>
          <text x={SR.x + SR.w / 2} y={SR.y + SR.h / 2 - 2} textAnchor="middle" fontSize={12.5 * fs} fontWeight="800" fill={ui.ink}>SR latch</text>
          <text x={SR.x + SR.w / 2} y={SR.y + SR.h / 2 + 14} textAnchor="middle" fontSize={10 * fs} fill={ui.ink2}>(NOR loop)</text>

          <Wire points={[[SR.x + SR.w, yS], [SR.x + SR.w + 30, yS]]} value={st.q} width={3} />
          <Wire points={[[SR.x + SR.w, yR], [SR.x + SR.w + 30, yR]]} value={st.qn} width={3} />
          <ValueTag x={SR.x + SR.w + 44} y={yS} value={st.q} size={22} />
          <ValueTag x={SR.x + SR.w + 44} y={yR} value={st.qn} size={22} />
          <text x={SR.x + SR.w + 62} y={yS + 6} fontSize={16 * fs} fontWeight="800" fill={ui.ink}>Q</text>
          <text x={SR.x + SR.w + 62} y={yR + 6} fontSize={16 * fs} fontWeight="800" fill={ui.ink}><QBar /></text>

          <InputSwitch x={34} y={pS.ins[0][1]} value={st.d} label="D" name="D (data)" size={30} labelSide="top" onToggle={flipD} />
          <InputSwitch x={34} y={pR.ins[1][1]} value={st.en} label="EN" name="EN (enable)" size={30} labelSide="bottom" onToggle={flipEN} />

          <text x={12} y={WAVE_Y - 12} fontSize={12 * fs} fontWeight="800" fill={st.en ? ui.accent : ui.ok}>
            {status}
          </text>

          {/* shade the clicks where the latch was open */}
          {states.map((s, i) =>
            s.en && i + 1 > t0 ? (
              <rect key={i} x={xs(Math.max(i, t0))} y={WAVE_Y} width={xs(i + 1) - xs(Math.max(i, t0))} height={3 * ROW} fill={ui.accent} opacity="0.1" />
            ) : null,
          )}
          <WaveStrip
            rows={[
              { label: 'D', wave: wave('d') },
              { label: 'EN', wave: wave('en') },
              { label: 'Q', wave: wave('q') },
            ]}
            t0={t0}
            t1={t1}
            x0={X0}
            x1={X1}
            y0={WAVE_Y}
            rowH={ROW}
            traceH={15}
            labelW={LABEL_W}
            tick={1}
            highlightRows={[2]}
          />
          <text x={X1} y={H - 6} textAnchor="end" fontSize={10.5 * fs} fill={ui.ink2}>
            one step per click; shaded = latch open
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
