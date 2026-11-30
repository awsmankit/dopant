import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import ValueTrack from './ValueTrack.jsx';
import { BINS, CLUSTER, RIM_MM, UNIT_FRACTION, UNIT_GRID, WAFER_R, binMap } from './waferMapModel.js';

// A simulated 300 mm wafer. The learner drags the corner of the centre die to change the die size, and
// the defect-density knob; the bins, counts and yield are recomputed from the model while dragging.
const S = 440; // wafer svg size
const C = S / 2;
const R = 200; // wafer radius in px
const K = R / WAFER_R; // px per mm
const A_MIN = 25;
const A_MAX = 858;
const BIN = Object.fromEntries(BINS.map((b) => [b.id, b]));
const pct = (v) => `${Math.round(v * 100)} %`;

const px = (xMm) => C + xMm * K;
const py = (yMm) => C - yMm * K; // model y points up

function pickDefault(map) {
  return map.dies.find((d) => d.inCluster) ?? map.dies.find((d) => d.bin === 'bin2') ?? map.dies[0];
}

export default function WaferBinMap() {
  const [areaMm2, setArea] = useState(814);
  const [d0, setD0] = useState(0.1);
  const [marks, setMarks] = useState(true);
  const [sel, setSel] = useState(null); // {i, j}
  const svgRef = useRef(null);
  const map = useMemo(() => binMap(areaMm2, d0), [areaMm2, d0]);
  const selected = (sel && map.dies.find((d) => d.i === sel.i && d.j === sel.j)) || pickDefault(map);
  const centre = map.dies.find((d) => d.i === 0 && d.j === 0);
  const s = Math.sqrt(areaMm2);
  const clampA = (a) => Math.min(A_MAX, Math.max(A_MIN, a));

  const step = (dir) => {
    const idx = map.dies.indexOf(selected);
    const next = map.dies[(idx + dir + map.dies.length) % map.dies.length];
    setSel({ i: next.i, j: next.j });
  };

  const handleX = px(s / 2);
  const handleY = py(s / 2);

  return (
    <FigureFrame
      title="Reading a wafer bin map"
      kind="interactive"
      hint="Drag the orange corner to make the dies bigger or smaller, and drag the defect-density knob. Click any die to inspect it."
      caption="The same sprinkle of defects kills a much larger share of big dies, which is why yield falls so fast with area. Read the legend first, then look for patterns: the slow ring at the rim and the small cluster have different causes from the random defects."
      illustrative="a simulated wafer. Defects are placed at random at the chosen density (the chapter's Poisson picture), plus one particle cluster and a slower rim ring added to show those patterns. Each die uses the chapter's invented split: 144 units that can be switched off, and shared logic that must be perfect. Square dies, no scribe lanes. The map counts every whole square that fits, so it shows a few more dies than the chapter's dies-per-wafer formula, which subtracts an average edge loss."
      description={`A 300 mm wafer with a notch at the bottom, divided into ${map.total} square dies of ${Math.round(areaMm2)} mm². Defect density ${d0.toFixed(2)} per cm² (${map.defects.length} defects shown as dots). Bin 1 (full speed, all 144 units): ${map.counts.bin1}. Bin 2 (132 units enabled): ${map.counts.bin2}. Bin 3 (lower frequency, at the rim): ${map.counts.bin3}. Fail: ${map.counts.fail}. Passing dies ${pct(map.yield)}. On this wafer ${pct(map.randomFreeFraction)} of dies escaped all random defects, against ${pct(map.poissonYield)} predicted by the Poisson model e^(−A·D0). A cluster of defects sits at the lower left, and a ring of slower dies runs around the rim. Selected die: ${BIN[selected.bin].name}, ${selected.reason}.`}
      controls={
        <>
          <Readout label="Die size" value={`${Math.round(areaMm2)} mm²`} />
          <Readout label="Dies on wafer" value={map.total} />
          <Readout label="Passing (bins 1 to 3)" value={pct(map.yield)} tone={map.yield < 0.5 ? 'bad' : map.yield > 0.85 ? 'good' : undefined} />
          <Readout label="Free of random defects" value={`${pct(map.randomFreeFraction)} (model ${pct(map.poissonYield)})`} />
          <Toggle label="Mark the patterns" checked={marks} onChange={setMarks} />
          <Button onClick={() => { setArea(814); setD0(0.1); }}>Reset to 814 mm²</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', padding: '10px 12px', alignItems: 'flex-start' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${S} ${S}`} style={{ flex: '1 1 320px', maxWidth: 560 }} role="group" aria-label="Wafer map">
          <defs>
            <clipPath id="wbm-wafer">
              <circle cx={C} cy={C} r={R} />
            </clipPath>
          </defs>
          <circle cx={C} cy={C} r={R} fill="#c9d0db" stroke={ui.ink} strokeWidth="1.5" />
          <g clipPath="url(#wbm-wafer)">
            {map.dies.map((d) => (
              <rect
                key={`${d.i},${d.j}`}
                x={px(d.x0)}
                y={py(d.y0 + d.s)}
                width={d.s * K}
                height={d.s * K}
                fill={BIN[d.bin].color}
                fillOpacity={0.88}
                stroke="#fbeed6"
                strokeWidth={d.s * K > 6 ? 1 : 0.4}
                style={{ cursor: 'pointer' }}
                onClick={() => setSel({ i: d.i, j: d.j })}
              />
            ))}
          </g>
          {map.defects.map((p, n) => (
            <circle key={n} cx={px(p.x)} cy={py(p.y)} r={1.7} fill="#1a120c" opacity="0.85" pointerEvents="none" />
          ))}
          {/* notch */}
          <circle cx={C} cy={C + R} r={6} fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
          <rect x={C - 8} y={C + R + 1.5} width={16} height={8} fill={ui.paper} />
          {marks && (
            <g pointerEvents="none">
              <circle cx={C} cy={C} r={RIM_MM * K} fill="none" stroke={ui.ink} strokeWidth="1.5" strokeDasharray="6 5" />
              <rect x={C - 118} y={C - RIM_MM * K - 12} width={236} height={22} rx={11} fill={ui.paper} stroke={ui.ink} />
              <text x={C} y={C - RIM_MM * K + 4} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>dies crossing this line run slower</text>
              <circle cx={px(CLUSTER.x)} cy={py(CLUSTER.y)} r={CLUSTER.sigma * K * 2.3} fill="none" stroke={ui.ink} strokeWidth="2" strokeDasharray="3 3" />
              <rect x={px(CLUSTER.x) - 34} y={py(CLUSTER.y) + CLUSTER.sigma * K * 2.3 + 2} width={68} height={22} rx={11} fill={ui.paper} stroke={ui.ink} />
              <text x={px(CLUSTER.x)} y={py(CLUSTER.y) + CLUSTER.sigma * K * 2.3 + 18} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>cluster</text>
            </g>
          )}
          {selected && (
            <rect x={px(selected.x0) - 1.5} y={py(selected.y0 + selected.s) - 1.5} width={selected.s * K + 3} height={selected.s * K + 3} fill="none" stroke={ui.blue} strokeWidth="3" pointerEvents="none" />
          )}
          {centre && (
            <rect x={px(centre.x0)} y={py(centre.y0 + centre.s)} width={centre.s * K} height={centre.s * K} fill="none" stroke={ui.accent} strokeWidth="2.5" pointerEvents="none" />
          )}
          <DragHandle
            svgRef={svgRef}
            x={handleX}
            y={handleY}
            axis="xy"
            label="Die size"
            valueText={`${Math.round(areaMm2)} square millimetres, ${map.total} dies on the wafer`}
            onDrag={(p) => {
              const half = Math.max(Math.abs(p.x - C), Math.abs(C - p.y)) / K;
              setArea(clampA((2 * half) ** 2));
            }}
            onStep={(dir, big) => setArea(clampA(areaMm2 + dir * (big ? 100 : 10)))}
          />
          <text x={S - 6} y={S - 8} textAnchor="end" fontSize="12" fill={ui.ink2}>300 mm wafer, notch at the bottom</text>
        </svg>

        <div style={{ flex: '1 1 240px', display: 'grid', gap: 10, minWidth: 0 }}>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, marginBottom: 4 }}>1. Legend first</div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 3 }}>
              {BINS.map((b) => (
                <li key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                  <span style={{ width: 14, height: 14, flex: 'none', borderRadius: 3, background: b.color }} />
                  <span style={{ flex: 1 }}>{b.name}</span>
                  <span className="fk-num" style={{ fontWeight: 700 }}>{map.counts[b.id]}</span>
                </li>
              ))}
            </ul>
          </div>
          <ValueTrack
            label="Defect density"
            value={d0}
            min={0.05}
            max={0.3}
            step={0.01}
            bigStep={0.05}
            onChange={setD0}
            format={(v) => `${v.toFixed(2)} per cm²`}
            tickFormat={(v) => v.toFixed(2)}
            ticks={[0.05, 0.1, 0.15, 0.2, 0.25, 0.3]}
          />
          <DieInset die={selected} onPrev={() => step(-1)} onNext={() => step(1)} />
        </div>
      </div>
    </FigureFrame>
  );
}

// A close-up of one die: the 12 x 12 unit array on the left, shared logic on the right, defects marked.
function DieInset({ die, onPrev, onNext }) {
  const W = 260;
  const box = 150;
  const x0 = 10;
  const y0 = 34;
  const unitW = box * UNIT_FRACTION;
  const cell = unitW / UNIT_GRID;
  const cellH = box / UNIT_GRID;
  const bad = new Set(die.badUnits);
  const bin = BIN[die.bin];
  return (
    <div>
      <div style={{ fontSize: '0.85rem', fontWeight: 800, marginBottom: 2 }}>Close-up of the blue die</div>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${box + 44}`} style={{ maxWidth: 340 }} role="img" aria-label={`Selected die: ${bin.name}, ${die.reason}`}>
        <rect x={x0} y={4} width={14} height={14} rx={3} fill={bin.color} />
        <text x={x0 + 20} y={16} fontSize="13" fontWeight="700" fill={ui.ink}>{bin.short}: {die.reason}</text>
        <rect x={x0} y={y0} width={box} height={box} fill="#e9edf2" stroke={ui.ink} />
        {Array.from({ length: UNIT_GRID * UNIT_GRID }, (_, n) => {
          const r = Math.floor(n / UNIT_GRID);
          const c = n % UNIT_GRID;
          return <rect key={n} x={x0 + c * cell + 0.5} y={y0 + r * cellH + 0.5} width={cell - 1} height={cellH - 1} fill={bad.has(n) ? '#b50f27' : '#9fb3c8'} />;
        })}
        <rect x={x0 + unitW} y={y0} width={box - unitW} height={box} fill={die.uncore ? '#f0c5c5' : '#d8cbb3'} stroke={ui.ink} />
        <text x={x0 + unitW + (box - unitW) / 2} y={y0 + 16} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink}>shared</text>
        <text x={x0 + unitW + (box - unitW) / 2} y={y0 + 30} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink}>logic</text>
        {die.hits.map((p, n) => {
          const cx = x0 + ((p.x - die.x0) / die.s) * box;
          const cy = y0 + (1 - (p.y - die.y0) / die.s) * box;
          return (
            <g key={n} stroke="#1a120c" strokeWidth="2.2">
              <line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} />
              <line x1={cx - 4} y1={cy + 4} x2={cx + 4} y2={cy - 4} />
            </g>
          );
        })}
        <text x={x0 + box + 10} y={y0 + 12} fontSize="11" fill={ui.ink2}>
          <tspan x={x0 + box + 10}>left: 144 units,</tspan>
          <tspan x={x0 + box + 10} dy="14">any 12 can be</tspan>
          <tspan x={x0 + box + 10} dy="14">switched off</tspan>
          <tspan x={x0 + box + 10} dy="24">right: logic that</tspan>
          <tspan x={x0 + box + 10} dy="14">must be perfect</tspan>
          <tspan x={x0 + box + 10} dy="24">× = defect</tspan>
        </text>
      </svg>
      <div style={{ display: 'flex', gap: 6 }}>
        <Button onClick={onPrev} aria-label="Inspect the previous die">Previous die</Button>
        <Button onClick={onNext} aria-label="Inspect the next die">Next die</Button>
      </div>
    </div>
  );
}
