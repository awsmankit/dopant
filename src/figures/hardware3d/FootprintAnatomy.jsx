import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { materials, ui } from '../kit/theme.js';
import { QFN, R0603, qfnPads, qfnExtent, exposedPadPaste, padUnderPin, snaps } from './footprintModel.js';

// Top view of two land patterns, drawn to scale. The learner clicks a layer to see what it is for,
// and drags the real part onto its footprint (click the part to turn it) to see why pin 1 matters.
const K = 40; // px per mm
const VW = 600;
const VH = 400;
const FP = { x: 170, y: 210 }; // QFN footprint centre, px
const R = { x: 470, y: 118 }; // 0603 footprint centre, px
const PARK = { x: 470, y: 292 }; // where the loose part starts
const COPPER = materials.copper.color;
const MASK = '#2f6b47';
const SILK = '#f7f3e8';
const PASTE = '#9aa1a8';
const COURT = '#b84fa1';

const LAYERS = [
  { id: 'copper', name: 'Copper pads', colour: COPPER, text: 'Copper the part is soldered to. Their size and spacing must match the part: 0.5 mm from pad to pad here. Fabrication etches them from the copper Gerber file.' },
  { id: 'mask', name: 'Solder-mask openings', colour: '#8fd1a5', text: 'The green mask covers the board except here. Each opening is slightly larger than its pad, and the strip of mask left between pads stops solder bridging two pins.' },
  { id: 'paste', name: 'Paste openings', colour: PASTE, text: 'Holes in the stencil that print solder paste before the part goes on. On the big centre pad the paste is split into smaller windows so the part is not floated on too much solder.' },
  { id: 'silk', name: 'Silkscreen', colour: '#d8d2c0', text: 'Printed ink for people: the outline and the pin-1 mark that tell whoever assembles or repairs the board which way round the part goes.' },
  { id: 'courtyard', name: 'Courtyard', colour: COURT, text: 'The keep-out area the part and its tools need. Design-rule checks flag two courtyards that overlap, so parts are never placed on top of each other.' },
];

const pads = qfnPads();
const ext = qfnExtent();
const epPaste = exposedPadPaste();
const px = (mm) => mm * K;

export default function FootprintAnatomy() {
  const svgRef = useRef(null);
  const [visible, setVisible] = useState(() => Object.fromEntries(LAYERS.map((l) => [l.id, true])));
  const [focus, setFocus] = useState(null);
  const [part, setPart] = useState({ x: PARK.x, y: PARK.y, turns: 1 });
  const drag = useRef(null);

  const dxMm = (part.x - FP.x) / K;
  const dyMm = (part.y - FP.y) / K;
  const placed = dxMm === 0 && dyMm === 0;
  const pin1Pad = padUnderPin(1, part.turns);
  const right = placed && pin1Pad === 1;

  const drop = (p) => (snaps((p.x - FP.x) / K, (p.y - FP.y) / K) ? { ...p, x: FP.x, y: FP.y } : p);
  const onPointerDown = (e) => {
    e.preventDefault();
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    drag.current = { ox: p.x - part.x, oy: p.y - part.y, sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) d.moved = true;
    if (!d.moved) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    const x = Math.min(VW - 60, Math.max(60, p.x - d.ox));
    const y = Math.min(VH - 60, Math.max(60, p.y - d.oy));
    setPart((o) => ({ ...o, x, y }));
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!d) return;
    if (d.moved) setPart((o) => drop(o));
    else setPart((o) => ({ ...o, turns: (o.turns + 1) % 4 }));
  };
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 40 : 8;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key in moves) {
      e.preventDefault();
      const [mx, my] = moves[e.key];
      setPart((o) => drop({ ...o, x: o.x + mx, y: o.y + my }));
    } else if (e.key === 'r' || e.key === 'R' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setPart((o) => ({ ...o, turns: (o.turns + 1) % 4 }));
    }
  };

  const op = (id) => (!visible[id] ? 0 : focus && focus !== id ? 0.18 : 1);
  const pick = (id) => (e) => {
    e.stopPropagation();
    setFocus((f) => (f === id ? null : id));
  };
  const layerProps = (id) => ({ opacity: op(id), onClick: pick(id), style: { cursor: 'pointer' } });
  const focused = LAYERS.find((l) => l.id === focus);

  // QFN geometry in px around FP
  const qPad = (p, grow = 0) => ({ x: FP.x + px(p.x - p.w / 2 - grow), y: FP.y + px(p.y - p.h / 2 - grow), width: px(p.w + 2 * grow), height: px(p.h + 2 * grow) });
  const ep = QFN.exposedPad;
  const body = QFN.body;
  const silkHalf = px(ext.copper + 0.15);
  const corner = 16;
  const rPads = [-1, 1].map((s) => ({ x: R.x + px(s * R0603.padCentre - R0603.pad[0] / 2), y: R.y - px(R0603.pad[1] / 2), width: px(R0603.pad[0]), height: px(R0603.pad[1]) }));
  const rCourt = { w: px(2 * R0603.padCentre + R0603.pad[0] + 0.5), h: px(R0603.pad[1] + 0.5) };

  let status;
  if (!placed) status = 'Drag the chip onto its footprint.';
  else if (right) status = 'Pin 1 sits on pad 1: all 32 pins and the ground pad line up.';
  else status = `Pin 1 is on pad ${pin1Pad}: every pin lands on the wrong pad, supply and ground included. Click the chip to turn it.`;

  return (
    <FigureFrame
      title="Inside a footprint: more than copper pads"
      kind="interactive"
      hint="Click any part of the footprint to see what that layer is for, then drag the chip onto it. Click the chip to turn it until its dot meets the pin-1 mark."
      caption="A footprint is a stack of drawings, one per manufacturing step: copper pads, mask openings, paste openings for the stencil, silkscreen for people and a courtyard for spacing. It must match the part you buy, pitch and pin 1 included, which is why it belongs to the design."
      illustrative="drawn to scale at 40 px per mm from the chapter's QFN-32 (5 × 5 mm body, 0.5 mm pitch) and 0603 (1.6 × 0.8 mm body) dimensions; pad sizes, mask and paste margins and courtyard clearance are typical values, not a specific library's."
      description={`Top view of a QFN-32 land pattern for a 5 by 5 mm package with 0.5 mm pitch: 32 copper pads, eight per side, numbered counter-clockwise from pin 1 at the top of the left side, a large exposed pad in the centre that is soldered to ground, solder-mask openings slightly larger than the pads, paste openings (the centre pad's paste split into four windows), a silkscreen outline with a pin-1 dot, and a courtyard rectangle. Beside it, a 0603 resistor footprint: two pads either side of a 1.6 by 0.8 mm body. ${visible.copper ? '' : 'The copper layer is hidden. '}The loose chip is ${placed ? `on the footprint with its pin 1 on pad ${pin1Pad}` : 'off the footprint'}.`}
      controls={
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flexBasis: '100%' }} role="group" aria-label="Footprint layers">
            {LAYERS.map((l) => (
              <button
                key={l.id}
                type="button"
                className="fk-seg__btn"
                aria-pressed={visible[l.id]}
                onClick={() => setVisible((v) => ({ ...v, [l.id]: !v[l.id] }))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: visible[l.id] ? 1 : 0.55 }}
              >
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: l.colour, border: '1px solid #0004' }} />
                {visible[l.id] ? 'Hide' : 'Show'} {l.name.toLowerCase()}
              </button>
            ))}
          </div>
          <Readout label="Chip" value={placed ? (right ? 'pin 1 on pad 1' : `pin 1 on pad ${pin1Pad}`) : 'not placed'} tone={placed ? (right ? 'good' : 'bad') : undefined} />
          <Button onClick={() => setPart((o) => ({ ...o, x: FP.x, y: FP.y }))}>Place chip</Button>
          <Button onClick={() => setPart((o) => ({ ...o, turns: (o.turns + 1) % 4 }))}>Turn chip 90°</Button>
          <Button onClick={() => setPart({ x: PARK.x, y: PARK.y, turns: 1 })}>Reset</Button>
        </>
      }
    >
      <svg
        ref={svgRef}
        className="fk-svg"
        viewBox={`0 0 ${VW} ${VH}`}
        role="group"
        aria-label="QFN-32 and 0603 footprints, top view"
        style={{ maxWidth: 760, margin: '0 auto' }}
        onClick={() => setFocus(null)}
      >
        <rect x="0" y="0" width={VW} height={VH} fill={visible.mask ? MASK : materials.fr4.color} />
        <text x="14" y="24" fontSize="15" fontWeight="800" fill={SILK}>QFN-32, 5 × 5 mm, 0.5 mm pitch</text>
        <text x={R.x} y="48" textAnchor="middle" fontSize="15" fontWeight="800" fill={SILK}>0603 resistor</text>

        {/* copper */}
        <g {...layerProps('copper')} fill={COPPER}>
          {pads.map((p) => <rect key={p.pin} {...qPad(p)} rx="1" />)}
          <rect x={FP.x - px(ep / 2)} y={FP.y - px(ep / 2)} width={px(ep)} height={px(ep)} rx="2" />
          {rPads.map((r, i) => <rect key={i} {...r} rx="2" />)}
        </g>
        {/* mask openings */}
        <g {...layerProps('mask')} fill="none" stroke="#8fd1a5" strokeWidth="1.2">
          {pads.map((p) => <rect key={p.pin} {...qPad(p, QFN.maskMargin)} rx="1.5" />)}
          <rect x={FP.x - px(ep / 2 + QFN.maskMargin)} y={FP.y - px(ep / 2 + QFN.maskMargin)} width={px(ep + 2 * QFN.maskMargin)} height={px(ep + 2 * QFN.maskMargin)} rx="3" />
          {rPads.map((r, i) => <rect key={i} x={r.x - 2} y={r.y - 2} width={r.width + 4} height={r.height + 4} rx="3" />)}
        </g>
        {/* paste */}
        <g {...layerProps('paste')} fill={PASTE} fillOpacity="0.75">
          {pads.map((p) => <rect key={p.pin} {...qPad(p, -0.04)} />)}
          {epPaste.map((w, i) => <rect key={i} x={FP.x + px(w.x - w.s / 2)} y={FP.y + px(w.y - w.s / 2)} width={px(w.s)} height={px(w.s)} rx="2" />)}
          {rPads.map((r, i) => <rect key={i} x={r.x + 2} y={r.y + 2} width={r.width - 4} height={r.height - 4} />)}
        </g>
        {/* silkscreen */}
        <g {...layerProps('silk')} stroke={SILK} strokeWidth="2.4" fill="none">
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => (
            <path key={i} d={`M${FP.x + sx * silkHalf},${FP.y + sy * (silkHalf - corner)}L${FP.x + sx * silkHalf},${FP.y + sy * silkHalf}L${FP.x + sx * (silkHalf - corner)},${FP.y + sy * silkHalf}`} />
          ))}
          <circle cx={FP.x - px(ext.copper + 0.2)} cy={FP.y + px(pads[0].y) - 14} r="5" fill={SILK} stroke="none" />
          <line x1={R.x - px(0.3)} x2={R.x + px(0.3)} y1={R.y - px(0.6)} y2={R.y - px(0.6)} />
          <line x1={R.x - px(0.3)} x2={R.x + px(0.3)} y1={R.y + px(0.6)} y2={R.y + px(0.6)} />
          <text x={R.x} y={R.y + px(0.75) + 24} textAnchor="middle" fontSize="13" fill={SILK} stroke="none" fontWeight="700">R1</text>
        </g>
        {/* courtyard */}
        <g {...layerProps('courtyard')} fill="none" stroke={COURT} strokeWidth="1.5" strokeDasharray="5 3">
          <rect x={FP.x - px(ext.courtyard)} y={FP.y - px(ext.courtyard)} width={px(2 * ext.courtyard)} height={px(2 * ext.courtyard)} />
          <rect x={R.x - rCourt.w / 2} y={R.y - rCourt.h / 2} width={rCourt.w} height={rCourt.h} />
        </g>

        {/* dimensions and pin numbers */}
        <g fontSize="12" fill={SILK} pointerEvents="none">
          {[1, 8, 9, 16, 17, 24, 25, 32].map((n) => {
            const p = pads[n - 1];
            const d = ext.courtyard + 0.3;
            const lx = FP.x + px(p.side === 0 ? -d : p.side === 2 ? d : p.x);
            const ly = FP.y + px(p.side === 1 ? d : p.side === 3 ? -d : p.y) + 4;
            return <text key={n} x={lx} y={ly} textAnchor="middle" fontWeight={n === 1 ? 800 : 500}>{n === 1 ? 'pin 1' : n}</text>;
          })}
          {/* pitch dimension on the right side between pins 24 and 23 */}
          <g stroke={SILK} strokeWidth="1">
            <line x1={FP.x + px(ext.courtyard) + 8} x2={FP.x + px(ext.courtyard) + 8} y1={FP.y + px(pads[19].y)} y2={FP.y + px(pads[18].y)} />
            <line x1={FP.x + px(ext.copper)} x2={FP.x + px(ext.courtyard) + 12} y1={FP.y + px(pads[19].y)} y2={FP.y + px(pads[19].y)} strokeDasharray="2 2" />
            <line x1={FP.x + px(ext.copper)} x2={FP.x + px(ext.courtyard) + 12} y1={FP.y + px(pads[18].y)} y2={FP.y + px(pads[18].y)} strokeDasharray="2 2" />
          </g>
          <text x={FP.x + px(ext.courtyard) + 14} y={FP.y + px(pads[19].y) - 2} fontWeight="700">0.5 mm</text>
          <text x={FP.x + px(ext.courtyard) + 14} y={FP.y + px(pads[19].y) + 12} fontWeight="700">pitch</text>
          <text x={FP.x} y={FP.y + 4} textAnchor="middle" fontSize="12" fill={ui.ink} fontWeight="700" opacity={visible.copper && !placed ? 0.85 : 0}>exposed pad</text>
          <text x={FP.x} y={FP.y + 19} textAnchor="middle" fontSize="12" fill={ui.ink} opacity={visible.copper && !placed ? 0.85 : 0}>to ground</text>
          {/* 0603 body outline */}
          <rect x={R.x - px(R0603.body[0] / 2)} y={R.y - px(R0603.body[1] / 2)} width={px(R0603.body[0])} height={px(R0603.body[1])} fill="none" stroke={SILK} strokeDasharray="3 3" opacity="0.8" />
          <text x={R.x} y={R.y - px(0.75) - 20} textAnchor="middle">body 1.6 × 0.8 mm</text>
        </g>

        {/* the loose chip */}
        <g
          transform={`translate(${part.x} ${part.y}) rotate(${-90 * part.turns})`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          onClick={(e) => e.stopPropagation()}
          tabIndex={0}
          role="button"
          aria-label={`QFN-32 chip. ${status} Arrow keys move it, R or Enter turns it.`}
          className="fk-drag"
          style={{ cursor: 'grab', touchAction: 'none' }}
        >
          <rect x={-px(body / 2) - 6} y={-px(body / 2) - 6} width={px(body) + 12} height={px(body) + 12} rx="8" fill={ui.accent} opacity="0.18" className="fk-drag__halo" />
          <rect x={-px(body / 2)} y={-px(body / 2)} width={px(body)} height={px(body)} rx="3" fill="#26262a" opacity={placed ? 0.82 : 0.95} stroke={placed ? (right ? '#7fd39b' : '#ff6b6b') : ui.accent} strokeWidth="2.5" />
          {/* terminals visible at the body edge */}
          {pads.map((p) => {
            const tl = 0.4;
            const cx = p.side === 0 ? -body / 2 + tl / 2 : p.side === 2 ? body / 2 - tl / 2 : p.x;
            const cy = p.side === 1 ? body / 2 - tl / 2 : p.side === 3 ? -body / 2 + tl / 2 : p.y;
            const w = p.side % 2 === 0 ? tl : 0.24;
            const h = p.side % 2 === 0 ? 0.24 : tl;
            return <rect key={p.pin} x={px(cx - w / 2)} y={px(cy - h / 2)} width={px(w)} height={px(h)} fill="#c9ccd1" />;
          })}
          <circle cx={-px(body / 2) + 16} cy={-px(body / 2) + 16} r="6" fill="#d8d2c0" />
          <text x="0" y="-6" textAnchor="middle" fontSize="13" fill="#d8d2c0" fontWeight="700" transform={`rotate(${90 * part.turns})`}>chip</text>
          <text x="0" y="12" textAnchor="middle" fontSize="11" fill="#d8d2c0" transform={`rotate(${90 * part.turns})`} opacity={placed ? 0 : 1}>drag me</text>
        </g>

      </svg>
      <div aria-live="polite" style={{ padding: '8px 16px', fontSize: '0.92rem', lineHeight: 1.45, borderTop: '1px solid #dfc59a', background: '#fffaf0' }}>
        <p style={{ margin: 0, fontWeight: 700, color: placed ? (right ? ui.ok : ui.bad) : ui.ink }}>{status}</p>
        <p style={{ margin: '4px 0 0', color: focused ? ui.ink : ui.ink2 }}>
          {focused ? (
            <>
              <strong>{focused.name}.</strong> {focused.text}
            </>
          ) : (
            'Click a pad, an outline or the dashed box to see which layer it belongs to.'
          )}
        </p>
      </div>
    </FigureFrame>
  );
}
