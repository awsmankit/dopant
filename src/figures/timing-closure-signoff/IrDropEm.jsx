import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ALPHA, emLifeRatio, irDrop } from './signoffModel.js';
import { clamp, useWidth } from './format.js';

// Aha (left): current × grid resistance = voltage lost before the cells, and a lower voltage makes every
// gate slower, so IR drop eats timing slack. (Right): electromigration life falls faster than current
// rises, and halves for about every 10 °C here.

const PATH_PS = 700;
const R_GRID = { 0.006: '6 mΩ', 0.003: '3 mΩ' };

function Scale({ x, y, ticks, fmt }) {
  return (
    <g>
      <line x1={x.range[0]} x2={x.range[1]} y1={y} y2={y} stroke={ui.ink2} strokeWidth="3" strokeLinecap="round" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y - 4} y2={y + 4} stroke={ui.ink2} />
          <text x={x(t)} y={y + 16} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{fmt(t)}</text>
        </g>
      ))}
    </g>
  );
}

function IrPanel({ current, setCurrent, res, setRes }) {
  const svgRef = useRef(null);
  const d = irDrop(current, res, PATH_PS);
  const xi = linear([0, 8], [40, 330]);
  const xp = linear([0, 800], [40, 330]);
  const W = 360;
  const H = 250;
  const zig = 'l6,-8 l8,16 l8,-16 l8,16 l8,-16 l8,16 l6,-8';
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="IR drop: supply, grid resistance and the cells">
      <text x={10} y={16} fontSize="12.5" fontWeight="800" fill={ui.ink}>IR drop slows the gates</text>
      {/* bump, resistor, cells */}
      <circle cx={34} cy={62} r={14} fill="#d8b04c" stroke={ui.ink} />
      <text x={34} y={92} textAnchor="middle" fontSize="10.5" fill={ui.ink}>bump {ALPHA.vdd} V</text>
      <line x1={48} x2={92} y1={62} y2={62} stroke={ui.ink} strokeWidth="2" />
      <g
        role="button"
        tabIndex={0}
        aria-label={`Grid and package resistance ${R_GRID[res]}. Press to ${res === 0.006 ? 'double the power straps' : 'go back to the original grid'}.`}
        onClick={() => setRes(res === 0.006 ? 0.003 : 0.006)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRes(res === 0.006 ? 0.003 : 0.006); } }}
        style={{ cursor: 'pointer' }}
        className="fk-drag"
      >
        <rect x={88} y={40} width={64} height={44} rx="8" fill={ui.accent} opacity="0.14" className="fk-drag__halo" />
        <path d={`M92,62 ${zig}`} fill="none" stroke={ui.accent} strokeWidth="2.4" />
        <text x={120} y={36} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.accent}>{R_GRID[res]}</text>
        <text x={120} y={98} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>{res === 0.006 ? 'click: double the straps' : 'straps doubled'}</text>
      </g>
      <line x1={144} x2={196} y1={62} y2={62} stroke={ui.ink} strokeWidth="2" />
      <rect x={196} y={38} width={140} height={48} rx="6" fill={d.dropMv > 30 ? '#fbe7e2' : '#fffaf0'} stroke={ui.ink} strokeWidth="1.6" />
      <text x={266} y={57} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>matrix engine cells</text>
      <text x={266} y={74} textAnchor="middle" fontSize="11" fill={d.dropMv > 30 ? ui.bad : ui.ink} className="fk-num">see {d.v.toFixed(3)} V</text>
      <text x={170} y={54} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.bad} className="fk-num">−{d.dropMv.toFixed(0)} mV</text>
      {/* current gauge */}
      <text x={10} y={124} fontSize="11" fontWeight="700" fill={ui.ink}>Current the block draws</text>
      <Scale x={xi} y={144} ticks={[0, 2, 4, 6, 8]} fmt={(t) => `${t} A`} />
      <DragHandle
        svgRef={svgRef}
        x={xi(current)}
        y={144}
        axis="x"
        label="Current drawn by the block"
        valueText={`${current.toFixed(1)} A, drop ${d.dropMv.toFixed(0)} millivolts`}
        onDrag={(p) => setCurrent(clamp(Math.round(xi.invert(p.x) * 2) / 2, 0, 8))}
        onStep={(dir) => setCurrent(clamp(current + dir * 0.5, 0, 8))}
      />
      {/* the path delay */}
      <text x={10} y={190} fontSize="11" fontWeight="700" fill={ui.ink}>A 700 ps path at that voltage</text>
      <rect x={xp(0)} y={198} width={xp(PATH_PS) - xp(0)} height={18} fill="#d9c39b" />
      <rect x={xp(PATH_PS)} y={198} width={Math.max(0, xp(PATH_PS + d.extraPs) - xp(PATH_PS))} height={18} fill={ui.bad} />
      <text x={xp(PATH_PS / 2)} y={211} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink}>700 ps</text>
      <text x={xp(0)} y={236} fontSize="10.5" fill={d.extraPs > 16 ? ui.bad : ui.ink} className="fk-num">
        +{d.extraPs.toFixed(1)} ps ({d.slowdown.toFixed(1)} % slower)
      </text>
    </svg>
  );
}

function EmPanel({ temp, setTemp, j, setJ }) {
  const svgRef = useRef(null);
  const life = emLifeRatio({ jRatio: j, tempC: temp });
  const xt = linear([85, 125], [40, 330]);
  const xj = linear([0.5, 2], [40, 330]);
  const xl = log10([0.1, 10], [40, 330]);
  const W = 360;
  const H = 250;
  const dots = Math.round(4 + j * 4);
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Electromigration: wire life against temperature and current density">
      <text x={10} y={16} fontSize="12.5" fontWeight="800" fill={ui.ink}>Electromigration wears wires out</text>
      <rect x={30} y={34} width={300} height={22} rx="3" fill="#c47a45" opacity={0.55 + 0.4 * ((temp - 85) / 40)} />
      {Array.from({ length: dots }, (_, i) => (
        <circle key={i} cx={36 + (i * 288) / dots} cy={45} r={2.6} fill={ui.blue} />
      ))}
      <text x={330} y={70} textAnchor="end" fontSize="10" fill={ui.ink2}>electrons push metal atoms along →</text>
      <text x={10} y={96} fontSize="11" fontWeight="700" fill={ui.ink}>Wire temperature</text>
      <Scale x={xt} y={112} ticks={[85, 95, 105, 115, 125]} fmt={(t) => `${t} °C`} />
      <DragHandle svgRef={svgRef} x={xt(temp)} y={112} axis="x" label="Wire temperature" valueText={`${temp} degrees Celsius`} onDrag={(p) => setTemp(clamp(Math.round(xt.invert(p.x) / 5) * 5, 85, 125))} onStep={(dir) => setTemp(clamp(temp + dir * 5, 85, 125))} />
      <text x={10} y={150} fontSize="11" fontWeight="700" fill={ui.ink}>Current density (× today’s)</text>
      <Scale x={xj} y={166} ticks={[0.5, 1, 1.5, 2]} fmt={(t) => `${t}×`} />
      <DragHandle svgRef={svgRef} x={xj(j)} y={166} axis="x" label="Current density, relative" valueText={`${j} times`} onDrag={(p) => setJ(clamp(Math.round(xj.invert(p.x) * 10) / 10, 0.5, 2))} onStep={(dir) => setJ(clamp(Math.round((j + dir * 0.1) * 10) / 10, 0.5, 2))} />
      <text x={10} y={204} fontSize="11" fontWeight="700" fill={ui.ink}>Expected life (× life at 105 °C, 1×)</text>
      <rect x={xl(0.1)} y={212} width={xl(10) - xl(0.1)} height={14} rx="3" fill="#fffaf0" stroke={ui.grid} />
      <rect x={xl(0.1)} y={212} width={clamp(xl(life), 40, 330) - xl(0.1)} height={14} rx="3" fill={life >= 1 ? ui.ok : ui.bad} opacity="0.85" />
      <line x1={xl(1)} x2={xl(1)} y1={208} y2={230} stroke={ui.ink} strokeWidth="1.4" />
      {[0.1, 1, 10].map((t) => (
        <text key={t} x={xl(t)} y={242} textAnchor="middle" fontSize="10" fill={ui.ink2}>{t}×</text>
      ))}
      <text x={330} y={204} textAnchor="end" fontSize="11" fontWeight="800" fill={life >= 1 ? ui.ok : ui.bad} className="fk-num">{life.toFixed(2)}×</text>
    </svg>
  );
}

export default function IrDropEm() {
  const [wrapRef, width] = useWidth();
  const two = width >= 640;
  const [current, setCurrent] = useState(4);
  const [res, setRes] = useState(0.006);
  const [temp, setTemp] = useState(105);
  const [j, setJ] = useState(1);
  const d = irDrop(current, res, PATH_PS);
  const life = emLifeRatio({ jRatio: j, tempC: temp });
  return (
    <FigureFrame
      title="Power integrity: voltage drop and wire wear-out"
      kind="interactive"
      hint="Drag the current along its scale, click the resistor to add power straps, and drag the wire's temperature and current."
      caption="IR drop: the block's current times the grid's resistance is lost before the cells, and slower cells eat timing slack: at 4 A the 700 ps path loses about 28 ps, more than the 16 ps the worked path was short. Electromigration: at these settings a wire 10 °C hotter lasts about half as long, and doubling its current cuts its life to 0.44."
      illustrative={`alpha-power delay model with V = ${ALPHA.vdd} V, Vt = ${ALPHA.vt} V, α = ${ALPHA.alpha}; Black's equation with Ea = 0.9 eV and n = 1.2. Static (average) drop only, and parameters not from any real process.`}
      description={`IR drop: ${current} A through ${R_GRID[res]} loses ${d.dropMv.toFixed(0)} mV (${d.percent.toFixed(1)} % of ${ALPHA.vdd} V), so cells see ${d.v.toFixed(3)} V and are ${d.slowdown.toFixed(1)} % slower: a 700 ps path takes ${d.extraPs.toFixed(1)} ps longer. Electromigration: at ${temp} °C and ${j} times the current density, expected life is ${life.toFixed(2)} times the life at 105 °C and 1 times.`}
      controls={
        <>
          <Readout label="Drop" value={`${d.dropMv.toFixed(0)} mV = ${d.percent.toFixed(1)} %`} tone={d.dropMv > 30 ? 'bad' : undefined} />
          <Readout label="Path slower by" value={`${d.extraPs.toFixed(1)} ps`} />
          <Readout label="Wire life" value={`${life.toFixed(2)}×`} tone={life >= 1 ? 'good' : 'bad'} />
          <Button onClick={() => { setCurrent(4); setRes(0.006); setTemp(105); setJ(1); }}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef} style={{ display: 'grid', gridTemplateColumns: two ? '1fr 1fr' : '1fr', gap: 8 }}>
        <IrPanel current={current} setCurrent={setCurrent} res={res} setRes={setRes} />
        <EmPanel temp={temp} setTemp={setTemp} j={j} setJ={setJ} />
      </div>
    </FigureFrame>
  );
}
