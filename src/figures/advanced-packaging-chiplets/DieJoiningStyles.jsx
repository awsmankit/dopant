import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui, materials as mat } from '../kit/theme.js';
import { STYLES, styleDensity } from './packagingModel.js';
import { useNarrow } from './useNarrow.js';

// Two dies, three ways to join them, in cross-section. Drag die B onto die A to stack them (3D); drag it
// back beside A for 2.5D, and click the silicon under the dies to swap a full interposer for a bridge.

const W = 440;
const H = 222;
const SUB = { x: 20, y: 174, w: 400, h: 32 };
const INT = { x: 50, y: 142, w: 340, h: 24 };
const DIE_W = 130;
const DIE_H = 50;
const A_X = 70;
const B_SIDE_X = 240;
const fmt = (v) => Math.round(v).toLocaleString('en-US');

function layout(style) {
  const baseTop = style === 'interposer' ? INT.y : SUB.y;
  const dieY = baseTop - 6 - DIE_H;
  const a = { x: A_X, y: dieY };
  const b = style === 'stack' ? { x: A_X, y: dieY - 4 - DIE_H } : { x: B_SIDE_X, y: dieY };
  return { a, b, dieY };
}

function Bumps({ x0, x1, y, r, step, fill = mat.solder.color }) {
  const out = [];
  for (let x = x0 + step / 2; x < x1; x += step) out.push(<circle key={x} cx={x} cy={y} r={r} fill={fill} stroke="#8a8f96" strokeWidth="0.6" />);
  return out;
}

export default function DieJoiningStyles() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const k = narrow ? 1.3 : 1; // larger text on phones
  const reduced = useReducedMotion();
  const [style, setStyle] = useState('interposer');
  const [lastFlat, setLastFlat] = useState('interposer');
  const [drag, setDrag] = useState(null); // die B position while it is being dragged
  const dragging = useRef(null);

  const choose = (s) => {
    setStyle(s);
    if (s !== 'stack') setLastFlat(s);
  };
  const { a, b, dieY } = layout(style);
  const bPos = drag ?? b;
  const info = STYLES[style];
  const [lo, hi] = styleDensity(style);

  const onDown = (e) => {
    e.preventDefault();
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    dragging.current = { dx: p.x - b.x, dy: p.y - b.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging.current) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    setDrag({ x: Math.max(10, Math.min(W - DIE_W - 10, p.x - dragging.current.dx)), y: Math.max(4, Math.min(SUB.y - DIE_H, p.y - dragging.current.dy)) });
  };
  const onUp = (e) => {
    if (!dragging.current) return;
    dragging.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (drag) {
      const overA = drag.x + DIE_W / 2 < a.x + DIE_W + 30;
      choose(overA ? 'stack' : lastFlat);
    }
    setDrag(null);
  };
  const toggleStack = () => choose(style === 'stack' ? lastFlat : 'stack');
  const toggleBase = () => style !== 'stack' && choose(style === 'interposer' ? 'bridge' : 'interposer');
  const keyAct = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
  const move = drag || reduced ? 'none' : 'transform 0.45s ease';

  return (
    <FigureFrame
      title="Side by side or stacked"
      kind="interactive"
      hint="Drag die B on top of die A to stack them, then drag it back. Click the grey silicon under the dies to swap the interposer for a bridge."
      caption="2.5D keeps the dies side by side and joins them through fine silicon wiring underneath: a whole interposer, or just a small bridge under their facing edges. 3D bonds one die straight onto the other, so the wires between them shrink from millimetres to micrometres and the connections get about a hundred times denser."
      illustrative="not to scale: real dies are tens of times wider than they are thick, and real bumps are far more numerous. Pitches are the ranges the chapter quotes."
      description={`Cross-section of two dies on an organic package substrate, joined as a ${info.name}: ${info.between}. Joints: ${info.joint} at ${info.pitch[0]} to ${info.pitch[1]} µm pitch, ${fmt(lo)} to ${fmt(hi)} connections per mm². Distance between the dies: ${info.gap}.`}
      controls={<Segmented label="Join the dies with" value={style} options={Object.entries(STYLES).map(([k, s]) => ({ value: k, label: s.short }))} onChange={choose} />}
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 640, margin: '0 auto' }} viewBox={narrow ? `20 0 400 ${H}` : `0 0 ${W} ${H}`} role="group" aria-label={`Two dies joined as a ${info.name}`}>
        {/* package substrate and its balls */}
        <rect {...SUB} width={SUB.w} height={SUB.h} rx="3" fill="#8a6a45" />
        <Bumps x0={SUB.x} x1={SUB.x + SUB.w} y={SUB.y + SUB.h + 6} r={5.5} step={26} />
        <text x={SUB.x + 8} y={SUB.y + 20} fontSize={12 * k} fill="#fff8ea">organic substrate</text>

        {style === 'interposer' && (
          <g role="button" tabIndex={0} aria-label="Silicon interposer. Press Enter to swap it for a bridge." onClick={toggleBase} onKeyDown={keyAct(toggleBase)} style={{ cursor: 'pointer' }}>
            <Bumps x0={INT.x} x1={INT.x + INT.w} y={INT.y + INT.h + 4} r={3.6} step={13} />
            <rect x={INT.x} y={INT.y} width={INT.w} height={INT.h} fill={mat.silicon.color} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 3" />
            <rect x={INT.x} y={INT.y} width={INT.w} height={7} fill="#cfd8e0" />
            {[0, 1, 2].map((i) => (
              <line key={i} x1={a.x + DIE_W - 18 + i * 5} x2={B_SIDE_X + 18 - i * 5 + 10} y1={INT.y + 2 + i * 2} y2={INT.y + 2 + i * 2} stroke={mat.copper.color} strokeWidth="1.4" />
            ))}
            {Array.from({ length: 11 }, (_, i) => INT.x + 15 + i * 31).map((x) => (
              <line key={x} x1={x} x2={x} y1={INT.y + 7} y2={INT.y + INT.h} stroke={mat.copper.color} strokeWidth="2" />
            ))}
            <text x={INT.x + INT.w - 6} y={INT.y + 19} textAnchor="end" fontSize={11.5 * k} fill="#fff">interposer</text>
          </g>
        )}
        {style === 'bridge' && (
          <g role="button" tabIndex={0} aria-label="Embedded silicon bridge. Press Enter to swap it for a full interposer." onClick={toggleBase} onKeyDown={keyAct(toggleBase)} style={{ cursor: 'pointer' }}>
            <rect x={a.x + DIE_W - 28} y={SUB.y + 2} width={B_SIDE_X - a.x - DIE_W + 56} height={11} fill={mat.silicon.color} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 3" />
            {[0, 1].map((i) => (
              <line key={i} x1={a.x + DIE_W - 20} x2={B_SIDE_X + 20} y1={SUB.y + 5 + i * 4} y2={SUB.y + 5 + i * 4} stroke={mat.copper.color} strokeWidth="1.4" />
            ))}
            <text x={(a.x + DIE_W + B_SIDE_X) / 2} y={SUB.y + 27} textAnchor="middle" fontSize={11.5 * k} fill="#fff8ea">bridge</text>
          </g>
        )}

        {/* joints under die A (and under B when side by side) */}
        {style === 'interposer' && (
          <>
            <Bumps x0={a.x} x1={a.x + DIE_W} y={dieY + DIE_H + 3} r={2.2} step={7} />
            <Bumps x0={B_SIDE_X} x1={B_SIDE_X + DIE_W} y={dieY + DIE_H + 3} r={2.2} step={7} />
          </>
        )}
        {style === 'bridge' && (
          <>
            <Bumps x0={a.x} x1={a.x + DIE_W - 30} y={dieY + DIE_H + 3} r={3.6} step={13} />
            <Bumps x0={a.x + DIE_W - 28} x1={a.x + DIE_W} y={dieY + DIE_H + 3} r={2.2} step={7} />
            <Bumps x0={B_SIDE_X} x1={B_SIDE_X + 28} y={dieY + DIE_H + 3} r={2.2} step={7} />
            <Bumps x0={B_SIDE_X + 30} x1={B_SIDE_X + DIE_W} y={dieY + DIE_H + 3} r={3.6} step={13} />
          </>
        )}
        {style === 'stack' && <Bumps x0={a.x} x1={a.x + DIE_W} y={dieY + DIE_H + 3} r={3.6} step={13} />}

        {/* die A */}
        <g style={{ transform: `translate(${a.x}px, ${a.y}px)`, transition: reduced ? 'none' : 'transform 0.45s ease' }}>
          <rect width={DIE_W} height={DIE_H} rx="2" fill={mat.silicon.color} />
          <rect y={DIE_H - 6} width={DIE_W} height={6} fill={ui.blue} opacity="0.75" />
          {style === 'stack' && [18, 40, 90, 112].map((x) => <rect key={x} x={x} y={0} width={3} height={DIE_H - 6} fill={mat.copper.color} />)}
          <text x={DIE_W / 2} y={DIE_H / 2 + 2} textAnchor="middle" fontSize={13 * k} fontWeight="700" fill="#fff">die A</text>
        </g>

        {/* hybrid bond line */}
        {style === 'stack' && !drag && (
          <g>
            <rect x={a.x} y={a.y - 4} width={DIE_W} height={4} fill="#dfe9f2" />
            {Array.from({ length: 26 }, (_, i) => a.x + 2.5 + i * 5).map((x) => (
              <rect key={x} x={x} y={a.y - 4} width={2.4} height={4} fill={mat.copper.color} />
            ))}
          </g>
        )}

        {/* die B: draggable */}
        <g
          role="button"
          tabIndex={0}
          aria-label={style === 'stack' ? 'Die B, stacked on die A. Press Enter to put it back beside die A.' : 'Die B, beside die A. Press Enter to stack it on die A.'}
          className="fk-drag"
          style={{ transform: `translate(${bPos.x}px, ${bPos.y}px)`, transition: move, cursor: drag ? 'grabbing' : 'grab', touchAction: 'none' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={keyAct(toggleStack)}
        >
          <rect width={DIE_W} height={DIE_H} rx="2" fill="#7f8ea6" stroke={ui.accent} strokeWidth="2" />
          <rect y={DIE_H - 6} width={DIE_W} height={6} fill={ui.blue} opacity="0.75" />
          <text x={DIE_W / 2} y={DIE_H / 2 + 2} textAnchor="middle" fontSize={13 * k} fontWeight="700" fill="#fff">die B</text>
          {[0, 1, 2].map((r) => [0, 1].map((c) => <circle key={`${r}${c}`} cx={DIE_W - 14 + c * 6} cy={9 + r * 6} r="1.6" fill="#fff" />))}
        </g>

        {/* the wire between the dies */}
        <text x={W / 2} y={18} textAnchor="middle" fontSize={13 * k} fontWeight="700" fill={ui.ink}>{info.name}</text>
        <text x={W / 2} y={narrow ? 40 : 35} textAnchor="middle" fontSize={12 * k} fill={ui.ink2}>
          {info.joint}, {info.pitch[0]} to {info.pitch[1]} µm apart
        </text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{info.short}: {fmt(lo)} to {fmt(hi)} connections per mm²</p>
        <p>The dies sit {info.between}.</p>
        <p className="fk-panel__meta">Between the dies: {info.gap}.{style === 'stack' ? ' Heat from die A now has to pass through die B.' : ''}</p>
      </div>
    </FigureFrame>
  );
}
