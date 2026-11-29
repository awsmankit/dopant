import { useId } from 'react';
import { BOARD, LAYER_STYLE, MOUNTING_HOLES, MOUNT, PARTS, VIA, boardPads, boardTraces, boardVias, partPos, ratsnest } from './pcbModel.js';

// Draws the chapter's example board ("blink v1") layer by layer, in millimetres. The parent puts it in
// an <svg> and scales it. Layer colours follow the habit of layout tools: one colour per copper layer.

const FR4 = '#c9b27a';
const POUR_INSET = 0.5;
const POUR_GAP = 0.3;
const MASK_GROW = 0.05;

const pts = (p) => p.map((q) => `${q.x},${q.y}`).join(' ');

function PadShape({ p, grow = 0, ...rest }) {
  if (p.shape === 'round') return <circle cx={p.x} cy={p.y} r={p.w / 2 + grow} {...rest} />;
  return <rect x={p.x - p.w / 2 - grow} y={p.y - p.h / 2 - grow} width={p.w + 2 * grow} height={p.h + 2 * grow} rx={p.shape === 'square' ? 0 : 0.08} {...rest} />;
}

/**
 * show: which layers to draw ({ bottom, top, mask, silk, drill, outline }: booleans)
 * routed: draw traces, vias and the ground pour (false before routing)
 * pos: 'at', 'heap' or a map of part positions; variant: 'first' or 'fixed' routing
 * highlight: a net name to highlight; onPick({ layer, net, what }) when the learner clicks something
 */
export default function BoardArt({ show, routed = true, pos = 'at', variant = 'fixed', highlight = null, onPick, nets = false, parts = false, drcMark = null, base = true, drillColour = LAYER_STYLE.drill.colour }) {
  const uid = useId().replace(/:/g, '');
  const pads = boardPads(pos);
  const traces = routed ? boardTraces(variant) : [];
  const vias = routed ? boardVias(variant) : [];
  const J1 = pads.filter((p) => p.ref === 'J1');
  const dim = (net) => (highlight && net !== highlight ? 0.22 : 1);
  const pick = (layer, net, what) =>
    onPick
      ? {
          onClick: (e) => {
            e.stopPropagation();
            onPick({ layer, net, what });
          },
          style: { cursor: 'pointer' },
        }
      : {};

  return (
    <g>
      <defs>
        <mask id={`pour${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={BOARD.w} height={BOARD.h}>
          <rect x={POUR_INSET} y={POUR_INSET} width={BOARD.w - 2 * POUR_INSET} height={BOARD.h - 2 * POUR_INSET} rx="0.6" fill="#fff" />
          {MOUNTING_HOLES.map((h, i) => <circle key={i} cx={h.x} cy={h.y} r={MOUNT.drill / 2 + MOUNT.keepout} fill="#000" />)}
          {J1.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r={p.w / 2 + POUR_GAP} fill="#000" />)}
          {/* thermal relief: four spokes join the ground pin to the pour */}
          {J1.filter((p) => p.net === 'GND').map((p) => (
            <g key={p.id} fill="#fff">
              <rect x={p.x - 0.2} y={p.y - p.w / 2 - POUR_GAP - 0.05} width="0.4" height={p.w + 2 * POUR_GAP + 0.1} />
              <rect x={p.x - p.w / 2 - POUR_GAP - 0.05} y={p.y - 0.2} width={p.w + 2 * POUR_GAP + 0.1} height="0.4" />
            </g>
          ))}
        </mask>
        <mask id={`mask${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={BOARD.w} height={BOARD.h}>
          <rect width={BOARD.w} height={BOARD.h} fill="#fff" />
          {pads.map((p) => <PadShape key={p.id} p={p} grow={MASK_GROW} fill="#000" />)}
          {MOUNTING_HOLES.map((h, i) => <circle key={i} cx={h.x} cy={h.y} r={MOUNT.drill / 2} fill="#000" />)}
        </mask>
      </defs>

      {base && <rect width={BOARD.w} height={BOARD.h} rx="0.8" fill={FR4} {...pick('fr4', null, 'the bare FR-4 board: glass cloth and epoxy, an insulator')} />}

      {show.bottom && (
        <g fill={LAYER_STYLE.bottom.colour} opacity="0.75">
          {routed && (
            <rect x="0" y="0" width={BOARD.w} height={BOARD.h} mask={`url(#pour${uid})`} opacity={dim('GND')} {...pick('bottom', 'GND', 'the ground pour: a solid sheet of copper on the bottom layer')} />
          )}
          {pads.filter((p) => p.through).map((p) => <PadShape key={p.id} p={p} opacity={dim(p.net)} {...pick('bottom', p.net, `${p.ref} pin ${p.num}: a through-hole pad, on both copper layers`)} />)}
          {vias.map((v) => <circle key={v.id} cx={v.x} cy={v.y} r={VIA.r} opacity={dim(v.net)} {...pick('bottom', v.net, 'a via, arriving on the bottom layer')} />)}
        </g>
      )}

      {show.top && (
        <g fill={LAYER_STYLE.top.colour}>
          {traces.map((t, i) => (
            <polyline key={i} points={pts(t.pts)} fill="none" stroke={LAYER_STYLE.top.colour} strokeWidth={t.w} strokeLinecap="round" strokeLinejoin="round" opacity={dim(t.net)} {...pick('top', t.net, `a ${t.w} mm trace`)} />
          ))}
          {pads.map((p) => <PadShape key={p.id} p={p} opacity={dim(p.net)} {...pick('top', p.net, `${p.ref} pin ${p.num}${p.net ? '' : ' (not connected)'}`)} />)}
          {vias.map((v) => <circle key={v.id} cx={v.x} cy={v.y} r={VIA.r} opacity={dim(v.net)} {...pick('top', v.net, 'a via: a plated hole down to the bottom layer')} />)}
        </g>
      )}

      {show.mask && (
        <rect width={BOARD.w} height={BOARD.h} rx="0.8" fill={LAYER_STYLE.mask.colour} opacity="0.8" mask={`url(#mask${uid})`} {...pick('mask', null, 'solder mask, with openings only over the pads')} />
      )}

      {nets && <Ratsnest pos={pos} />}

      {parts && <Bodies pos={pos} />}

      {show.silk && <Silk pos={pos} pick={pick} />}

      {show.drill && (
        <g fill={drillColour}>
          {pads.filter((p) => p.drill).map((p) => <circle key={p.id} cx={p.x} cy={p.y} r={p.drill / 2} {...pick('drill', null, `a ${p.drill} mm plated hole for ${p.ref}'s pin`)} />)}
          {vias.map((v) => <circle key={v.id} cx={v.x} cy={v.y} r={VIA.drill / 2} {...pick('drill', null, `a ${VIA.drill} mm via hole`)} />)}
          {MOUNTING_HOLES.map((h, i) => <circle key={i} cx={h.x} cy={h.y} r={MOUNT.drill / 2} {...pick('drill', null, `a ${MOUNT.drill} mm mounting hole, not plated`)} />)}
        </g>
      )}

      {show.outline && (
        <rect x="0" y="0" width={BOARD.w} height={BOARD.h} rx="0.8" fill="none" stroke={LAYER_STYLE.outline.colour} strokeWidth="0.25" {...pick('outline', null, 'the board outline, where the board is cut out')} />
      )}

      {highlight && (
        <g fill="none" stroke="#fff" strokeWidth="0.14" pointerEvents="none">
          {show.top && pads.filter((p) => p.net === highlight).map((p) => <PadShape key={p.id} p={p} />)}
          {(show.top || show.bottom) && vias.filter((v) => v.net === highlight).map((v) => <circle key={v.id} cx={v.x} cy={v.y} r={VIA.r} />)}
        </g>
      )}

      {drcMark && (
        <g pointerEvents="none">
          <circle cx={drcMark.x} cy={drcMark.y} r="1.3" fill="none" stroke="#b50f27" strokeWidth="0.3" />
          <path d={`M${drcMark.x + 0.92} ${drcMark.y - 0.92} l1.6 -1.6`} stroke="#b50f27" strokeWidth="0.3" />
        </g>
      )}
    </g>
  );
}

function Ratsnest({ pos }) {
  return (
    <g stroke="#2e1f14" strokeWidth="0.12" strokeDasharray="0.5 0.35" pointerEvents="none">
      {ratsnest(pos).map((l, i) => <line key={i} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} />)}
    </g>
  );
}

const BODY = { J1: '#3a3a3e', U1: '#2b2b2e', C1: '#c8a46a', R1: '#2b2b2e', D1: '#e8e2d0' };

function Bodies({ pos }) {
  return (
    <g pointerEvents="none">
      {PARTS.map((p) => {
        const c = partPos(p, pos);
        const w = p.ref === 'U1' ? p.body.w : p.ref === 'J1' ? p.body.w : 2.0;
        const h = p.ref === 'U1' ? p.body.h : p.ref === 'J1' ? p.body.h : 1.25;
        return (
          <g key={p.ref}>
            <rect x={c.x - w / 2} y={c.y - h / 2} width={w} height={h} rx="0.2" fill={BODY[p.ref]} />
            {p.ref === 'D1' && <rect x={c.x - 0.55} y={c.y - 0.4} width="1.1" height="0.8" rx="0.3" fill="#e0322b" opacity="0.85" />}
            {p.ref === 'U1' && <circle cx={c.x - 1.3} cy={c.y - 1.9} r="0.28" fill="#6a6a70" />}
            {p.ref === 'J1' && p.pads.map((pad) => <rect key={pad.num} x={c.x + pad.dx - 0.32} y={c.y + pad.dy - 0.32} width="0.64" height="0.64" fill="#d8b04c" />)}
          </g>
        );
      })}
    </g>
  );
}

function Silk({ pos, pick }) {
  const SILK = LAYER_STYLE.silk.colour;
  return (
    <g stroke={SILK} strokeWidth="0.15" fill="none" {...pick('silk', null, 'silkscreen: ink printed on the mask for people')}>
      {PARTS.map((p) => {
        const c = partPos(p, pos);
        const bw = p.body.w;
        const bh = p.body.h;
        return (
          <g key={p.ref}>
            {p.ref === 'U1' ? (
              <>
                <line x1={c.x - bw / 2} y1={c.y - bh / 2} x2={c.x + bw / 2} y2={c.y - bh / 2} />
                <line x1={c.x - bw / 2} y1={c.y + bh / 2} x2={c.x + bw / 2} y2={c.y + bh / 2} />
              </>
            ) : p.ref === 'J1' ? (
              <rect x={c.x - bw / 2} y={c.y - bh / 2} width={bw} height={bh} />
            ) : (
              <>
                <line x1={c.x - 0.4} y1={c.y - bh / 2} x2={c.x + 0.4} y2={c.y - bh / 2} />
                <line x1={c.x - 0.4} y1={c.y + bh / 2} x2={c.x + 0.4} y2={c.y + bh / 2} />
              </>
            )}
            {p.pin1 && <circle cx={c.x + p.pin1.dx} cy={c.y + p.pin1.dy} r="0.25" fill={SILK} stroke="none" />}
            {p.cathodeBar && <line x1={c.x + bw / 2 + 0.1} y1={c.y - bh / 2} x2={c.x + bw / 2 + 0.1} y2={c.y + bh / 2} strokeWidth="0.3" />}
            <text x={c.x + p.label.dx} y={c.y + p.label.dy + 0.4} fontSize="1.15" fontWeight="700" textAnchor="middle" fill={SILK} stroke="none" fontFamily="var(--mono, monospace)">{p.ref}</text>
          </g>
        );
      })}
      {pos === 'at' && (
        <g fill={SILK} stroke="none" fontFamily="var(--mono, monospace)">
          <text x="5.3" y="9.15" fontSize="0.9">+5V</text>
          <text x="5.3" y="11.65" fontSize="0.9">GND</text>
          <text x={BOARD.w / 2} y="18.2" fontSize="1.1" textAnchor="middle" fontWeight="700">{BOARD.title}</text>
        </g>
      )}
    </g>
  );
}
