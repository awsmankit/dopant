import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { signal, ui } from '../kit/theme.js';
import { Gate, InputSwitch, Junction, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins, levelColor } from '../logic/circuitGeom.js';
import { GALLERY, galleryTable } from './gatesModel.js';

// Two input switches drive all six basic gates at once; the truth table beside them highlights the
// current row. Click A or B, a table row, or a gate (to read its rule in words).

const GX = 140;
const GW = 44;
const GH = 34;
const BUS_A = 72;
const BUS_B = 94;
const rowY = (i) => 16 + i * 62;
const ROWS = galleryTable();

const TCOL = [22, 50, 96, 140, 184, 228, 272, 316];
const THEAD = ['A', 'B', 'NOT A', 'AND', 'OR', 'NAND', 'NOR', 'XOR'];
const TROW = (k) => 40 + k * 32;

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function GateGallery() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [sel, setSel] = useState('AND');
  const current = ROWS.findIndex((r) => r.a === a && r.b === b);
  const outs = ROWS[current].out;
  const g = GALLERY.find((x) => x.key === sel);
  const selCol = 2 + GALLERY.findIndex((x) => x.key === sel);

  const pinYs = GALLERY.map((gg, i) => gatePins(gg.key, GX, rowY(i), GW, GH, gg.n).ins.map((p) => p[1]));
  const aTop = pinYs[0][0];
  const lastA = pinYs[pinYs.length - 1][0];
  const bTop = pinYs[1][1];
  const lastB = pinYs[pinYs.length - 1][1];
  const swA = 130;
  const swB = 250;

  return (
    <FigureFrame
      title="Six gates, two inputs"
      kind="interactive"
      hint="Click A and B (or a row of the table) and watch every gate's output change. Click a gate to read its rule."
      caption="A logic gate is a fixed rule from input bits to an output bit, and a truth table lists that rule for every input combination. With two inputs there are only four rows to check."
      description={`Inputs A = ${a} and B = ${b} drive six gates. Outputs: ${GALLERY.map((x) => `${x.key} ${outs[x.key]}`).join(', ')}. Selected: ${g.key}, which is ${g.rule}. Truth table rows (A B: NOT A, AND, OR, NAND, NOR, XOR): ${ROWS.map((r) => `${r.a}${r.b}: ${GALLERY.map((x) => r.out[x.key]).join(' ')}`).join('; ')}.`}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '4px 12px', padding: '8px 6px 0' }}>
        <svg className="fk-svg" viewBox="0 0 330 392" role="group" aria-label="Inputs A and B wired to six logic gates" style={{ flex: '1 1 290px', maxWidth: 400 }}>
          <KitStyle />
          {/* buses */}
          <Wire points={[[BUS_A, aTop], [BUS_A, lastA]]} value={a} />
          <Wire points={[[BUS_B, bTop], [BUS_B, lastB]]} value={b} />
          <Wire points={[[49, swA], [BUS_A, swA]]} value={a} />
          <Junction x={BUS_A} y={swA} value={a} />
          <Wire points={[[49, swB], [BUS_B, swB]]} value={b} />
          <Junction x={BUS_B} y={swB} value={b} />
          <InputSwitch x={36} y={swA} value={a} label="A" name="Input A" onToggle={() => setA(1 - a)} />
          <InputSwitch x={36} y={swB} value={b} label="B" name="Input B" onToggle={() => setB(1 - b)} />

          {GALLERY.map((gg, i) => {
            const y = rowY(i);
            const pins = gatePins(gg.key, GX, y, GW, GH, gg.n);
            const out = outs[gg.key];
            const on = sel === gg.key;
            const [ox, oy] = pins.out;
            return (
              <g key={gg.key}>
                <Wire points={[[BUS_A, pins.ins[0][1]], pins.ins[0]]} value={a} />
                <Junction x={BUS_A} y={pins.ins[0][1]} value={a} />
                {gg.n === 2 && (
                  <>
                    <Wire points={[[BUS_B, pins.ins[1][1]], pins.ins[1]]} value={b} />
                    <Junction x={BUS_B} y={pins.ins[1][1]} value={b} />
                  </>
                )}
                <Wire points={[[ox, oy], [226, oy]]} value={out} />
                <g
                  className="lg-click"
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={`${gg.key} gate: ${gg.rule}. Output now ${out}`}
                  onClick={() => setSel(gg.key)}
                  onKeyDown={onKey(() => setSel(gg.key))}
                >
                  <rect className="lg-click__hover" x={GX - 12} y={y - 6} width={176} height={GH + 12} rx="9" fill={ui.accent} opacity="0" />
                  {on && <rect x={GX - 12} y={y - 6} width={176} height={GH + 12} rx="9" fill={ui.accent} opacity="0.12" />}
                  <Gate type={gg.key} x={GX} y={y} w={GW} h={GH} value={out} highlight={on} />
                  <ValueTag x={240} y={oy} value={out} size={18} />
                  <text x={256} y={oy + 5} fontSize="14" fontWeight="800" fill={on ? ui.accent : ui.ink}>
                    {gg.key}
                  </text>
                  <rect className="lg-click__focus" x={GX - 12} y={y - 6} width={176} height={GH + 12} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.4" />
                </g>
              </g>
            );
          })}
        </svg>

        <svg className="fk-svg" viewBox="0 0 340 176" role="group" aria-label="Truth table of the six gates" style={{ flex: '1 1 290px', maxWidth: 420 }}>
          <KitStyle />
          <rect x={TCOL[selCol] - 21} y={8} width={42} height={TROW(4) - 6} rx="6" fill={ui.accent} opacity="0.12" />
          <line x1={74} x2={74} y1={10} y2={TROW(4)} stroke={ui.grid} strokeWidth="2" />
          {THEAD.map((h, i) => (
            <text key={h} x={TCOL[i]} y={26} textAnchor="middle" fontSize={i < 2 ? 13 : 11} fontWeight="800" fill={i === selCol ? ui.accent : ui.ink2}>
              {h}
            </text>
          ))}
          {ROWS.map((r, k) => {
            const y = TROW(k);
            const isCur = k === current;
            const set = () => {
              setA(r.a);
              setB(r.b);
            };
            return (
              <g
                key={k}
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-label={`Row A = ${r.a}, B = ${r.b}: ${GALLERY.map((x) => `${x.key} ${r.out[x.key]}`).join(', ')}`}
                onClick={set}
                onKeyDown={onKey(set)}
              >
                <rect x={2} y={y} width={336} height={28} rx="6" fill={isCur ? ui.accent : ui.paper} opacity={isCur ? 0.22 : 0.001} />
                <rect className="lg-click__hover" x={2} y={y} width={336} height={28} rx="6" fill={ui.accent} opacity="0" />
                {[r.a, r.b, ...GALLERY.map((x) => r.out[x.key])].map((v, i) => (
                  <text key={i} x={TCOL[i]} y={y + 19} textAnchor="middle" fontSize="15" fontWeight={isCur || i < 2 ? 800 : 600} fill={levelColor(v)} className="fk-num">
                    {v}
                  </text>
                ))}
                <rect className="lg-click__focus" x={2} y={y} width={336} height={28} rx="6" fill="none" stroke={ui.accent} strokeWidth="2.2" />
              </g>
            );
          })}
          <text x={4} y={TROW(4) + 4} fontSize="10.5" fill={ui.ink2}>
            <tspan fill={signal.high} fontWeight="800">1</tspan> high <tspan fill={signal.low} fontWeight="800" dx="6">0</tspan> low · click a row to set A and B
          </text>
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p>
          <span className="fk-panel__title">{g.key}</span>: the output is {g.rule}.
        </p>
        <p className="fk-panel__meta">
          Now A = {a}{g.n === 2 ? `, B = ${b}` : ''}, so {g.key} gives {outs[g.key]}.
        </p>
      </div>
    </FigureFrame>
  );
}
