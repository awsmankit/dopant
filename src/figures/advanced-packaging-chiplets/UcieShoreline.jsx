import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { UCIE, RATES, link, unitsFor, shorelineBothWays, NEED_EACH_WAY } from './packagingModel.js';
import { useNarrow } from './useNarrow.js';

// Desktop and phone geometry: the phone version is narrower so its text renders larger.
function geometry(narrow) {
  const W = narrow ? 300 : 460;
  const X0 = narrow ? 10 : 20;
  const X1 = W - X0;
  const top = narrow ? 56 : 40;
  const DIE_A = { y: top, h: 70 };
  const DIE_B = { y: top + 92, h: 70 };
  return { W, H: top + 210, X0, X1, PX: (X1 - X0) / EDGE_MM, DIE_A, DIE_B, EDGE_Y: DIE_A.y + DIE_A.h };
}

// Two chiplets seen from above, facing each other across their shared edge. UCIe link modules line the
// edge; the learner drags the end of the row to add modules and sees bandwidth, power and edge used.

const EDGE_MM = 26; // the short side of the 26 mm x 33 mm reticle field
const gb = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} TB/s` : `${Math.round(v)} GB/s`);

export default function UcieShoreline() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const { W, H, X0, X1, PX, DIE_A, DIE_B, EDGE_Y } = geometry(narrow);
  const [cls, setCls] = useState('advanced');
  const [rate, setRate] = useState(32);
  const [units, setUnits] = useState(4);
  const c = UCIE[cls];
  const unitPx = (c.unitUm / 1000) * PX;
  const maxUnits = Math.floor(EDGE_MM / (c.unitUm / 1000));
  const n = Math.min(units, maxUnits);
  const L = link(cls, rate, n);
  const need = unitsFor(cls, rate, NEED_EACH_WAY);
  const needMm = (need * c.unitUm) / 1000;
  const met = L.eachWay >= NEED_EACH_WAY;
  const endX = X0 + n * unitPx;
  const unitName = cls === 'advanced' ? 'module' : 'stacked pair';
  const density = shorelineBothWays(cls, rate);

  const changeCls = (k) => {
    // keep roughly the same edge length when switching package class
    const mm = (n * UCIE[cls].unitUm) / 1000;
    setUnits(Math.max(1, Math.round(mm / (UCIE[k].unitUm / 1000))));
    setCls(k);
  };

  return (
    <FigureFrame
      title="Bandwidth is bought by the millimetre of edge"
      kind="interactive"
      hint="Drag the orange handle along the die edge to add link modules until the dies can swap 2 TB/s each way. Then switch to a standard package."
      caption={`Die-to-die links sit along the edges the two dies share, so edge length is the budget. A fine-pitch advanced package carries about six times the bandwidth per millimetre of a standard one: 2 TB/s each way takes ${((unitsFor('advanced', 32, NEED_EACH_WAY) * UCIE.advanced.unitUm) / 1000).toFixed(1)} mm of edge at 32 GT/s on an advanced package and ${((unitsFor('standard', 32, NEED_EACH_WAY) * UCIE.standard.unitUm) / 1000).toFixed(1)} mm on a standard one.`}
      illustrative="UCIe 1.0 module sizes and energy targets, not measurements of a product. Edge used counts data modules only (no extra lanes, sideband margin or keep-out). The standard-package modules are stacked two deep, which is how the spec's 224 GB/s/mm is reached."
      description={`Two dies face each other along a ${EDGE_MM} mm edge. ${c.name} (${c.where}, bumps ${c.pitch} apart) at ${rate} GT/s: ${n} ${unitName}${n === 1 ? '' : 's'} of ${c.lanesEachWay} data lanes each way use ${L.edgeMm.toFixed(2)} mm of edge and carry ${gb(L.eachWay)} in each direction, ${gb(L.bothWays)} both ways, using about ${L.powerW.toFixed(1)} W at ${c.pJ} pJ/bit with both directions busy. The spec's density at this rate is ${Math.round(density)} GB/s per mm counting both directions. Carrying 2 TB/s each way needs ${need} ${unitName}s, ${needMm.toFixed(1)} mm of edge.`}
      controls={
        <>
          <Segmented label="Package" value={cls} options={[{ value: 'advanced', label: 'Advanced (interposer, bridge)' }, { value: 'standard', label: 'Standard (organic)' }]} onChange={changeCls} />
          <Segmented label="Data rate, GT/s" value={rate} options={RATES.map((r) => ({ value: r, label: String(r) }))} onChange={setRate} />
          <Readout label="Edge used" value={`${L.edgeMm.toFixed(2)} mm`} />
          <Readout label="Each direction" value={gb(L.eachWay)} tone={met ? 'good' : undefined} />
          <Readout label="Both directions" value={gb(L.bothWays)} />
          <Readout label={`Power at ${c.pJ} pJ/bit`} value={`${L.powerW.toFixed(1)} W`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 640, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two dies facing each other with link modules along the shared edge">
        <rect x={X0} y={DIE_A.y} width={X1 - X0} height={DIE_A.h} rx="3" fill="#6c7b92" />
        <rect x={X0} y={DIE_B.y} width={X1 - X0} height={DIE_B.h} rx="3" fill="#7f8ea6" />
        <text x={X1 - 8} y={DIE_A.y + 20} textAnchor="end" fontSize="13" fontWeight="700" fill="#fff">chiplet A</text>
        <text x={X1 - 8} y={DIE_B.y + DIE_B.h - 10} textAnchor="end" fontSize="13" fontWeight="700" fill="#fff">chiplet B</text>
        <text x={X0} y={DIE_A.y - 10} fontSize="12" fill={ui.ink2}>shared edge: {EDGE_MM} mm</text>

        {/* "need" bracket for 2 TB/s each way */}
        {needMm <= EDGE_MM && (
          <g>
            <line x1={X0} x2={X0 + needMm * PX} y1={H - 22} y2={H - 22} stroke={ui.ok} strokeWidth="2" />
            <line x1={X0 + needMm * PX} x2={X0 + needMm * PX} y1={H - 28} y2={H - 16} stroke={ui.ok} strokeWidth="2" />
            <text x={X1} y={H - 6} textAnchor="end" fontSize="12" fontWeight="700" fill={ui.ok}>
              2 TB/s each way needs {needMm.toFixed(1)} mm
            </text>
          </g>
        )}

        {/* the modules: TX half (orange) at the edge of A, RX half (blue) behind it, mirrored on B */}
        {Array.from({ length: n }, (_, i) => {
          const x = X0 + i * unitPx;
          return (
            <g key={i}>
              <rect x={x + 0.4} y={EDGE_Y - 22} width={unitPx - 0.8} height={10} fill={ui.blue} />
              <rect x={x + 0.4} y={EDGE_Y - 11} width={unitPx - 0.8} height={10} fill={ui.accent} />
              <rect x={x + 0.4} y={DIE_B.y + 1} width={unitPx - 0.8} height={10} fill={ui.blue} />
              <rect x={x + 0.4} y={DIE_B.y + 12} width={unitPx - 0.8} height={10} fill={ui.accent} />
            </g>
          );
        })}
        {/* wires across the gap */}
        {n > 0 && <rect x={X0} y={EDGE_Y} width={endX - X0} height={DIE_B.y - EDGE_Y} fill={ui.accent} opacity="0.18" />}
        <text x={narrow ? X0 : X1} y={narrow ? DIE_A.y - 28 : DIE_A.y - 10} textAnchor={narrow ? 'start' : 'end'} fontSize="12" fill={ui.ink}>
          {n} {unitName}{n === 1 ? '' : 's'} · {Math.round(density)} GB/s per mm (both ways)
        </text>
        <g fontSize="11" fill={ui.ink2}>
          <rect x={X0} y={DIE_A.y + DIE_A.h - 48} width={8} height={8} fill={ui.accent} />
          <text x={X0 + 12} y={DIE_A.y + DIE_A.h - 41} fill="#fff">send (TX)</text>
          <rect x={X0 + 78} y={DIE_A.y + DIE_A.h - 48} width={8} height={8} fill={ui.blue} stroke="#fff" strokeWidth="0.8" />
          <text x={X0 + 90} y={DIE_A.y + DIE_A.h - 41} fill="#fff">receive (RX)</text>
        </g>

        <DragHandle
          svgRef={svgRef}
          x={endX}
          y={(EDGE_Y + DIE_B.y) / 2}
          axis="x"
          label={`Number of link ${unitName}s along the edge`}
          valueText={`${n} ${unitName}s, ${L.edgeMm.toFixed(2)} mm, ${gb(L.eachWay)} each way`}
          onDrag={({ x }) => setUnits(Math.max(1, Math.min(maxUnits, Math.round((x - X0) / unitPx))))}
          onStep={(dir, big) => setUnits((u) => Math.max(1, Math.min(maxUnits, Math.min(u, maxUnits) + dir * (big ? 4 : 1))))}
        />
      </svg>
    </FigureFrame>
  );
}
