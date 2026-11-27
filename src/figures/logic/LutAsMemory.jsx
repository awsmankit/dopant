import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BitButtons, InputSwitch, KitStyle, LevelLegend, ValueTag, Wire } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { INPUTS, PRESETS, address, initHex, muxNet, presetName, readLut } from './lutModel.js';

// A 4-input LUT drawn as what it is: 16 stored bits and a 16:1 multiplexer tree. The inputs a, b, c, d
// are the address; the learner flips inputs and stored bits on the drawing and watches the selected
// bit travel through the mux tree (simulated gate by gate with logic.js) to the output f.

const W = 800;
const H = 522;
const ROW0 = 66;
const ROWH = 24;
const CELLX = 206;
const LX = [290, 380, 470, 560]; // mux columns
const MW = 24;
const yr = (i) => ROW0 + i * ROWH;

// centre y of mux j at level k (the midpoint of the rows it covers)
function muxY(level, j) {
  const span = 2 << level; // rows covered
  return (yr(j * span) + yr(j * span + span - 1)) / 2;
}
const muxH = (level) => (level === 0 ? 34 : 40);
const pinY = (level, j, which) => muxY(level, j) + (which ? 10 : -10);

function Mux({ level, j, value, onPath }) {
  const x = LX[level];
  const cy = muxY(level, j);
  const h = muxH(level);
  return (
    <g>
      <path
        d={`M${x},${cy - h / 2} L${x + MW},${cy - h / 2 + 7} L${x + MW},${cy + h / 2 - 7} L${x},${cy + h / 2} Z`}
        fill="#fffaf0"
        stroke={onPath ? ui.accent : ui.ink}
        strokeWidth={onPath ? 2.4 : 1.5}
      />
      <text x={x + 4} y={cy - 7} fontSize="8.5" fill={ui.ink2}>
        0
      </text>
      <text x={x + 4} y={cy + 13} fontSize="8.5" fill={ui.ink2}>
        1
      </text>
      <circle cx={x + MW + 3} cy={cy} r="2.6" fill={levelColor(value)} />
    </g>
  );
}

export default function LutAsMemory() {
  const [bits, setBits] = useState(PRESETS[0].bits);
  const [inputs, setInputs] = useState({ a: 1, b: 1, c: 0, d: 0 });
  const [ff, setFf] = useState(false);
  const [q, setQ] = useState(0);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;

  const addr = address(inputs);
  const { f, nets } = readLut(bits, inputs);
  const init = initHex(bits);
  const name = presetName(bits);
  const flipBit = (i) => setBits((b) => b.map((v, k) => (k === i ? 1 - v : v)));
  const flipIn = (n) => setInputs((s) => ({ ...s, [n]: 1 - s[n] }));
  const onPath = (level, j) => j === addr >> (level + 1);
  const inputOnPath = (level, j, which) => onPath(level, j) && ((addr >> level) & 1) === which;

  const outX = LX[3] + MW + 3;
  const outY = muxY(3, 0);

  return (
    <FigureFrame
      title="A look-up table is a 16-bit memory"
      kind="interactive"
      hint="Flip the inputs a to d and watch which stored bit is routed to f; then click stored bits to change the function itself."
      caption={`The four inputs are just an address (a + 2b + 4c + 8d) into 16 stored bits, and a tree of multiplexers delivers the addressed bit to f. Store a function's truth table and the LUT computes it: the chapter's f = (a·b) + (c ⊕ d) is INIT = 16'h8FF8, and any of the 65,536 four-input functions fits the same hardware.`}
      description={`Sixteen stored bits, address 0 at the top, read through a 16:1 multiplexer tree (8, 4, 2 and 1 two-input multiplexers selected by a, b, c and d). Stored bits from address 15 down to 0: ${bits.slice().reverse().join('')}, so INIT = ${init}${name ? `, which is ${name}` : ''}. Inputs a = ${inputs.a}, b = ${inputs.b}, c = ${inputs.c}, d = ${inputs.d} select address ${addr}, whose stored bit ${bits[addr]} appears at f.`}
      controls={
        <>
          {narrow && (
            <>
              <BitButtons label="Inputs (the address)" bits={['d', 'c', 'b', 'a'].map((n) => ({ value: inputs[n], name: `Input ${n} (button)`, label: `${n}=${inputs[n]}`, onToggle: () => flipIn(n) }))} />
              {[3, 2, 1, 0].map((nib) => {
                const idx = [4 * nib + 3, 4 * nib + 2, 4 * nib + 1, 4 * nib];
                const hexDigit = (8 * bits[idx[0]] + 4 * bits[idx[1]] + 2 * bits[idx[2]] + bits[idx[3]]).toString(16).toUpperCase();
                return (
                  <BitButtons
                    key={nib}
                    label={`Stored bits ${idx[0]} to ${idx[3]} (hex digit ${hexDigit})`}
                    bits={idx.map((i) => ({ value: bits[i], name: `Stored bit ${i} (button)`, label: String(bits[i]), onToggle: () => flipBit(i) }))}
                  />
                );
              })}
            </>
          )}
          <Readout label="INIT value" value={init} />
          <Readout label="Address → f" value={`${addr} → ${f}`} />
          <Readout label="Function stored" value={name ?? 'your own (one of 65,536)'} />
          <div className="fk-seg">
            <span className="fk-seg__label">Load a truth table</span>
            <div className="fk-seg__row">
              {PRESETS.map((p) => (
                <Button key={p.key} onClick={() => setBits(p.bits)}>
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
          <Toggle label="Register the output (flip-flop after the LUT)" checked={ff} onChange={setFf} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={narrow ? `0 0 ${W - 130} ${H - 60}` : `0 0 ${W} ${H}`} role="group" aria-label="Four-input look-up table: stored bits and multiplexer tree">
          <KitStyle />
          {!narrow && <LevelLegend x={W - 160} y={20} />}

          {/* inputs = address */}
          <text x={52} y={30} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink}>
            inputs
          </text>
          {INPUTS.map((n, i) => (
            <InputSwitch key={n} x={58} y={70 + i * 54} value={inputs[n]} label={n} name={`Input ${n}`} onToggle={() => flipIn(n)} />
          ))}
          <text x={14} y={300} fontSize="11" fill={ui.ink2}>
            <tspan x={14}>address =</tspan>
            <tspan x={14} dy="15">a + 2b + 4c + 8d</tspan>
            <tspan x={14} dy="17" fontSize="12" fontWeight="700" fill={ui.accent}>
              = {inputs.a}+{2 * inputs.b}+{4 * inputs.c}+{8 * inputs.d}
            </tspan>
            <tspan x={14} dy="24" fontSize="20" fontWeight="800" fill={ui.accent}>
              = {addr}
            </tspan>
          </text>

          {/* the stored bits */}
          <text x={128} y={44} textAnchor="end" fontSize="10.5" fontWeight="800" fill={ui.ink2}>
            address
          </text>
          <text x={168} y={44} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink2}>
            d c b a
          </text>
          <text x={CELLX + 10} y={44} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink2}>
            stored
          </text>
          <rect x={96} y={yr(0) - 14} width={CELLX - 82} height={16 * ROWH + 4} rx="8" fill="none" stroke={ui.grid} strokeWidth="1.5" />
          {bits.map((b, i) => {
            const sel = i === addr;
            return (
              <g key={i}>
                {sel && <rect x={98} y={yr(i) - 11} width={CELLX - 86 + 30} height={22} rx="5" fill={ui.accent} opacity="0.2" />}
                <text x={128} y={yr(i) + 4} textAnchor="end" fontSize="11" fontWeight={sel ? 800 : 500} fill={sel ? ui.accent : ui.ink} className="fk-num">
                  {i}
                </text>
                <text x={168} y={yr(i) + 4} textAnchor="middle" fontSize="10.5" fill={ui.ink2} className="fk-num">
                  {[(i >> 3) & 1, (i >> 2) & 1, (i >> 1) & 1, i & 1].join(' ')}
                </text>
                <InputSwitch x={CELLX + 10} y={yr(i)} size={18} value={b} name={`Stored bit at address ${i}`} onToggle={() => flipBit(i)} />
              </g>
            );
          })}

          {/* select lines */}
          {INPUTS.map((n, level) => (
            <g key={n}>
              <line x1={LX[level] + MW / 2} x2={LX[level] + MW / 2} y1={50} y2={yr(15) + 16} stroke={levelColor(inputs[n])} strokeWidth="1.4" strokeDasharray="3 4" opacity="0.8" />
              <ValueTag x={LX[level] + MW / 2} y={40} value={inputs[n]} size={16} />
              <text x={LX[level] + MW / 2} y={24} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink}>
                {n} picks
              </text>
            </g>
          ))}

          {/* path underlay */}
          {(() => {
            const pts = [[CELLX + 20, yr(addr)]];
            let cur = [CELLX + 20, yr(addr)];
            for (let level = 0; level < 4; level++) {
              const j = addr >> (level + 1);
              const which = (addr >> level) & 1;
              const py = pinY(level, j, which);
              const midX = LX[level] - 12;
              pts.push([midX, cur[1]], [midX, py], [LX[level], py], [LX[level] + MW, muxY(level, j)]);
              cur = [LX[level] + MW, muxY(level, j)];
            }
            pts.push([outX + 40, outY]);
            return <path d={pts.map((p, k) => `${k ? 'L' : 'M'}${p[0]},${p[1]}`).join('')} fill="none" stroke={ui.accent} strokeWidth="10" strokeOpacity="0.22" strokeLinejoin="round" />;
          })()}

          {/* wires from stored bits into level 0 */}
          {bits.map((b, i) => {
            const j = i >> 1;
            const which = i & 1;
            const py = pinY(0, j, which);
            const midX = LX[0] - 12 - (which ? 0 : 6);
            return <Wire key={i} points={[[CELLX + 20, yr(i)], [midX, yr(i)], [midX, py], [LX[0], py]]} value={b} width={inputOnPath(0, j, which) ? 3 : 1.8} />;
          })}
          {/* wires between mux levels */}
          {[1, 2, 3].map((level) =>
            Array.from({ length: 8 >> level }, (_, j) =>
              [0, 1].map((which) => {
                const src = 2 * j + which;
                const sy = muxY(level - 1, src);
                const py = pinY(level, j, which);
                const midX = LX[level] - 14 - (which ? 0 : 6);
                const v = nets[muxNet(level - 1, src)];
                return <Wire key={`${level}-${j}-${which}`} points={[[LX[level - 1] + MW + 3, sy], [midX, sy], [midX, py], [LX[level], py]]} value={v} width={inputOnPath(level, j, which) ? 3 : 1.8} />;
              }),
            ),
          )}
          {[0, 1, 2, 3].map((level) => Array.from({ length: 8 >> level }, (_, j) => <Mux key={`${level}-${j}`} level={level} j={j} value={nets[muxNet(level, j)]} onPath={onPath(level, j)} />))}
          <text x={96} y={yr(15) + 34} fontSize="11" fontWeight="800" fill={ui.ink}>
            INIT = {init}
          </text>
          <text x={(LX[0] + LX[3] + MW) / 2 + 30} y={yr(15) + 34} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
            16:1 multiplexer tree: 8 + 4 + 2 + 1 two-input multiplexers
          </text>

          {/* output */}
          <Wire points={[[outX, outY], [outX + 40, outY]]} value={f} width={3} />
          <ValueTag x={outX + 52} y={outY} value={f} size={22} />
          <text x={outX + 52} y={outY - 18} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>
            f
          </text>
          <text x={outX + 26} y={outY + 34} fontSize="10.5" fill={ui.ink2}>
            <tspan x={outX + 8}>stored bit {addr}</tspan>
            <tspan x={outX + 8} dy="13">appears at f</tspan>
          </text>

          {ff && (
            <g>
              <Wire points={[[outX + 64, outY], [outX + 92, outY]]} value={f} width={3} />
              <rect x={outX + 92} y={outY - 30} width="54" height="60" rx="5" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
              <text x={outX + 98} y={outY + 4} fontSize="11" fontWeight="700" fill={ui.ink}>
                D
              </text>
              <text x={outX + 140} y={outY + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink}>
                Q
              </text>
              <g
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-label="Clock edge: the flip-flop stores f"
                onClick={() => setQ(f)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setQ(f);
                  }
                }}
              >
                <rect x={outX + 82} y={outY + 34} width="74" height="26" rx="7" fill={ui.accent} opacity="0.16" />
                <path d={`M${outX + 92},${outY + 18} L${outX + 100},${outY + 24} L${outX + 92},${outY + 30}`} fill="none" stroke={ui.ink} strokeWidth="1.5" />
                <text x={outX + 119} y={outY + 51} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.accent}>
                  clock it
                </text>
                <rect className="lg-click__focus" x={outX + 80} y={outY + 32} width="78" height="30" rx="8" fill="none" stroke={ui.accent} strokeWidth="2" />
              </g>
              <Wire points={[[outX + 146, outY], [outX + 166, outY]]} value={q} width={3} />
              <ValueTag x={outX + 178} y={outY} value={q} size={20} />
              <text x={outX + 119} y={outY - 38} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
                flip-flop beside the LUT
              </text>
            </g>
          )}

          {/* LUT6 = two LUT5 (left out on phones) */}
          {!narrow && (
          <g transform={`translate(${outX + 34} 350)`}>
            <text x={0} y={0} fontSize="11.5" fontWeight="800" fill={ui.ink}>
              A 7-series LUT6
            </text>
            <rect x={14} y={12} width="64" height="36" rx="4" fill="#fffaf0" stroke={ui.ink} />
            <text x={46} y={28} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink}>
              LUT5
            </text>
            <text x={46} y={41} textAnchor="middle" fontSize="9" fill={ui.ink2}>
              32 bits
            </text>
            <rect x={14} y={56} width="64" height="36" rx="4" fill="#fffaf0" stroke={ui.ink} />
            <text x={46} y={72} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink}>
              LUT5
            </text>
            <text x={46} y={85} textAnchor="middle" fontSize="9" fill={ui.ink2}>
              32 bits
            </text>
            <path d={`M0,30 H14 M0,74 H14 M6,30 V74`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />
            <text x={-2} y={56} textAnchor="end" fontSize="9.5" fill={ui.ink2}>
              5 shared
            </text>
            <path d={`M100,40 L114,46 L114,66 L100,72 Z`} fill="#fffaf0" stroke={ui.ink} />
            <path d="M78,30 H92 V46 H100 M78,74 H92 V66 H100" fill="none" stroke={ui.ink2} strokeWidth="1.4" />
            <path d="M114,56 H136" fill="none" stroke={ui.ink2} strokeWidth="1.4" />
            <text x={138} y={60} fontSize="10" fontWeight="700" fill={ui.ink}>
              O6
            </text>
            <path d="M84,74 V100 H136" fill="none" stroke={ui.ink2} strokeWidth="1.4" />
            <text x={138} y={104} fontSize="10" fontWeight="700" fill={ui.ink}>
              O5
            </text>
            <path d="M107,116 V68" fill="none" stroke={ui.ink2} strokeWidth="1.2" strokeDasharray="3 3" />
            <text x={107} y={128} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>
              6th input
            </text>
            <text x={0} y={146} fontSize="9.5" fill={ui.ink2}>
              <tspan x={0}>64 bits: one 6-input function,</tspan>
              <tspan x={0} dy="12">or two 5-input ones</tspan>
            </text>
          </g>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
