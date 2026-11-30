import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { Gate, InputSwitch, Junction, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins, levelColor } from '../logic/circuitGeom.js';
import { RAILS, RECIPES, START, TARGETS, TRANSISTORS_PER_NAND, Y_SOURCES, compare, evaluateBuild, sourcesFor, usedGates } from './gatesModel.js';

// A NAND-only breadboard. Signal lines (A, B and the output of each NAND) run across the top; each NAND
// input is a wire whose top end (an orange dot) the learner drags onto any line it may use. Y's wire is
// dragged the same way. The truth table checks the build against the chosen target.

const W = 414;
const H = 262;
const RAIL_Y = { A: 30, B: 56, g1: 82, g2: 108, g3: 134, g4: 160 };
const RAIL_END = 384;
const GY = 196;
const GW = 32;
const GH = 40;
const gx = (i) => 70 + i * 80;
const pins = (i) => gatePins('NAND', gx(i), GY, GW, GH, 2);
const inX = (i, j) => gx(i) - (j === 0 ? 10 : 21);
const outX = (i) => gx(i) + GW + 15;
const railStart = (r) => (r === 'A' || r === 'B' ? 37 : outX(Number(r.slice(1)) - 1));
const Y_X = 374;
const Y_ROW = GY + GH / 2;

const DONE = {
  NOT: 'NAND(A, A) is NOT A: tie both inputs to the same line. That is 1 NAND, 4 transistors; a real inverter needs only 2.',
  AND: 'AND is a NAND followed by a NOT. Here that is 2 NANDs, 8 transistors. A chip builds it as one NAND plus a 2-transistor inverter: 4 + 2 = 6.',
  OR: 'OR is a NAND of NOT A and NOT B: 3 NANDs, 12 transistors.',
  XOR: 'XOR takes 4 NANDs, 16 transistors. Chip libraries keep a smaller ready-made XOR, but NAND alone was enough.',
};

function nearestRail(y, options) {
  let best = options[0];
  for (const r of options) if (Math.abs(RAIL_Y[r] - y) < Math.abs(RAIL_Y[best] - y)) best = r;
  return best;
}

function stepRail(cur, options, dir) {
  const i = options.indexOf(cur);
  // up the drawing (ArrowUp, dir +1) means an earlier line in the list
  return options[Math.max(0, Math.min(options.length - 1, i - dir))];
}

export default function NandBuilder() {
  const svgRef = useRef(null);
  const [build, setBuild] = useState(START);
  const [target, setTarget] = useState('AND');
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);

  const v = evaluateBuild(build, a, b);
  const used = usedGates(build);
  const rows = compare(build, target);
  const good = rows.filter((r) => r.ok).length;
  const solved = good === 4;
  const current = rows.findIndex((r) => r.a === a && r.b === b);

  const setPin = (i, j, src) =>
    setBuild((s) => ({ ...s, gates: s.gates.map((g, k) => (k === i ? g.map((x, m) => (m === j ? src : x)) : g)) }));
  const setY = (src) => setBuild((s) => ({ ...s, y: src }));

  const railUsed = (r) => r === 'A' || r === 'B' || used.has(r);

  return (
    <FigureFrame
      title="Build anything from NAND"
      kind="interactive"
      hint="Drag the orange dot on top of a wire up or down to plug it into another line. Make Y match the target in every row."
      caption="Each NAND input can take A, B or the output of an earlier NAND. Two NANDs make AND, three make OR, four make XOR: NAND alone can build any logic function, which is why so few kinds of gate are needed."
      description={`Target ${TARGETS[target].label}. Gates: ${build.gates.map((g, i) => `g${i + 1} = NAND(${g[0]}, ${g[1]})${used.has(`g${i + 1}`) ? '' : ' (unused)'}`).join('; ')}. Y = ${build.y}. With A = ${a} and B = ${b}, Y = ${v.y}. Y matches the target on ${good} of 4 rows, using ${used.size} NAND gates (${used.size * TRANSISTORS_PER_NAND} transistors).`}
      controls={
        <>
          <Segmented label="Target" value={target} onChange={setTarget} options={Object.keys(TARGETS).map((k) => ({ value: k, label: TARGETS[k].label }))} />
          <Button onClick={() => setBuild(RECIPES[target])}>Show a recipe</Button>
          <Button onClick={() => setBuild(START)}>Start again</Button>
          <Readout label="Rows right" value={`${good} of 4`} tone={solved ? 'good' : 'bad'} />
          <Readout label="NAND gates used" value={`${used.size} (${used.size * TRANSISTORS_PER_NAND} transistors)`} />
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '4px 12px', padding: '8px 6px 0' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="NAND-only circuit with draggable wires" style={{ flex: '3 1 320px', maxWidth: 600, userSelect: 'none' }}>
          <KitStyle />
          {/* signal lines */}
          {RAILS.map((r) => (
            <g key={r} opacity={railUsed(r) ? 1 : 0.35}>
              <Wire points={[[railStart(r), RAIL_Y[r]], [RAIL_END, RAIL_Y[r]]]} value={v[r]} width={2.2} />
              {r.startsWith('g') && (
                <text x={railStart(r) - 5} y={RAIL_Y[r] - 4} textAnchor="end" fontSize="11" fontWeight="800" fill={ui.ink2}>
                  {r}
                </text>
              )}
            </g>
          ))}
          <InputSwitch x={26} y={RAIL_Y.A} size={22} value={a} label="A" name="Input A" onToggle={() => setA(1 - a)} />
          <InputSwitch x={26} y={RAIL_Y.B} size={22} value={b} label="B" name="Input B" onToggle={() => setB(1 - b)} />

          {/* gates and their wires */}
          {build.gates.map((g, i) => {
            const name = `g${i + 1}`;
            const p = pins(i);
            const dim = !used.has(name);
            const [ox, oy] = p.out;
            return (
              <g key={name} opacity={dim ? 0.4 : 1}>
                {g.map((src, j) => (
                  <Wire key={j} points={[[inX(i, j), RAIL_Y[src]], [inX(i, j), p.ins[j][1]], p.ins[j]]} value={v[src]} />
                ))}
                <Wire points={[[ox, oy], [outX(i), oy], [outX(i), RAIL_Y[name]]]} value={v[name]} />
                <Junction x={outX(i)} y={RAIL_Y[name]} value={v[name]} />
                <Gate type="NAND" x={gx(i)} y={GY} w={GW} h={GH} value={v[name]} label={name} />
              </g>
            );
          })}
          <text x={gx(0) - 21} y={GY + GH + 22} fontSize="10.5" fill={ui.ink2}>
            each NAND = {TRANSISTORS_PER_NAND} transistors; faded gates are not connected to Y
          </text>

          {/* output */}
          <Wire points={[[Y_X, RAIL_Y[build.y]], [Y_X, Y_ROW], [Y_X + 6, Y_ROW]]} value={v.y} />
          <ValueTag x={Y_X + 16} y={Y_ROW} value={v.y} size={20} />
          <text x={Y_X + 30} y={Y_ROW + 5} fontSize="15" fontWeight="800" fill={ui.ink}>
            Y
          </text>

          {/* drag handles on top */}
          {build.gates.map((g, i) => {
            const opts = sourcesFor(i + 1);
            return g.map((src, j) => (
              <DragHandle
                key={`${i}-${j}`}
                svgRef={svgRef}
                x={inX(i, j)}
                y={RAIL_Y[src]}
                axis="y"
                hitRadius={12}
                label={`Input ${j + 1} of gate g${i + 1}`}
                valueText={`connected to ${src}`}
                onDrag={({ y }) => setPin(i, j, nearestRail(y, opts))}
                onStep={(dir) => setPin(i, j, stepRail(src, opts, dir))}
              >
                <circle r="9" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
                <circle r="5.5" fill={ui.accent} stroke="#fff" strokeWidth="1.8" />
              </DragHandle>
            ));
          })}
          <DragHandle
            svgRef={svgRef}
            x={Y_X}
            y={RAIL_Y[build.y]}
            axis="y"
            hitRadius={12}
            label="Output Y"
            valueText={`connected to ${build.y}`}
            onDrag={({ y }) => setY(nearestRail(y, Y_SOURCES))}
            onStep={(dir) => setY(stepRail(build.y, Y_SOURCES, dir))}
          >
            <circle r="9" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
            <circle r="5.5" fill={ui.accent} stroke="#fff" strokeWidth="1.8" />
          </DragHandle>
        </svg>

        <svg className="fk-svg" viewBox="0 0 250 178" role="group" aria-label="Truth table: your Y against the target" style={{ flex: '1 1 220px', maxWidth: 300 }}>
          <KitStyle />
          {['A', 'B', 'your Y', 'target'].map((h, i) => (
            <text key={h} x={[22, 54, 112, 178][i]} y={22} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink2}>
              {h}
            </text>
          ))}
          <text x={178} y={36} textAnchor="middle" fontSize="10" fill={ui.ink2}>
            {TARGETS[target].label}
          </text>
          {rows.map((r, k) => {
            const y = 44 + k * 30;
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
                aria-label={`Row A = ${r.a}, B = ${r.b}: your Y ${r.y}, target ${r.want}, ${r.ok ? 'right' : 'wrong'}`}
                onClick={set}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    set();
                  }
                }}
              >
                <rect x={2} y={y} width={246} height={26} rx="6" fill={k === current ? ui.accent : ui.paper} opacity={k === current ? 0.22 : 0.001} />
                <rect className="lg-click__hover" x={2} y={y} width={246} height={26} rx="6" fill={ui.accent} opacity="0" />
                {[r.a, r.b, r.y, r.want].map((val, i) => (
                  <text key={i} x={[22, 54, 112, 178][i]} y={y + 18} textAnchor="middle" fontSize="15" fontWeight="800" fill={levelColor(val)} className="fk-num">
                    {val}
                  </text>
                ))}
                <text x={226} y={y + 18} textAnchor="middle" fontSize="15" fontWeight="800" fill={r.ok ? ui.ok : signal.unknown}>
                  {r.ok ? '✓' : '✗'}
                </text>
                <rect className="lg-click__focus" x={2} y={y} width={246} height={26} rx="6" fill="none" stroke={ui.accent} strokeWidth="2.2" />
              </g>
            );
          })}
          <text x={4} y={170} fontSize="10.5" fill={ui.ink2}>
            click a row to set A and B
          </text>
        </svg>
      </div>
      <div className={`fk-panel${solved ? ' fk-panel--ok' : ''}`} aria-live="polite">
        {solved ? (
          <p>
            <span className="fk-panel__title">It works.</span> {DONE[target]}
          </p>
        ) : (
          <p>
            Y matches {TARGETS[target].label} on {good} of 4 rows. Fix the rows marked ✗, or press Show a recipe.
          </p>
        )}
      </div>
    </FigureFrame>
  );
}
