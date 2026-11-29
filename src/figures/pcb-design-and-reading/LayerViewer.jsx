import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { BOARD, LAYER_STYLE, NET_NAMES, NETS } from './pcbModel.js';
import BoardArt from './BoardArt.jsx';

// The example board drawn the way a layout tool shows it. The learner hides and shows layers, and
// clicks anything on the board to learn which layer it is on; clicking copper highlights its whole net.

const JOB = {
  top: 'Copper etched into pads and traces: the wires of the board. All five parts and their traces are on this side.',
  bottom: 'The second copper layer. Here it is almost all one ground pour. Every ground pin reaches it through a via or a through-hole pad, so every trace on top has ground right underneath it.',
  mask: 'A thin coating over the copper, green here, with openings only at the pads. It stops solder from bridging between pads and protects the copper.',
  silk: 'Ink printed on the mask for people: reference designators (J1, U1, C1, R1, D1), outlines, the pin-1 dot of U1 and the bar that marks the LED’s cathode.',
  drill: 'Holes. Plated ones (vias and the connector’s pins) join the two copper layers. The four mounting holes are not plated.',
  outline: 'The board edge: where the board is cut out of the larger panel it was made on.',
  fr4: 'FR-4: woven glass cloth in epoxy, the insulator that holds the copper layers apart.',
};
const ORDER = ['silk', 'mask', 'top', 'bottom', 'drill', 'outline'];
const ALL = { top: true, bottom: true, mask: true, silk: true, drill: true, outline: true };

export default function LayerViewer() {
  const [show, setShow] = useState(ALL);
  const [sel, setSel] = useState({ layer: 'mask', net: null, what: null });
  const [net, setNet] = useState(null);

  const onPick = ({ layer, net: n, what }) => {
    setSel({ layer, net: n, what });
    setNet(n ?? null);
  };
  const toggle = (id) => {
    setShow((s) => ({ ...s, [id]: !s[id] }));
    setSel({ layer: id, net: null, what: null });
  };
  const name = sel.layer === 'fr4' ? 'FR-4 board' : LAYER_STYLE[sel.layer].name;
  const visibleNames = ORDER.filter((id) => show[id]).map((id) => LAYER_STYLE[id].name.toLowerCase());

  return (
    <FigureFrame
      title="Read a board one layer at a time"
      kind="interactive"
      hint="Hide the solder mask and silkscreen with the layer buttons, then click a pad or trace on the board to light up its whole net."
      caption="A finished board shows mostly mask and silkscreen; the copper that does the work is underneath. Each layer is a separate drawing with one job, and a layout tool gives each its own colour."
      illustrative="a made-up 32 × 20 mm two-layer board; pad sizes are typical, and layer colours follow common layout-tool habits rather than any one tool."
      description={`A 32 by 20 mm two-layer board with a 2-pin power connector J1 at the left edge, an 8-pin chip U1 in the middle, a decoupling capacitor C1 beside U1's supply pin, and a resistor R1 feeding an LED D1 on the right. Top copper carries the traces; the bottom copper is a ground pour reached through vias. Visible layers: ${visibleNames.join(', ') || 'none'}. Selected: ${name}.${net ? ` Highlighted net: ${NET_NAMES[net]}.` : ''}`}
      controls={
        <>
          <div role="group" aria-label="Layers" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flexBasis: '100%' }}>
            {ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className="fk-btn"
                aria-pressed={show[id]}
                onClick={() => toggle(id)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: show[id] ? 1 : 0.55, textDecoration: show[id] ? 'none' : 'line-through' }}
              >
                <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 3, background: LAYER_STYLE[id].colour, border: '1px solid #2e1f14' }} />
                {LAYER_STYLE[id].name}
              </button>
            ))}
          </div>
          <Segmented
            label="Highlight a net"
            value={net ?? 'none'}
            onChange={(v) => {
              const n = v === 'none' ? null : v;
              setNet(n);
              if (n) setSel({ layer: 'top', net: n, what: null });
            }}
            options={[{ value: 'none', label: 'None' }, ...NETS.map((n) => ({ value: n, label: n }))]}
          />
          <Button onClick={() => { setShow(ALL); setNet(null); setSel({ layer: 'mask', net: null, what: null }); }}>Reset</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`-1 -1 ${BOARD.w + 2} ${BOARD.h + 2}`} role="group" aria-label="The example board, drawn layer by layer" style={{ background: '#efe2c6' }}>
        <BoardArt show={show} highlight={net} onPick={onPick} />
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': sel.layer === 'silk' ? '#8a7a68' : sel.layer === 'fr4' ? '#c9b27a' : LAYER_STYLE[sel.layer].colour }}>
        <p className="fk-panel__title">{name}</p>
        {sel.what && <p className="fk-panel__meta">You clicked {sel.what}.</p>}
        <p>{JOB[sel.layer]}</p>
        {net && <p><strong>Net {net}</strong> ({NET_NAMES[net]}) is highlighted on every layer: follow it from pin to pin{net === 'GND' ? ', and down through the vias to the pour' : ''}.</p>}
      </div>
    </FigureFrame>
  );
}
