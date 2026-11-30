import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { LAYOUT, RULES, START_LAYOUT, SCHEMATIC, checkLayout } from './pdModel.js';
import { useWidth } from './useWidth.js';

// Two met1 wires, drawn to scale in µm. Drag them and run the two sign-off checks: DRC (are the shapes
// legal for the factory?) and LVS (do the shapes make the circuit in the schematic?).

const S = 200; // px per µm
const PAD = 20;
const XMAX = 3.45;
const YMIN = 0.15;
const YMAX = 1.75;
const W = PAD * 2 + XMAX * S;
const H = PAD * 2 + (YMAX - YMIN) * S;
const X = (x) => PAD + x * S;
const Y = (y) => PAD + (YMAX - y) * S;
const MET1 = '#4f7fd1';
const snap = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const um = (v) => `${v.toFixed(2)} µm`;
const netText = (nets) => nets.map((n) => `{${n.join(', ')}}`).join('  ');

export default function DrcLvsCheck() {
  const svgRef = useRef(null);
  const [st, setSt] = useState(START_LAYOUT);
  const [boxRef, width] = useWidth();
  const k = Math.min(2.3, Math.max(1, 640 / width)); // larger labels on phones
  const { aWidth, gap, aEnd } = st;
  const res = checkLayout(st);
  const L = LAYOUT;
  const aBottom = L.aTop - aWidth;
  const yBottom = L.aTop + gap;
  const shorted = gap <= 0;
  const set = (k, v) => setSt((p) => ({ ...p, [k]: v }));
  const spaceErr = res.drc.find((e) => e.rule === 'm1.2');
  const widthErr = res.drc.find((e) => e.rule === 'm1.1');

  const contact = (name, x, yc) => (
    <g key={name}>
      <rect x={X(x - L.contact / 2)} y={Y(yc + L.contact / 2)} width={L.contact * S} height={L.contact * S} fill="#9aa0a8" stroke={ui.ink} strokeWidth="1" />
      <text x={X(x)} y={Y(yc) + 5 * Math.min(k, 1.5)} textAnchor="middle" fontSize={14 * Math.min(k, 1.5)} fontWeight="800" fill={ui.ink}>
        {name}
      </text>
    </g>
  );

  return (
    <FigureFrame
      title="DRC checks the shapes; LVS checks the circuit"
      kind="interactive"
      hint="Drag the upper wire (Y) down towards wire A, drag wire A's bottom edge up to make it thinner, or drag its right end to the left. Watch which check complains."
      caption={`Two met1 wires drawn to scale. The SKY130 rules say met1 must be at least ${RULES.m1Width} µm wide and ${RULES.m1Space} µm from other met1. Break them and DRC flags the spot. Push the wires together until they touch, and DRC is quiet (one shape breaks no spacing rule), but LVS finds a short: two nets have become one. Pull wire A off pin A2 and LVS finds an open.`}
      illustrative="only the two rules (SKY130 m1.1 and m1.2) are checked; the real deck has hundreds. The pins and wire lengths are invented, and the contact squares are drawn 0.17 µm across."
      description={`Wire A is ${um(aWidth)} wide and ends at ${um(aEnd)}; the gap to wire Y is ${um(gap)}. DRC: ${res.drc.length ? res.drc.map((e) => e.text).join(' ') : 'clean'}. LVS: ${res.matches ? 'layout matches the schematic' : res.lvs.map((e) => e.text).join(' ')}.`}
      controls={<Button onClick={() => setSt(START_LAYOUT)}>Reset the layout</Button>}
    >
      <div ref={boxRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two metal-1 wires with their design-rule and LVS results">
          {/* 0.1 µm grid */}
          {Array.from({ length: Math.round(XMAX * 10) + 1 }, (_, i) => (
            <line key={`v${i}`} x1={X(i / 10)} x2={X(i / 10)} y1={Y(YMAX)} y2={Y(YMIN)} stroke={ui.grid} strokeWidth={i % 10 ? 0.6 : 1.4} />
          ))}
          {Array.from({ length: Math.round((YMAX - YMIN) * 10) + 1 }, (_, i) => (
            <line key={`h${i}`} x1={X(0)} x2={X(XMAX)} y1={Y(YMIN + i / 10)} y2={Y(YMIN + i / 10)} stroke={ui.grid} strokeWidth="0.6" />
          ))}

          {/* wire Y (above) and wire A (below), both on met1 */}
          <rect x={X(L.xStart)} y={Y(yBottom + L.yWidth)} width={(L.xEndMax - L.xStart) * S} height={L.yWidth * S} fill={MET1} opacity="0.9" />
          <rect x={X(L.xStart)} y={Y(L.aTop)} width={(aEnd - L.xStart) * S} height={aWidth * S} fill={MET1} opacity="0.9" stroke={widthErr ? ui.bad : 'none'} strokeWidth="3" />
          <text x={X(1.75)} y={Y(yBottom + L.yWidth / 2) + 5 * k} textAnchor="middle" fontSize={14 * k} fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>
            net Y
          </text>
          <text x={X(1.75)} y={Y(L.aTop - aWidth / 2) + 5 * k} textAnchor="middle" fontSize={14 * k} fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>
            {aWidth >= 0.12 ? 'net A' : ''}
          </text>

          {/* pins: contacts under the wires */}
          {contact('A1', L.pins.A1, L.aTop - 0.1)}
          {contact('A2', L.pins.A2, L.aTop - 0.1)}
          {contact('Y1', L.pins.Y1, yBottom + L.yWidth / 2)}
          {contact('Y2', L.pins.Y2, yBottom + L.yWidth / 2)}

          {/* DRC markers */}
          {spaceErr && (
            <g>
              <rect x={X(L.xStart)} y={Y(yBottom)} width={(Math.min(aEnd, L.xEndMax) - L.xStart) * S} height={gap * S} fill={ui.bad} opacity="0.35" />
              <text x={X(0.25)} y={Y(yBottom + L.yWidth) - 8 * k} fontSize={15 * k} fontWeight="800" fill={ui.bad}>
                DRC m1.2: gap {um(gap)} &lt; {RULES.m1Space} µm
              </text>
            </g>
          )}
          {widthErr && (
            <text x={X(0.25)} y={Y(aBottom) + 22 * k} fontSize={15 * k} fontWeight="800" fill={ui.bad}>
              DRC m1.1: width {um(aWidth)} &lt; {RULES.m1Width} µm
            </text>
          )}
          {shorted && (
            <g>
              <rect x={X(L.xStart)} y={Y(L.aTop) - 3} width={(Math.min(aEnd, L.xEndMax) - L.xStart) * S} height="6" fill={ui.bad} />
              <text x={X(0.25)} y={Y(yBottom + L.yWidth) - 8 * k} fontSize={15 * k} fontWeight="800" fill={ui.bad}>
                LVS short: A and Y touch
              </text>
            </g>
          )}
          {res.lvs.some((e) => e.kind === 'open') && (
            <text x={X(2.45)} y={Y(L.aTop - 0.1) + 34 * k} textAnchor="middle" fontSize={15 * k} fontWeight="800" fill={ui.bad}>
              LVS open: A2 cut off
            </text>
          )}

          {/* dimension: the gap */}
          {gap > 0 && (
            <g>
              <line x1={X(2.84)} x2={X(2.96)} y1={Y(L.aTop)} y2={Y(L.aTop)} stroke={ui.ink} strokeWidth="1" />
              <line x1={X(2.84)} x2={X(2.96)} y1={Y(yBottom)} y2={Y(yBottom)} stroke={ui.ink} strokeWidth="1" />
              <line x1={X(2.9)} x2={X(2.9)} y1={Y(L.aTop)} y2={Y(yBottom)} stroke={ui.ink} strokeWidth="1.5" />
              <text x={X(2.98)} y={Y(L.aTop + gap / 2) + 5 * k} fontSize={14 * k} fontWeight="700" fill={ui.ink}>
                {k > 1.3 ? um(gap) : `gap ${um(gap)}`}
              </text>
            </g>
          )}

          {/* handles */}
          <DragHandle
            svgRef={svgRef}
            x={X(1.25)}
            y={Y(yBottom + L.yWidth / 2)}
            axis="y"
            label="Gap from wire A to wire Y"
            valueText={um(gap)}
            onDrag={({ y }) => set('gap', snap(clamp(YMAX - (y - PAD) / S - L.yWidth / 2 - L.aTop, -0.05, 0.6)))}
            onStep={(d, big) => set('gap', snap(clamp(gap + d * (big ? 0.1 : 0.01), -0.05, 0.6)))}
          />
          <DragHandle
            svgRef={svgRef}
            x={X(1.25)}
            y={Y(aBottom)}
            axis="y"
            label="Width of wire A"
            valueText={um(aWidth)}
            onDrag={({ y }) => set('aWidth', snap(clamp(L.aTop - (YMAX - (y - PAD) / S), 0.08, 0.4)))}
            onStep={(d, big) => set('aWidth', snap(clamp(aWidth - d * (big ? 0.1 : 0.01), 0.08, 0.4)))}
          />
          <DragHandle
            svgRef={svgRef}
            x={X(aEnd)}
            y={Y(L.aTop - aWidth / 2)}
            axis="x"
            label="Right end of wire A"
            valueText={um(aEnd)}
            onDrag={({ x }) => set('aEnd', snap(clamp((x - PAD) / S, 1.0, L.xEndMax)))}
            onStep={(d, big) => set('aEnd', snap(clamp(aEnd + d * (big ? 0.1 : 0.01), 1.0, L.xEndMax)))}
          />
        </svg>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className={`fk-panel ${res.drc.length ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
          <p className="fk-panel__title">DRC: {res.drc.length ? `${res.drc.length} error${res.drc.length > 1 ? 's' : ''}` : 'clean'}</p>
          {res.drc.length ? res.drc.map((e) => <p key={e.rule}>{e.rule}: {e.text}</p>) : <p>Every shape meets the width and spacing rules.</p>}
        </div>
        <div className={`fk-panel ${res.matches ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
          <p className="fk-panel__title">LVS: {res.matches ? 'match' : 'mismatch'}</p>
          <p>Schematic nets: {netText(SCHEMATIC)}</p>
          <p>Layout nets: {netText(res.nets)}</p>
          {res.lvs.map((e) => (
            <p key={e.kind}>{e.text}</p>
          ))}
        </div>
      </div>
    </FigureFrame>
  );
}
