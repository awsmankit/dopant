import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { series, ui } from '../kit/theme.js';
import { MODELS, diesPerWafer, goodDiesPerWafer, poisson, relativeCost } from './yieldModel.js';

// Die yield against area for the chapter's four models at D0 = 0.1 per cm², and below it the cost of a
// good die relative to a 100 mm² die. The learner drags the area line across both panels.
const D0 = 0.1;
const W = 600;
const H = 540;
const M = { l: 54, r: 18 };
const TOP = { t: 18, b: 232 };
const BOT = { t: 296, b: 490 };
const A_MAX = 860;
const MARKS = [100, 200, 400, 814];
const COLORS = [series[0], series[1], series[2], series[3]];
const COST_MAX = 28;

export default function YieldVsAreaPlot() {
  const [area, setArea] = useState(814);
  const svgRef = useRef(null);
  const x = linear([0, A_MAX], [M.l, W - M.r]);
  const yY = linear([0, 1], [TOP.b, TOP.t]);
  const yC = linear([0, COST_MAX], [BOT.b, BOT.t]);
  const clampA = (a) => Math.min(A_MAX, Math.max(20, a));

  const paths = useMemo(() => {
    const yieldPaths = MODELS.map((m) => {
      const pts = [];
      for (let a = 0; a <= A_MAX; a += 5) pts.push(`${pts.length ? 'L' : 'M'}${x(a).toFixed(1)},${yY(a === 0 ? 1 : m.fn(a, D0)).toFixed(1)}`);
      return pts.join('');
    });
    const cost = [];
    const prop = [];
    for (let a = 20; a <= A_MAX; a += 5) {
      cost.push(`${cost.length ? 'L' : 'M'}${x(a).toFixed(1)},${yC(Math.min(COST_MAX, relativeCost(a, D0))).toFixed(1)}`);
      prop.push(`${prop.length ? 'L' : 'M'}${x(a).toFixed(1)},${yC(a / 100).toFixed(1)}`);
    }
    return { yieldPaths, cost: cost.join(''), prop: prop.join('') };
  }, [x, yY, yC]);

  const yields = MODELS.map((m) => m.fn(area, D0));
  const cost = relativeCost(area, D0);
  const areaRatio = area / 100;
  const spread = Math.max(...yields) - Math.min(...yields);
  const dpw = diesPerWafer(area);
  const good = goodDiesPerWafer(area, D0);

  return (
    <FigureFrame
      title="Yield falls with area, and cost per good die rises much faster"
      kind="interactive"
      hint="Drag the orange line left and right. Compare how much bigger the die gets with how much more each good die costs."
      caption="Defect density 0.1 per cm², 300 mm wafers. A die 8.1 times the area of a 100 mm² die costs 20.6 times as much per good die: fewer dies fit on the wafer, and fewer of them work. The four yield models agree for small dies and spread apart for large ones."
      description={`Top: die yield against die area from 0 to 860 mm² for four models at D0 = 0.1 per cm². At 100 mm² all give about 0.91; at 814 mm² Poisson gives 0.443, Murphy 0.468, negative binomial (α = 5) 0.470 and Seeds 0.551. Bottom: cost per good die relative to a 100 mm² die (Poisson, 300 mm wafer, edge-loss approximation): 2.3 at 200 mm², 6.0 at 400 mm² and 20.6 at 814 mm², against a dashed line for cost growing only in proportion to area. Selected area ${Math.round(area)} mm²: Poisson yield ${yields[0].toFixed(3)}, Murphy ${yields[1].toFixed(3)}, negative binomial ${yields[2].toFixed(3)}, Seeds ${yields[3].toFixed(3)}; ${dpw.toFixed(0)} dies per wafer, ${good.toFixed(0)} good; relative cost ${cost.toFixed(1)} times for ${areaRatio.toFixed(2)} times the area.`}
      controls={
        <>
          <Readout label="Die area" value={`${Math.round(area)} mm²`} />
          <Readout label="Poisson yield" value={yields[0].toFixed(3)} />
          <Readout label="Models spread" value={`${(spread * 100).toFixed(1)} points`} />
          <Readout label="Dies / good dies per wafer" value={`${dpw.toFixed(0)} / ${good.toFixed(0)}`} />
          <Readout label="Area vs 100 mm²" value={`× ${areaRatio.toFixed(2)}`} />
          <Readout label="Cost per good die" value={`× ${cost.toFixed(1)}`} tone={cost > 2 * areaRatio ? 'bad' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Die yield and relative cost against die area" style={{ maxWidth: 820, margin: '0 auto', padding: '6px 4px' }}>
        {/* ---- top panel: yield ---- */}
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={yY(v)} y2={yY(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={yY(v) + 4} textAnchor="end" fontSize="13" fill={ui.ink2}>{v}</text>
          </g>
        ))}
        <text x={14} y={(TOP.t + TOP.b) / 2} fontSize="13" fill={ui.ink2} textAnchor="middle" transform={`rotate(-90 14 ${(TOP.t + TOP.b) / 2})`}>die yield</text>
        {paths.yieldPaths.map((d, i) => (
          <path key={MODELS[i].id} d={d} fill="none" stroke={COLORS[i]} strokeWidth={i === 0 ? 3 : 2} strokeDasharray={i === 0 ? undefined : ['', '7 4', '2 3', '10 3 2 3'][i]} />
        ))}
        {MARKS.map((a) =>
          MODELS.map((m, i) => <circle key={`${a}-${m.id}`} cx={x(a)} cy={yY(m.fn(a, D0))} r={3.2} fill={COLORS[i]} stroke="#fff" strokeWidth="1" />),
        )}
        {MARKS.map((a) => (
          <text key={a} x={x(a)} y={yY(poisson(a, D0)) + 18} fontSize="12" textAnchor="middle" fill={ui.ink} fontWeight="700">{poisson(a, D0).toFixed(3)}</text>
        ))}
        {/* legend */}
        <g transform={`translate(${M.l + 10} ${TOP.b - 94})`}>
          <rect width={190} height={84} rx={6} fill={ui.paper} stroke={ui.grid} />
          {MODELS.map((m, i) => (
            <g key={m.id} transform={`translate(10 ${17 + i * 18})`}>
              <line x1={0} x2={26} y1={-4} y2={-4} stroke={COLORS[i]} strokeWidth={i === 0 ? 3 : 2} strokeDasharray={i === 0 ? undefined : ['', '7 4', '2 3', '10 3 2 3'][i]} />
              <text x={34} y={0} fontSize="12.5" fill={ui.ink}>{m.name}</text>
            </g>
          ))}
        </g>

        {/* ---- bottom panel: relative cost ---- */}
        {[0, 5, 10, 15, 20, 25].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={yC(v)} y2={yC(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={yC(v) + 4} textAnchor="end" fontSize="13" fill={ui.ink2}>{v}</text>
          </g>
        ))}
        <text x={14} y={(BOT.t + BOT.b) / 2} fontSize="13" fill={ui.ink2} textAnchor="middle" transform={`rotate(-90 14 ${(BOT.t + BOT.b) / 2})`}>cost per good die</text>
        <text x={M.l + 6} y={BOT.t - 8} fontSize="13" fontWeight="700" fill={ui.ink}>Cost of a good die, relative to a 100 mm² die (Poisson)</text>
        <path d={paths.prop} fill="none" stroke={ui.ink2} strokeWidth="1.8" strokeDasharray="5 4" />
        <text x={x(855)} y={yC(7) + 22} fontSize="12" textAnchor="end" fill={ui.ink2}>dashed: if cost grew only with area</text>
        <path d={paths.cost} fill="none" stroke={series[0]} strokeWidth="3" />
        {MARKS.slice(1).map((a) => (
          <g key={a}>
            <circle cx={x(a)} cy={yC(relativeCost(a, D0))} r={3.5} fill={series[0]} stroke="#fff" />
            <text x={x(a) - 6} y={yC(relativeCost(a, D0)) - 8} fontSize="12" fontWeight="700" textAnchor="end" fill={ui.ink}>{relativeCost(a, D0).toFixed(1)}</text>
          </g>
        ))}
        {[0, 100, 200, 300, 400, 500, 600, 700, 800].map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={BOT.b} y2={BOT.b + 5} stroke={ui.ink2} />
            <text x={x(t)} y={BOT.b + 20} textAnchor="middle" fontSize="13" fill={ui.ink2}>{t}</text>
            <line x1={x(t)} x2={x(t)} y1={TOP.b} y2={TOP.b + 5} stroke={ui.ink2} />
            <text x={x(t)} y={TOP.b + 20} textAnchor="middle" fontSize="13" fill={ui.ink2}>{t}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="13" fill={ui.ink2}>die area (mm²)</text>
        <line x1={M.l} x2={W - M.r} y1={TOP.b} y2={TOP.b} stroke={ui.ink2} />
        <line x1={M.l} x2={W - M.r} y1={BOT.b} y2={BOT.b} stroke={ui.ink2} />

        {/* ---- the draggable area line ---- */}
        <line x1={x(area)} x2={x(area)} y1={TOP.t} y2={BOT.b} stroke={ui.accent} strokeWidth="2" />
        <circle cx={x(area)} cy={yC(Math.min(COST_MAX, cost))} r={6} fill={ui.accent} stroke="#fff" strokeWidth="2" />
        <g transform={`translate(${x(area) + (area > 500 ? -10 : 10)} ${BOT.t + 4})`}>
          <rect x={area > 500 ? -196 : 0} y={0} width={196} height={24} rx={12} fill={ui.paper} stroke={ui.accent} />
          <text x={area > 500 ? -98 : 98} y={17} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.accent}>
            area × {areaRatio.toFixed(2)}, cost × {cost.toFixed(1)}
          </text>
        </g>
        <DragHandle
          svgRef={svgRef}
          x={x(area)}
          y={yY(yields[0])}
          axis="x"
          label="Die area"
          valueText={`${Math.round(area)} square millimetres, Poisson yield ${yields[0].toFixed(2)}, cost ${cost.toFixed(1)} times`}
          onDrag={(p) => setArea(clampA(x.invert(p.x)))}
          onStep={(dir, big) => setArea(clampA(Math.round(area + dir * (big ? 100 : 10))))}
        />
      </svg>
    </FigureFrame>
  );
}
