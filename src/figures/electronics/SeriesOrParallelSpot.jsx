import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Battery, Ground, Dot, Label, SchematicSvg } from './schematic.jsx';
import { SPOT_PARTS, relation } from './seriesParallelModel.js';

// Aha: you decide "series" or "parallel" from the nodes (which wires the two ends touch), not from how
// the drawing looks. Click two resistors; their nodes light up and the verdict explains why.
const W = 640;
const H = 430;

// Wires grouped by node, so a node can be highlighted as one coloured net.
const NODE_WIRES = {
  A: [[[84, 196], [84, 70], [200, 70]]],
  B: [[[330, 70], [440, 70], [440, 110]]],
  C: [[[440, 230], [440, 252], [300, 252], [300, 272]], [[440, 252], [560, 252], [560, 272]]],
  G: [[[300, 372], [300, 392], [560, 392], [560, 372]], [[300, 392], [84, 392], [84, 212]]],
};
const NODE_LABEL = { A: [120, 58], B: [452, 62], C: [452, 268], G: [190, 412] };
const RES = {
  R1: { x1: 200, y1: 70, x2: 330, y2: 70, label: [265, 50] },
  R2: { x1: 440, y1: 110, x2: 440, y2: 230, label: [456, 176] },
  R3: { x1: 300, y1: 272, x2: 300, y2: 372, label: [244, 326] },
  R4: { x1: 560, y1: 272, x2: 560, y2: 372, label: [576, 326] },
};
const NODE_NAME = { A: 'A', B: 'B', C: 'C', G: 'ground' };

function verdict(sel) {
  if (sel.length < 2) return null;
  const [a, b] = sel;
  const r = relation(SPOT_PARTS, a, b);
  const nodes = r.shared.map((n) => NODE_NAME[n]);
  if (r.kind === 'parallel') return { tone: 'good', text: `${a} and ${b} are in parallel. Both ends touch the same two nodes (${nodes.join(' and ')}), so they always have the same voltage across them.` };
  if (r.kind === 'series') return { tone: 'good', text: `${a} and ${b} are in series. They meet at node ${nodes[0]}, and nothing else connects there, so every bit of current through one must go through the other.` };
  if (r.reason === 'branch') return { tone: 'bad', text: `Neither. ${a} and ${b} meet at node ${nodes[0]}, but another part also connects there, so the current can split off. Not series, and they do not share both ends, so not parallel.` };
  return { tone: 'bad', text: `Neither. ${a} and ${b} do not share any node, so there is no direct relationship between them.` };
}

export default function SeriesOrParallelSpot() {
  const svgRef = useRef(null);
  const [sel, setSel] = useState([]);
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]));
  const lit = {};
  sel.forEach((id, i) => SPOT_PARTS.find((p) => p.id === id).nodes.forEach((n) => (lit[n] = lit[n] ?? (i === 0 ? ui.accent : ui.blue))));
  const v = verdict(sel);

  return (
    <FigureFrame
      title="Series or parallel? Read the nodes"
      kind="interactive"
      hint="Click two resistors. Their nodes light up, and the drawing tells you whether they are in series, in parallel or neither."
      caption="A node is everything joined by plain wire: it is all one point, at one voltage. Two parts are in parallel when they touch the same two nodes. They are in series when they share one node and nothing else connects there."
      description="Schematic: a battery from node A to ground. R1 runs from A to B, R2 from B to C, and R3 and R4 each run from C to ground. R1 and R2 are in series (node B has nothing else on it). R3 and R4 are in parallel (both touch C and ground). R2 and R3 are neither: they meet at C, but R4 also connects there."
      controls={
        <>
          <p className="fk-hint" aria-live="polite" style={{ flex: '1 1 320px', color: v ? (v.tone === 'good' ? ui.ok : ui.bad) : ui.ink2 }}>
            {v ? v.text : sel.length === 1 ? `${sel[0]} selected: its two nodes are lit. Now click another resistor.` : 'Pick a resistor to start.'}
          </p>
          <Button onClick={() => setSel([])} disabled={!sel.length}>Clear</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Circuit with four resistors to classify">
        {Object.entries(NODE_WIRES).map(([n, paths]) =>
          paths.map((pts, i) => <Wire key={`${n}${i}`} pts={pts} color={lit[n] ?? ui.ink} width={lit[n] ? 4.5 : 2.2} />),
        )}
        <Battery x={84} y={204} />
        <Ground x={190} y={392} />
        <Dot x={440} y={252} r={5} color={lit.C ?? ui.ink} />
        <Dot x={300} y={392} r={5} color={lit.G ?? ui.ink} />
        {Object.entries(NODE_LABEL).map(([n, [x, y]]) => (
          <Label key={n} x={x} y={y} size={13} color={lit[n] ?? ui.ink2} weight={700}>
            node {NODE_NAME[n]}
          </Label>
        ))}
        {Object.entries(RES).map(([id, g]) => {
          const on = sel.includes(id);
          const horizontal = g.y1 === g.y2;
          const hit = horizontal
            ? { x: Math.min(g.x1, g.x2) + 10, y: g.y1 - 22, width: Math.abs(g.x2 - g.x1) - 20, height: 44 }
            : { x: g.x1 - 22, y: Math.min(g.y1, g.y2) + 10, width: 44, height: Math.abs(g.y2 - g.y1) - 20 };
          return (
            <g
              key={id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`Resistor ${id}`}
              onClick={() => toggle(id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(id);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect {...hit} rx="10" fill={on ? ui.accent : 'transparent'} opacity={on ? 0.14 : 1} stroke={on ? ui.accent : 'transparent'} strokeWidth="2" />
              <Resistor x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} body={64} color={on ? ui.accent : ui.ink} />
              <Label x={g.label[0]} y={g.label[1]} anchor={horizontal ? 'middle' : 'start'} size={15} color={on ? ui.accent : ui.ink} weight={800}>
                {id}
              </Label>
            </g>
          );
        })}
      </SchematicSvg>
    </FigureFrame>
  );
}
