import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { STAGES, OVERVIEW, stageCells, stageWires } from './pdModel.js';
import { useWidth } from './useWidth.js';

// One small die, built up stage by stage: click a stage tab to see what that stage adds.

const SITE = 9;
const ROW = 22;
const DIE_M = 28;
const DX = 20; // die left
const DY = 10; // die top
const CX = DX + DIE_M; // core left
const CY = DY + DIE_M; // core top
const CW = OVERVIEW.sites * SITE;
const CH = OVERVIEW.rows * ROW;
const W = CW + 2 * DIE_M + 2 * DX;
const H = DY + CH + 2 * DIE_M + 8;

const sx = (site) => CX + site * SITE;
const ry = (row) => CY + row * ROW;

// H-tree: a large H centred on the core, then a small H at each of its four tips (16 leaves).
function hTree() {
  const segs = [];
  const leaves = [];
  const h = (x, y, dx, dy, level) => {
    segs.push({ x1: x - dx, y1: y, x2: x + dx, y2: y, level });
    for (const sxn of [-1, 1]) segs.push({ x1: x + sxn * dx, y1: y - dy, x2: x + sxn * dx, y2: y + dy, level });
    const tips = [];
    for (const sxn of [-1, 1]) for (const syn of [-1, 1]) tips.push([x + sxn * dx, y + syn * dy]);
    return tips;
  };
  const cx = CX + CW / 2;
  const cy = CY + CH / 2;
  for (const [x, y] of h(cx, cy, CW / 4, CH / 4, 0)) for (const t of h(x, y, CW / 8, CH / 8, 1)) leaves.push(t);
  return { segs, leaves, root: [cx, cy] };
}

export default function PdStages() {
  const [stage, setStage] = useState(0);
  const [boxRef, width] = useWidth();
  const k = Math.min(2, Math.max(1, 560 / width)); // larger labels on phones
  const { cells, fillers } = useMemo(() => stageCells(), []);
  const wires = useMemo(() => stageWires(cells), [cells]);
  const tree = useMemo(() => hTree(), []);
  const s = STAGES[stage];

  const stripes = [];
  for (let site = 6; site < OVERVIEW.sites; site += 12) stripes.push(site);

  return (
    <FigureFrame
      title="Five stages turn a netlist into shapes"
      kind="interactive"
      hint="Click the stages in order, 1 to 5, and watch each one add its layer to the die."
      caption="The flow builds the layout in a fixed order: the floorplan sets the box, placement fills the rows with cells, the clock tree reaches every flip-flop, routing draws the wires, and the last stage fills the gaps and checks everything before the file goes to the factory."
      illustrative="a toy die of 12 rows and 60 sites; a real block has thousands of rows. Cell widths, wires and the clock tree are generated for the drawing, not taken from a real design."
      description={`Stage ${stage + 1} of 5, ${s.name}. Decides: ${s.decides}. Needs: ${s.needs}. In the drawing: ${s.key}`}
      controls={
        <>
          <Button onClick={() => setStage((v) => Math.max(0, v - 1))} disabled={stage === 0}>
            Previous stage
          </Button>
          <Button primary onClick={() => setStage((v) => Math.min(STAGES.length - 1, v + 1))} disabled={stage === STAGES.length - 1}>
            Next stage
          </Button>
        </>
      }
    >
      <div role="group" aria-label="Stages" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '10px 12px 4px' }}>
        {STAGES.map((t, i) => (
          <button
            key={t.id}
            type="button"
            className={`fk-btn${i === stage ? ' fk-btn--primary' : ''}`}
            aria-pressed={i === stage}
            onClick={() => setStage(i)}
            style={i < stage ? { background: '#f3cfa6' } : undefined}
          >
            {i + 1}. {t.id === 'finish' ? 'Finish' : t.name}
          </button>
        ))}
      </div>
      <div ref={boxRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`A small die after the ${s.name} stage`}>
          {/* die and core */}
          <rect x={DX} y={DY} width={CW + 2 * DIE_M} height={CH + 2 * DIE_M} fill="#d9dde3" stroke={ui.ink} strokeWidth="2" />
          <rect x={CX} y={CY} width={CW} height={CH} fill="#f4f0e6" />
          {/* rows, alternately shaded */}
          {Array.from({ length: OVERVIEW.rows }, (_, r) => (
            <rect key={r} x={CX} y={ry(r)} width={CW} height={ROW} fill={r % 2 ? '#ebe4d4' : '#f4f0e6'} />
          ))}
          {/* I/O pins on the die edge */}
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i}>
              <rect x={DX} y={CY + 18 + i * 32} width="10" height="12" fill={ui.accent} />
              <rect x={DX + CW + 2 * DIE_M - 10} y={CY + 18 + i * 32} width="10" height="12" fill={ui.accent} />
            </g>
          ))}

          {/* placement: standard cells in rows */}
          {stage >= 1 &&
            cells.map((c, i) => <rect key={i} x={sx(c.x) + 0.6} y={ry(c.row) + 3} width={c.w * SITE - 1.2} height={ROW - 6} fill="#6d86ad" />)}
          {/* finishing: filler cells close every gap */}
          {stage >= 4 &&
            fillers.map((c, i) => <rect key={`f${i}`} x={sx(c.x) + 0.6} y={ry(c.row) + 3} width={c.w * SITE - 1.2} height={ROW - 6} fill="#c9bda4" />)}

          {/* power: met1 rails on every row boundary, a ring round the core, vertical straps */}
          {Array.from({ length: OVERVIEW.rows + 1 }, (_, r) => (
            <line key={r} x1={CX} x2={CX + CW} y1={ry(r)} y2={ry(r)} stroke="#2457b5" strokeWidth="2" opacity="0.7" />
          ))}
          {stripes.map((site) => (
            <rect key={site} x={sx(site) - 3} y={CY - 14} width="6" height={CH + 28} fill="#8e1f6b" opacity="0.45" />
          ))}
          <rect x={CX - 14} y={CY - 14} width={CW + 28} height={CH + 28} fill="none" stroke="#8e1f6b" strokeWidth="5" opacity="0.75" />

          {/* routing: horizontal met1, vertical met2, vias at the bends */}
          {stage >= 3 &&
            wires.map((w, i) => (
              <g key={i}>
                <line x1={sx(w.h.x0)} x2={sx(w.h.x1)} y1={ry(w.h.row + 0.5)} y2={ry(w.h.row + 0.5)} stroke="#1d4fa8" strokeWidth="2.2" />
                {w.v && <line x1={sx(w.v.x)} x2={sx(w.v.x)} y1={ry(w.v.row0 + 0.5)} y2={ry(w.v.row1 + 0.5)} stroke="#c0398f" strokeWidth="2.2" />}
                {w.via && <rect x={sx(w.via.x) - 2.5} y={ry(w.via.row + 0.5) - 2.5} width="5" height="5" fill={ui.ink} />}
              </g>
            ))}

          {/* clock tree */}
          {stage >= 2 && (
            <g>
              {tree.segs.map((g, i) => (
                <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="#b38600" strokeWidth={g.level ? 2.5 : 4} strokeLinecap="round" />
              ))}
              {tree.leaves.filter(([x, y]) => !OVERVIEW.macros.some((m) => x > sx(m.x) && x < sx(m.x + m.w) && y > ry(m.y) && y < ry(m.y + m.h))).map(([x, y], i) => (
                <polygon key={i} points={`${x - 6},${y - 7} ${x - 6},${y + 7} ${x + 7},${y}`} fill="#f0b323" stroke={ui.ink} strokeWidth="1" />
              ))}
              <polygon points={`${tree.root[0] - 10},${tree.root[1] - 11} ${tree.root[0] - 10},${tree.root[1] + 11} ${tree.root[0] + 11},${tree.root[1]}`} fill="#f0b323" stroke={ui.ink} strokeWidth="1.5" />
            </g>
          )}

          {/* macros sit on top of the rows they cut (the clock reaches their own clock pins underneath) */}
          {OVERVIEW.macros.map((m) => (
            <g key={m.id}>
              <rect x={sx(m.x)} y={ry(m.y)} width={m.w * SITE} height={m.h * ROW} fill="#6f7684" stroke={ui.ink} strokeWidth="1.5" />
              <text x={sx(m.x) + (m.w * SITE) / 2} y={ry(m.y) + (m.h * ROW) / 2 + 6 * k} textAnchor="middle" fontSize={17 * k} fontWeight="800" fill="#fff">
                {k > 1.3 ? 'SRAM' : 'SRAM macro'}
              </text>
            </g>
          ))}

          {/* labels for the first stage */}
          {stage === 0 && (
            <g fontSize={15 * k} fontWeight="800" fill={ui.ink} paintOrder="stroke" stroke="#f4f0e6" strokeWidth={4 * k}>
              <text x={sx(18)} y={ry(2) + 15}>{k > 1.3 ? 'cell rows' : 'rows: where cells will go'}</text>
              <text x={sx(18)} y={ry(5.2) + 15} fill="#8e1f6b">{k > 1.3 ? 'power straps' : 'power ring and straps'}</text>
              <text x={sx(18)} y={ry(8.4) + 15} fill="#2457b5">{k > 1.3 ? 'power rails' : 'power rails between rows'}</text>
            </g>
          )}
          {stage === 4 && (
            <g>
              <rect x={sx(30 - 12 * Math.min(k, 1.6))} y={ry(6 - 1.4 * k)} width={24 * SITE * Math.min(k, 1.6)} height={ROW * 2.8 * k} rx="8" fill="#fffaf0" stroke={ui.ok} strokeWidth="2.5" />
              <text x={sx(30)} y={ry(6) - 4 * k} textAnchor="middle" fontSize={16 * k} fontWeight="800" fill={ui.ok}>{k > 1.3 ? 'DRC · LVS clean' : 'DRC clean · LVS match'}</text>
              <text x={sx(30)} y={ry(6) + 20 * k} textAnchor="middle" fontSize={16 * k} fontWeight="700" fill={ui.ink}>write the GDSII file</text>
            </g>
          )}
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          {stage + 1}. {s.name}
        </p>
        <p>
          <b>Decides:</b> {s.decides}.
        </p>
        <p>
          <b>Needs:</b> {s.needs}.
        </p>
        <p style={{ color: ui.ink2 }}>{s.key}</p>
      </div>
    </FigureFrame>
  );
}
