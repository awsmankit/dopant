import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { niceTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import ValueTrack from './ValueTrack.jsx';
import { compareSplit } from './yieldModel.js';

// One big die against n chiplets. The learner drags the corner of the big die to set the design area and
// picks the number of chiplets; gauges set defect density, interface overhead, test confidence and
// attach yield. Bars show the wafer area spent per good package, split into where it goes.
const K = 4.5; // px per mm in the die drawing
const A_MIN = 100;
const A_MAX = 858;
const PRESET = { area: 814, d0: 0.1, n: 4, overhead: 0.05, testConf: 0.99, attachYield: 0.995 };
const LAYOUT = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 8: [4, 2] };
const SEG = [
  { key: 'used', label: 'silicon in the package', color: '#6c7b92' },
  { key: 'badDies', label: 'lost to bad dies', color: '#b50f27' },
  { key: 'assembly', label: 'lost to test escapes and failed attach', color: '#e0a21b' },
];
const mm2 = (v) => `${Math.round(v).toLocaleString('en-US')} mm²`;
const pc = (v, d = 1) => `${(v * 100).toFixed(d)} %`;

function segments(c) {
  return { used: c.siliconArea, badDies: c.perGoodSet - c.siliconArea, assembly: c.perGoodPackage - c.perGoodSet };
}

export default function ChipletCostInteractive() {
  const [s, setS] = useState(PRESET);
  const set = (k) => (v) => setS((o) => ({ ...o, [k]: v }));
  const r = compareSplit({ totalMm2: s.area, d0: s.d0, n: s.n, overhead: s.overhead, testConf: s.testConf, attachYield: s.attachYield });

  return (
    <FigureFrame
      title="One big die or several chiplets?"
      kind="interactive"
      hint="Drag the corner of the big die to change the design size, then try 1, 2, 4 or 8 chiplets. Where does splitting stop paying?"
      caption="Small dies yield better, so splitting a large design wastes far less silicon on bad dies. But every chiplet adds interface area, and every die in a package adds a chance of a test escape or a failed attach. Splitting pays for big designs at high defect density, and barely or not at all for small ones."
      illustrative="Poisson yield, perfect sorting of bad dies before assembly except for the stated test confidence, one attach step per die, and no cost for the interposer, bridges or extra test. Silicon area is a stand-in for cost."
      description={`Design of ${mm2(s.area)} at a defect density of ${s.d0.toFixed(2)} per cm², split into ${s.n} chiplet${s.n > 1 ? 's' : ''} with ${pc(s.overhead, 0)} interface overhead, test confidence ${pc(s.testConf)} per die and attach yield ${pc(s.attachYield)} per die. One die: yield ${r.mono.dieYield.toFixed(3)}, ${mm2(r.mono.perGoodSet)} of wafer per good die, ${mm2(r.mono.perGoodPackage)} per good package. Chiplets of ${r.split.dieArea.toFixed(1)} mm²: yield ${r.split.dieYield.toFixed(3)} each, ${mm2(r.split.perGoodSet)} per good set, package yield ${r.split.packageYield.toFixed(3)}, ${mm2(r.split.perGoodPackage)} per good package. Chiplets use ${pc(r.ratio, 0)} of the monolithic silicon per good package. With the chapter's preset (814 mm², 0.1 per cm², 4 chiplets, 5 % overhead) the per-good-set figures are 1,837 and 1,058 mm².`}
      controls={
        <>
          <Readout label="Die yield: one / each chiplet" value={`${r.mono.dieYield.toFixed(3)} / ${r.split.dieYield.toFixed(3)}`} />
          <Readout label="Package yield: one / chiplets" value={`${r.mono.packageYield.toFixed(3)} / ${r.split.packageYield.toFixed(3)}`} />
          <Readout label="Per good set of dies" value={`${Math.round(r.mono.perGoodSet).toLocaleString('en-US')} vs ${Math.round(r.split.perGoodSet).toLocaleString('en-US')} mm²`} />
          <Readout label="Chiplets need" value={`${pc(r.ratio, 0)} of the silicon`} tone={r.ratio < 0.999 ? 'good' : r.ratio > 1.001 ? 'bad' : undefined} />
          <Button onClick={() => setS(PRESET)}>Chapter's example</Button>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 6, padding: '10px 12px' }}>
        <Segmented label="Split the design into" value={s.n} options={[1, 2, 4, 8].map((v) => ({ value: v, label: v === 1 ? '1 die' : `${v} chiplets` }))} onChange={set('n')} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', alignItems: 'flex-start' }}>
          <DiesDrawing s={s} r={r} onArea={set('area')} />
          <Bars r={r} n={s.n} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 28px', justifyContent: 'center' }}>
          <div style={{ flex: '1 1 40%', minWidth: 240, maxWidth: 440 }}>
            <ValueTrack label="Defect density" value={s.d0} min={0.05} max={0.3} step={0.01} bigStep={0.05} onChange={set('d0')} format={(v) => `${v.toFixed(2)} per cm²`} tickFormat={(v) => v.toFixed(2)} ticks={[0.05, 0.1, 0.2, 0.3]} />
          </div>
          <div style={{ flex: '1 1 40%', minWidth: 240, maxWidth: 440 }}>
            <ValueTrack label="Interface area per chiplet" value={s.overhead} min={0} max={0.15} step={0.01} bigStep={0.05} onChange={set('overhead')} format={(v) => `+${Math.round(v * 100)} %`} tickFormat={(v) => `${Math.round(v * 100)}`} ticks={[0, 0.05, 0.1, 0.15]} />
          </div>
          <div style={{ flex: '1 1 40%', minWidth: 240, maxWidth: 440 }}>
            <ValueTrack label="Test confidence per die" value={s.testConf} min={0.98} max={1} step={0.001} bigStep={0.005} onChange={set('testConf')} format={(v) => pc(v)} tickFormat={(v) => `${(v * 100).toFixed(1)}`} ticks={[0.98, 0.985, 0.99, 0.995, 1]} />
          </div>
          <div style={{ flex: '1 1 40%', minWidth: 240, maxWidth: 440 }}>
            <ValueTrack label="Attach yield per die" value={s.attachYield} min={0.98} max={1} step={0.001} bigStep={0.005} onChange={set('attachYield')} format={(v) => pc(v)} tickFormat={(v) => `${(v * 100).toFixed(1)}`} ticks={[0.98, 0.985, 0.99, 0.995, 1]} />
          </div>
        </div>
      </div>
    </FigureFrame>
  );
}

// The big die (to scale, draggable corner) beside the chiplets it becomes (to scale, with the interface
// strip shaded).
function DiesDrawing({ s, r, onArea }) {
  const svgRef = useRef(null);
  const W = 400;
  const H = 214;
  const side = Math.sqrt(s.area) * K;
  const ox = 16;
  const oy = 34;
  const [cols, rows] = LAYOUT[s.n];
  const cs = Math.sqrt(r.split.dieArea) * K;
  const gap = 6;
  const cx0 = 176;
  const strip = s.n > 1 ? cs * (s.overhead / (1 + s.overhead)) : 0;
  const clampA = (a) => Math.min(A_MAX, Math.max(A_MIN, a));
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ flex: '1 1 300px', maxWidth: 520 }} role="group" aria-label="The design as one die and as chiplets, to scale">
      <text x={ox} y={18} fontSize="13" fontWeight="700" fill={ui.ink}>One die, {mm2(s.area)}</text>
      <rect x={ox} y={oy} width={side} height={side} fill="#8aa0c0" stroke={ui.ink} strokeWidth="1.5" />
      <text x={ox + side / 2} y={oy + side / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">Y = {r.mono.dieYield.toFixed(2)}</text>
      <DragHandle
        svgRef={svgRef}
        x={ox + side}
        y={oy + side}
        axis="xy"
        label="Design area"
        valueText={`${Math.round(s.area)} square millimetres`}
        onDrag={(p) => onArea(clampA((Math.max(p.x - ox, p.y - oy) / K) ** 2))}
        onStep={(dir, big) => onArea(clampA(Math.round(s.area + dir * (big ? 100 : 10))))}
      />
      <text x={cx0} y={18} fontSize="13" fontWeight="700" fill={ui.ink}>
        {s.n === 1 ? 'Not split' : `${s.n} chiplets of ${r.split.dieArea.toFixed(1)} mm²`}
      </text>
      {Array.from({ length: s.n }, (_, i) => {
        const c = i % cols;
        const rr = Math.floor(i / cols);
        const x = cx0 + c * (cs + gap);
        const y = oy + rr * (cs + gap);
        return (
          <g key={i}>
            <rect x={x} y={y} width={cs} height={cs} fill="#8aa0c0" stroke={ui.ink} strokeWidth="1.2" />
            {strip > 0 && <rect x={c % 2 === 0 ? x + cs - strip : x} y={y} width={strip} height={cs} fill={ui.accent} opacity="0.8" />}
          </g>
        );
      })}
      {s.n > 1 && (
        <g transform={`translate(${cx0} ${oy + rows * (cs + gap) + 14})`}>
          <rect width={12} height={12} fill={ui.accent} opacity="0.8" />
          <text x={18} y={11} fontSize="12" fill={ui.ink2}>die-to-die interface, yield {r.split.dieYield.toFixed(2)} each</text>
        </g>
      )}
      <text x={ox} y={oy + side + 22} fontSize="11.5" fill={ui.ink2}>All dies drawn to the same scale</text>
    </svg>
  );
}

function Bars({ r, n }) {
  const W = 400;
  const L = 92;
  const R = 20;
  const rowsData = [
    { name: 'One die', c: r.mono },
    { name: n === 1 ? '1 die' : `${n} chiplets`, c: r.split },
  ];
  const max = Math.max(r.mono.perGoodPackage, r.split.perGoodPackage);
  const top = max * 1.22; // room for the total after the longest bar
  const ticks = niceTicks(0, top, 4).filter((t) => t <= top);
  const x = (v) => L + (v / top) * (W - L - R);
  return (
    <svg className="fk-svg" viewBox={`0 0 ${W} 210`} style={{ flex: '1 1 300px', maxWidth: 520 }} role="img" aria-label={`Wafer area per good package: one die ${mm2(r.mono.perGoodPackage)}, chiplets ${mm2(r.split.perGoodPackage)}`}>
      <text x={8} y={18} fontSize="13" fontWeight="700" fill={ui.ink}>Wafer area spent per good package</text>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={30} y2={138} stroke={ui.grid} />
          <text x={x(t)} y={152} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>{t.toLocaleString('en-US')}</text>
        </g>
      ))}
      {rowsData.map((row, i) => {
        const seg = segments(row.c);
        let acc = 0;
        const y = 40 + i * 50;
        return (
          <g key={row.name}>
            <text x={L - 8} y={y + 20} textAnchor="end" fontSize="13" fontWeight="700" fill={ui.ink}>{row.name}</text>
            {SEG.map((sg) => {
              const x0 = x(acc);
              acc += seg[sg.key];
              return <rect key={sg.key} x={x0} y={y} width={Math.max(0, x(acc) - x0)} height={30} fill={sg.color} />;
            })}
            <text x={x(acc) + 6} y={y + 20} fontSize="13" fontWeight="700" fill={ui.ink} className="fk-num">
              {Math.round(row.c.perGoodPackage).toLocaleString('en-US')}
            </text>
          </g>
        );
      })}
      {SEG.map((sg, i) => (
        <g key={sg.key} transform={`translate(${8} ${168 + i * 15})`}>
          <rect width={11} height={11} fill={sg.color} />
          <text x={17} y={10} fontSize="12" fill={ui.ink2}>{sg.label}</text>
        </g>
      ))}
      <text x={W - 6} y={152 + 16} textAnchor="end" fontSize="11.5" fill={ui.ink2}>mm²</text>
    </svg>
  );
}
