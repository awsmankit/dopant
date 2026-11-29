import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { Capacitor, Diode, Ground, Place, RailFlag, ResistorUS } from '../reading/symbols.jsx';
import { MESSY, PARTS, SHEET, TIDY, WIRES, canPlace, clampToSheet, crossings, junctions, netlistLines, netsFromLayout, routeAll } from './schematicModel.js';

// A schematic records connections, not positions. Every part (and the +5V and ground symbols) can be
// dragged anywhere on the sheet; the wires follow, and the netlist worked out from the drawing never
// changes. The "messy" layout breaks every drawing convention and still says exactly the same thing.

const NET_COLOUR = { '+5V': ui.accent, unnamed: ui.ok, GND: ui.blue };
const TIDY_NETS = JSON.stringify(netlistLines(netsFromLayout(TIDY)));
const ORDER = ['P5V', 'R1', 'D1', 'C1', 'GND'];
const LABEL = { P5V: '+5V supply symbol', GND: 'ground symbol', R1: 'R1, 330 Ω resistor', D1: 'D1, LED', C1: 'C1, 100 nF capacitor' };

function Symbol({ id, colour }) {
  const kind = PARTS[id].kind;
  if (kind === 'rail') return <RailFlag name="+5V" c={colour} />;
  if (kind === 'ground') return <Ground c={colour} />;
  const body = { resistor: <ResistorUS c={colour} />, led: <Diode kind="led" c={colour} />, cap: <Capacitor c={colour} /> }[kind];
  return (
    <>
      <Place y={-30}>{body}</Place>
      <text x={kind === 'led' ? 30 : 20} y="-4" fontSize="13" fontWeight="800" fill={ui.ink}>{id}</text>
      <text x={kind === 'led' ? 30 : 20} y="12" fontSize="12" fill={ui.ink2}>{PARTS[id].value}</text>
    </>
  );
}

export default function SchematicConnectivity() {
  const svgRef = useRef(null);
  const grab = useRef(null);
  const [layout, setLayout] = useState(TIDY);
  const [moves, setMoves] = useState(0);
  const [active, setActive] = useState(null);

  const nets = netlistLines(netsFromLayout(layout));
  const same = JSON.stringify(nets) === TIDY_NETS;
  const routes = routeAll(layout);
  const cross = crossings(layout);
  const dots = junctions(layout);
  const netOfPin = Object.fromEntries(netsFromLayout(layout).flatMap((n) => {
    const name = netlistLines([n])[0].name;
    return n.map((r) => [r, name]);
  }));
  const wireColour = (i) => NET_COLOUR[netOfPin[WIRES[i][0]]];

  const moveTo = (id, x, y) => {
    const pos = clampToSheet(id, x, y);
    setLayout((l) => (canPlace(l, id, pos) && (pos.x !== l[id].x || pos.y !== l[id].y) ? { ...l, [id]: pos } : l));
  };

  const handlers = (id) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      const p = svgPoint(svgRef.current, e.clientX, e.clientY);
      grab.current = { id, dx: p.x - layout[id].x, dy: p.y - layout[id].y, from: layout[id] };
      setActive(id);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      const g = grab.current;
      if (!g || g.id !== id) return;
      const p = svgPoint(svgRef.current, e.clientX, e.clientY);
      moveTo(id, p.x - g.dx, p.y - g.dy);
    },
    onPointerUp: (e) => {
      const g = grab.current;
      grab.current = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      if (g && (g.from.x !== layout[id].x || g.from.y !== layout[id].y)) setMoves((m) => m + 1);
    },
    onKeyDown: (e) => {
      const step = e.shiftKey ? 40 : 10;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      moveTo(id, layout[id].x + d[0], layout[id].y + d[1]);
      setMoves((m) => m + 1);
    },
    onFocus: () => setActive(id),
    onBlur: () => setActive(null),
  });

  const preset = (l) => {
    setLayout(l);
    setMoves((m) => m + 1);
  };
  const text = nets.map((n) => `${n.name === 'unnamed' ? 'unnamed net' : n.name}: ${n.pins.join(', ')}`).join('; ');

  return (
    <FigureFrame
      title="Move a part, the circuit stays the same"
      kind="interactive"
      hint="Drag any part, or the +5V and ground symbols, anywhere on the sheet. Watch the netlist."
      caption="A schematic records which pins are joined, not where anything sits. However the parts are arranged, the netlist is the same. The convention (supply at the top, ground at the bottom) only makes it easier to read."
      illustrative="the wires re-route themselves as you drag; in a real editor you draw them by hand."
      description={`A small circuit: R1 (330 Ω) and the LED D1 in series from +5V to ground, and C1 (100 nF) from +5V to ground. Moved ${moves} times. The netlist is still: ${text}. Wires cross ${cross.length} times without a dot, so none of those crossings connect.`}
      controls={
        <>
          <Readout label="Parts moved" value={`${moves} times`} />
          <Readout label="Netlist" value={same ? 'unchanged' : 'changed'} tone={same ? 'good' : 'bad'} />
          <Readout label="Wires crossing" value={`${cross.length}, no dots`} />
          <Button onClick={() => preset(MESSY)}>Messy layout</Button>
          <Button onClick={() => preset(TIDY)}>Tidy layout</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start', padding: '6px 8px' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${SHEET.w} ${SHEET.h}`} style={{ flex: '1 1 300px', maxWidth: 560, userSelect: 'none' }} role="group" aria-label="A schematic whose parts can be moved">
          <rect x="4" y="4" width={SHEET.w - 8} height={SHEET.h - 8} rx="6" fill="#fffaf0" stroke="#dfc59a" />
          {routes.map((pts, i) => (
            <polyline key={WIRES[i].join()} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={wireColour(i)} strokeWidth="2.5" strokeLinejoin="round" />
          ))}
          {dots.map((d) => (
            <circle key={`${d.x},${d.y}`} cx={d.x} cy={d.y} r="4.5" fill={wireColour(d.wire)} />
          ))}
          {ORDER.map((id) => {
            const at = layout[id];
            const [x0, y0, x1, y1] = PARTS[id].box;
            const on = active === id;
            return (
              <g
                key={id}
                transform={`translate(${at.x} ${at.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${LABEL[id]}. Drag, or use the arrow keys, to move it.`}
                style={{ cursor: 'grab', touchAction: 'none', outline: 'none' }}
                onPointerEnter={() => !grab.current && setActive(id)}
                onPointerLeave={() => !grab.current && setActive(null)}
                {...handlers(id)}
              >
                <rect x={x0 - 8} y={y0 - 8} width={x1 - x0 + 16} height={y1 - y0 + 16} rx="8" fill={on ? '#fde3cc' : 'transparent'} stroke={on ? ui.accent : 'none'} strokeDasharray="4 3" strokeWidth="1.5" />
                <Symbol id={id} colour={ui.ink} />
              </g>
            );
          })}
        </svg>
        <div className="fk-panel fk-panel--ok" style={{ flex: '1 1 200px', margin: 0 }} aria-live="polite">
          <p className="fk-panel__title">The netlist</p>
          <div style={{ fontFamily: 'var(--mono)', fontSize: '0.85rem', display: 'grid', gap: 4, margin: '6px 0' }}>
            {nets.map((n) => (
              <div key={n.name} style={{ color: NET_COLOUR[n.name], fontWeight: 700 }}>
                {n.name === 'unnamed' ? '(no name)' : n.name}: {n.pins.join(' ')}
              </div>
            ))}
          </div>
          <p className="fk-panel__meta">Each line is a net: pins joined by wire, all at one voltage. Wires of one colour are one net.</p>
        </div>
      </div>
    </FigureFrame>
  );
}
