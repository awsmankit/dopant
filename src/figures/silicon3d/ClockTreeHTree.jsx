import { useEffect, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { CLOCK, hTree, leafArrival, macroArrival, skew } from './clockTreeModel.js';

// 2D H-tree. The learner drags a leaf cluster (its buffer and flip-flops) away from the tap at the end of
// the tree; the extra wire delays that leaf's clock and the skew read-out grows. Clicking the delay
// buffer in front of the macro removes it, showing why CTS inserts it.
const W = 640;
const H = 470;
const X0 = 40;
const Y0 = 30;
const SIDE = 400;
const MAX_OFF = 0.15;
const px = (x) => X0 + x * SIDE;
const py = (y) => Y0 + y * SIDE;
const STROKE = [6, 4.5, 3.5, 2.5];
const fmtNs = (t) => t.toFixed(2);

function Buffer({ x, y, size = 8, fill = ui.ink, stroke = '#fff' }) {
  return <path d={`M${x - size},${y - size} L${x + size},${y} L${x - size},${y + size} Z`} fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />;
}

const clusterRows = (n) => Math.ceil(n / 4);
// Flip-flops are tinted by their arrival: latest red, earliest blue, the rest neutral.
const clusterColour = (t) =>
  t === ui.bad ? { fill: '#e7a3a3', stroke: ui.bad } : t === ui.blue ? { fill: '#a9c0ea', stroke: ui.blue } : {};

function Cluster({ n, up, fill = '#8aa0c0', stroke = '#5f7396' }) {
  // n flip-flops as small squares, 4 per row, on the side of the leaf buffer away from the tree wire.
  const rows = clusterRows(n);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const r = Math.floor(i / 4);
        const y = up ? -13 - (rows - r) * 9 + 2 : 13 + r * 9;
        return <rect key={i} x={-17 + (i % 4) * 9} y={y} width={7} height={7} fill={fill} stroke={stroke} strokeWidth="0.8" />;
      })}
    </g>
  );
}

export default function ClockTreeHTree() {
  const svgRef = useRef(null);
  const { segments, leaves } = useMemo(() => hTree(), []);
  const [offsets, setOffsets] = useState(() => leaves.map(() => ({ dx: 0, dy: 0 })));
  const [delayBuf, setDelayBuf] = useState(true);
  const [active, setActive] = useState(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setCompact(e.contentRect.width < 520));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const arrivals = leaves.map((l, i) => leafArrival(l, offsets[i]));
  const macro = macroArrival(delayBuf);
  const all = [...arrivals, macro];
  const sk = skew(all);
  const late = Math.max(...all);
  const early = Math.min(...all);
  const moved = offsets.some((o) => o.dx || o.dy);

  const setOff = (i, o) =>
    setOffsets((prev) => prev.map((p, j) => (j === i ? { dx: Math.max(-MAX_OFF, Math.min(MAX_OFF, o.dx)), dy: Math.max(-MAX_OFF, Math.min(MAX_OFF, o.dy)) } : p)));

  // Branch points where the intermediate buffers sit: the ends of the level 0..2 segments.
  const branchBuffers = segments.filter((s) => s.level < 3).flatMap((s) => [
    { x: s.x1, y: s.y1, level: s.level },
    { x: s.x2, y: s.y2, level: s.level },
  ]);
  const tap = { x: 0.75, y: 0.75 };
  const pin = CLOCK.macroPin;
  // routed below the bottom row of clusters so it crosses no tree wire; length = |dx| + |dy| as in the model
  const stub = `M${px(tap.x)},${py(tap.y)} L${px(tap.x)},${py(pin[1])} L${px(pin[0])},${py(pin[1])}`;
  const tone = (t) => (Math.abs(t - late) < 1e-9 ? ui.bad : Math.abs(t - early) < 1e-9 ? ui.blue : ui.ink);

  return (
    <FigureFrame
      title="A clock tree: same path to every leaf, so the clock arrives together"
      kind="interactive"
      hint="Drag any leaf cluster (orange buffer) away from the end of its branch and watch its arrival time and the skew grow; click the macro's delay buffer to remove it."
      caption={`Every leaf of a balanced H-tree is the same wire length and the same number of buffers from the root, so the clock reaches all flip-flops within ${fmtNs(skew(leaves.map((l) => leafArrival(l))) )} ns here; what remains comes from leaves driving different numbers of flip-flops. Moving a cluster away from its tap adds wire and delay to that leaf alone, which is skew. The macro's pin is closer to the root, so CTS adds a delay buffer to bring it in line.`}
      illustrative={`delays are invented (root buffer ${CLOCK.rootBuf} ns, three buffer levels at ${CLOCK.levelBuf} ns, wire ${CLOCK.wirePerUnit} ns per die width, leaf buffers ${CLOCK.leafBase} ns plus ${CLOCK.leafPerFlop * 1000} ps per flip-flop, ${CLOCK.macroInternal} ns inside the macro, a ${CLOCK.delayBuf} ns delay buffer) and wire delay is taken as proportional to length, a first-order simplification.`}
      description={`An H-tree clock network over a square block: a root buffer at the centre, three levels of buffers branching alternately horizontally and vertically, and sixteen leaf buffers, each driving a cluster of 4 to 12 flip-flops. An SRAM macro to the right is fed from a level-two branch ${delayBuf ? 'through a delay buffer' : 'without its delay buffer'}. Leaf arrival times range from ${fmtNs(Math.min(...arrivals))} to ${fmtNs(Math.max(...arrivals))} ns; the macro's clock arrives at ${fmtNs(macro)} ns. Skew across all sinks: ${fmtNs(sk)} ns (${Math.round(sk * 1000)} ps).`}
      controls={
        <>
          <Readout label="Skew (latest − earliest)" value={`${Math.round(sk * 1000)} ps`} tone={sk > 0.035 ? 'bad' : 'good'} />
          <Readout label="Earliest" value={`${fmtNs(early)} ns`} />
          <Readout label="Latest" value={`${fmtNs(late)} ns`} />
          <Readout label="Macro clock" value={`${fmtNs(macro)} ns`} tone={delayBuf ? undefined : 'bad'} />
          <Button onClick={() => setDelayBuf((v) => !v)}>{delayBuf ? 'Remove the delay buffer' : 'Restore the delay buffer'}</Button>
          <Button onClick={() => setOffsets(leaves.map(() => ({ dx: 0, dy: 0 })))} disabled={!moved}>
            Put clusters back
          </Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 820, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="H-tree clock network with sixteen leaf clusters and a macro">
        {/* die */}
        <rect x={X0 - 18} y={Y0 - 18} width={px(1.38) - X0 + 18} height={SIDE + 36} rx={4} fill="#efe3cc" stroke={ui.ink2} strokeWidth="1.5" />

        {/* macro */}
        <g>
          <rect x={px(pin[0])} y={py(0.72)} width={px(1.34) - px(pin[0])} height={py(1.02) - py(0.72)} rx={3} fill="#8a93a3" />
          <text x={(px(pin[0]) + px(1.34)) / 2} y={py(0.8)} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">SRAM macro</text>
          <text x={(px(pin[0]) + px(1.34)) / 2} y={py(0.96)} textAnchor="middle" fontSize="13" fill="#fff">{fmtNs(macro)} ns</text>
          <rect x={px(pin[0]) - 4} y={py(pin[1]) - 4} width={8} height={8} fill={ui.ink} />
        </g>
        <path d={stub} fill="none" stroke={ui.ink} strokeWidth="2.5" strokeLinejoin="round" />

        {/* tree */}
        {segments.map((s, i) => (
          <line key={i} x1={px(s.x1)} y1={py(s.y1)} x2={px(s.x2)} y2={py(s.y2)} stroke={ui.ink} strokeWidth={STROKE[s.level]} strokeLinecap="round" />
        ))}
        {branchBuffers.map((b, i) => (
          <Buffer key={i} x={px(b.x)} y={py(b.y)} size={7 - b.level} />
        ))}
        <Buffer x={px(0.5)} y={py(0.5)} size={11} fill={signal.current} stroke={ui.ink} />
        <text x={px(0.5)} y={py(0.5) - 16} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink}>clock root</text>

        {/* delay buffer in front of the macro pin */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={delayBuf}
          aria-label={delayBuf ? 'Delay buffer present: click to remove it' : 'Delay buffer removed: click to restore it'}
          style={{ cursor: 'pointer' }}
          onClick={() => setDelayBuf((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setDelayBuf((v) => !v);
            }
          }}
        >
          <circle cx={px(1.0)} cy={py(pin[1])} r={18} fill="transparent" />
          {delayBuf ? (
            <Buffer x={px(1.0)} y={py(pin[1])} size={9} fill={ui.accent} stroke="#fff" />
          ) : (
            <circle cx={px(1.0)} cy={py(pin[1])} r={9} fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="3 3" />
          )}
        </g>
        <g display={compact ? 'none' : undefined}>
        <line x1={px(1.045)} y1={py(0.665) + 20} x2={px(1.045)} y2={py(pin[1]) - 12} stroke={ui.ink2} strokeWidth="1" strokeDasharray="2 2" />
        <text x={px(1.06)} y={py(0.66)} fontSize="12" fill={ui.ink2}>
          {delayBuf ? 'delay buffer:' : 'no delay buffer:'}
        </text>
        <text x={px(1.06)} y={py(0.66) + 15} fontSize="12" fill={delayBuf ? ui.ink2 : ui.bad} fontWeight={delayBuf ? 400 : 700}>
          {delayBuf ? 'balances macro latency' : 'macro clock arrives early'}
        </text>
        </g>

        {/* leaves */}
        {leaves.map((l, i) => {
          const o = offsets[i];
          const lx = px(l.x + o.dx);
          const ly = py(l.y + o.dy);
          const t = arrivals[i];
          const off = o.dx || o.dy;
          return (
            <g key={i}>
              {off ? <path d={`M${px(l.x)},${py(l.y)} L${lx},${py(l.y)} L${lx},${ly}`} fill="none" stroke={ui.accent} strokeWidth="2.5" strokeDasharray="5 3" /> : null}
              <g transform={`translate(${lx} ${ly})`}>
                <Cluster n={l.flops} up={i % 2 === 0} {...clusterColour(tone(t))} />
                {(!compact || off) && (
                  <text x={15} y={i % 2 === 0 ? -4 : 13} fontSize={compact ? 20 : 12.5} fontWeight="700" fill={tone(t)}>
                    {fmtNs(t)}
                  </text>
                )}
              </g>
              <DragHandle
                svgRef={svgRef}
                x={lx}
                y={ly}
                axis="xy"
                label={`Leaf cluster ${i + 1}`}
                valueText={`${Math.round(Math.hypot(o.dx, o.dy) * 100)} percent of the die width from its tap, clock arrives at ${fmtNs(t)} nanoseconds`}
                onDrag={(p) => {
                  setActive(i);
                  setOff(i, { dx: (p.x - X0) / SIDE - l.x, dy: (p.y - Y0) / SIDE - l.y });
                }}
                onDragEnd={() => setActive(null)}
                onStep={(dir, big) => setOff(i, { dx: o.dx + dir * (big ? 0.1 : 0.025), dy: o.dy })}
                hitRadius={compact ? 28 : 16}
              >
                <circle r={active === i ? 13 : 11} fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
                <Buffer x={0} y={0} size={6} fill={ui.accent} stroke="#fff" />
              </DragHandle>
            </g>
          );
        })}

        {/* legend */}
        <g display={compact ? 'none' : undefined} fontSize="12" fill={ui.ink2} transform={`translate(${px(1.06)}, ${Y0 + 6})`}>
          <text x={0} y={0} fontWeight="700" fill={ui.ink}>arrival (ns)</text>
          <text x={0} y={17} fill={ui.bad}>latest</text>
          <text x={0} y={33} fill={ui.blue}>earliest</text>
          <rect x={0} y={44} width={7} height={7} fill="#8aa0c0" stroke="#5f7396" strokeWidth="0.8" />
          <text x={12} y={51}>flip-flop</text>
          <Buffer x={6} y={67} size={6} fill={ui.accent} stroke="#fff" />
          <text x={16} y={71}>leaf buffer</text>
        </g>
      </svg>
    </FigureFrame>
  );
}
