import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { svgPoint } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { JOBS, placementOk, score, UART_WIRES } from './piModel.js';

// A Raspberry Pi and a microcontroller joined by a UART link, with nine job cards to sort. Drag a card
// onto the board that should do it (or focus it and press Enter to cycle Pi → microcontroller → back);
// the card turns green or red and the panel says why.

const CW = 196;
const CH = 28;
const GAP = 34;
const CYCLE = [null, 'pi', 'mcu'];

function layout(narrow) {
  if (narrow) {
    const boardY = 92;
    const boardH = 44 + JOBS.length * GAP;
    const trayY = boardY + boardH + 40;
    return {
      W: 420,
      H: trayY + Math.ceil(JOBS.length / 2) * GAP + 10,
      pi: { x: 4, y: boardY, w: 204, h: boardH },
      mcu: { x: 212, y: boardY, w: 204, h: boardH },
      tray: (i) => ({ x: 4 + (i % 2) * 208 + 4, y: trayY + Math.floor(i / 2) * GAP }),
      trayLabel: { x: 210, y: trayY - 14 },
    };
  }
  const boardY = 78;
  const boardH = 44 + JOBS.length * GAP;
  return {
    W: 700,
    H: boardY + boardH + 8,
    pi: { x: 6, y: boardY, w: 220, h: boardH },
    mcu: { x: 474, y: boardY, w: 220, h: boardH },
    tray: (i) => ({ x: 252, y: boardY + 44 + i * GAP }),
    trayLabel: { x: 350, y: boardY + 26 },
  };
}

const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

function Board({ b, title, sub, pi, dashed }) {
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill={pi ? '#e3efe6' : '#e4ebf6'} stroke={pi ? '#1d6b45' : ui.blue} strokeWidth="2.5" strokeDasharray={dashed ? '7 5' : undefined} />
      <text x={b.x + b.w / 2} y={b.y + 18} textAnchor="middle" fontSize="13.5" fontWeight="800" fill={ui.ink}>{title}</text>
      <text x={b.x + b.w / 2} y={b.y + 34} textAnchor="middle" fontSize="11" fill={ui.ink2}>{sub}</text>
    </g>
  );
}

export default function PiJobSplit() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const L = layout(narrow);
  const [placed, setPlaced] = useState({});
  const [drag, setDrag] = useState(null); // { id, dx, dy, x, y }
  const [last, setLast] = useState(null);
  const dragRef = useRef(null);

  const sc = score(placed);
  const lists = { pi: JOBS.filter((j) => placed[j.id] === 'pi'), mcu: JOBS.filter((j) => placed[j.id] === 'mcu') };
  const homeOf = (j, i) => {
    const w = placed[j.id];
    if (w) {
      const b = L[w];
      const k = lists[w].indexOf(j);
      return { x: b.x + (b.w - CW) / 2, y: b.y + 44 + k * GAP };
    }
    return L.tray(i);
  };
  const place = (id, where) => {
    setPlaced((p) => ({ ...p, [id]: where }));
    setLast(where ? id : null);
  };

  const down = (e, j, pos) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    const d = { id: j.id, dx: p.x - pos.x, dy: p.y - pos.y, x: pos.x, y: pos.y, moved: false };
    dragRef.current = d;
    setDrag(d);
  };
  const move = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    const nd = { ...d, x: p.x - d.dx, y: p.y - d.dy, moved: true, px: p.x, py: p.y };
    dragRef.current = nd;
    setDrag(nd);
  };
  const up = (j) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) {
      const i = CYCLE.indexOf(placed[j.id] ?? null);
      place(j.id, CYCLE[(i + 1) % CYCLE.length]);
      return;
    }
    const c = { x: d.px, y: d.py };
    place(j.id, inside(c, L.pi) ? 'pi' : inside(c, L.mcu) ? 'mcu' : null);
  };

  const lastJob = JOBS.find((j) => j.id === last);
  const lastOk = lastJob && placementOk(lastJob.id, placed[lastJob.id]);

  // UART wires between the two boards
  const wireY = [22, 44, 66];
  const wx0 = L.pi.x + L.pi.w;
  const wx1 = L.mcu.x;

  return (
    <FigureFrame
      title="Which board gets which job"
      kind="interactive"
      hint="Drag each job card onto the Pi or the microcontroller (or click it, or press Enter on it, to cycle where it goes)."
      caption="The Pi takes jobs that need memory, Linux and a network. Jobs that need exact timing or months on a battery go to a microcontroller. Three UART wires let the Pi send it commands."
      description={`A Raspberry Pi and a microcontroller board joined by UART: ${UART_WIRES.map((w) => `Pi ${w.pi} to ${w.mcu}`).join(', ')}. Nine job cards to sort. ${sc.placed} placed, ${sc.right} placed well.${lastJob ? ` Last: ${lastJob.label} on the ${placed[lastJob.id] === 'pi' ? 'Pi' : 'microcontroller'}: ${lastJob.why}` : ''}`}
      controls={<Button onClick={() => { setPlaced({}); setLast(null); }}>Reset</Button>}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="A Raspberry Pi and a microcontroller with job cards to sort" style={{ userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'none' }}>
        {/* UART link */}
        {narrow ? (
          <g>
            <text x={L.W / 2} y={16} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink}>UART link: three wires</text>
            <text x={L.W / 2} y={34} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>Pi pin 8 (TX) → RX · Pi pin 10 (RX) ← TX</text>
            <text x={L.W / 2} y={50} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>Pi pin 6 (GND) — GND</text>
          </g>
        ) : (
          UART_WIRES.map((w, i) => {
            const a = wx0 - 30 - (2 - i) * 22;
            const b = wx1 + 30 + (2 - i) * 22;
            return (
              <g key={w.pi}>
                <path d={`M${a},${L.pi.y} L${a},${wireY[i]} L${b},${wireY[i]} L${b},${L.mcu.y}`} fill="none" stroke={i === 2 ? '#2b2b2e' : i === 0 ? ui.accent : ui.blue} strokeWidth="3" strokeLinejoin="round" />
                <text x={a + 6} y={wireY[i] - 5} fontSize="11.5" fill={ui.ink}>{`Pi ${w.pi}`}</text>
                <text x={b - 6} y={wireY[i] - 5} textAnchor="end" fontSize="11.5" fill={ui.ink}>{w.mcu}</text>
                <text x={(a + b) / 2} y={wireY[i] - 5} textAnchor="middle" fontSize="11" fill={ui.ink2}>{w.note}</text>
              </g>
            );
          })
        )}
        <Board b={L.pi} pi dashed={!!drag} title="Raspberry Pi" sub="Linux, gigabytes of memory" />
        <Board b={L.mcu} dashed={!!drag} title="Pico or Arduino" sub="timers, interrupts, tiny power" />
        <text x={L.trayLabel.x} y={L.trayLabel.y} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink2}>jobs to place</text>

        {JOBS.map((j, i) => {
          const home = homeOf(j, i);
          const dragging = drag?.id === j.id;
          const pos = dragging ? { x: drag.x, y: drag.y } : home;
          const w = placed[j.id];
          const ok = w ? placementOk(j.id, w) : null;
          const border = ok === null ? '#c9b48e' : ok ? ui.ok : ui.bad;
          return (
            <g
              key={j.id}
              transform={`translate(${pos.x} ${pos.y})`}
              role="button"
              tabIndex={0}
              aria-label={`${j.label}: ${w ? `on the ${w === 'pi' ? 'Pi' : 'microcontroller'}, ${ok ? 'a good choice' : 'a poor choice'}` : 'not placed'}. Press Enter to move it.`}
              onPointerDown={(e) => down(e, j, pos)}
              onPointerMove={move}
              onPointerUp={() => up(j)}
              onPointerCancel={() => { dragRef.current = null; setDrag(null); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const k = CYCLE.indexOf(w ?? null);
                  place(j.id, CYCLE[(k + 1) % CYCLE.length]);
                }
              }}
              style={{ cursor: dragging ? 'grabbing' : 'grab' }}
              className="pi-job"
            >
              <rect width={CW} height={CH} rx="6" fill="#fffaf0" stroke={j.id === last ? ui.accent : border} strokeWidth={ok === null ? 1.5 : 3} />
              <text x={10} y={19} fontSize="12.5" fontWeight="600" fill={ui.ink}>{j.label}</text>
              {ok !== null && <text x={CW - 10} y={19} textAnchor="end" fontSize="14" fontWeight="800" fill={border}>{ok ? '✓' : '✗'}</text>}
            </g>
          );
        })}
      </svg>
      <style>{'.pi-job:focus-visible rect{stroke:#d9621f;stroke-width:3.5}'}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', margin: '6px 12px 0' }}>
        <Readout label="Placed" value={`${sc.placed} of ${JOBS.length}`} />
        <Readout label="Good choices" value={`${sc.right} of ${sc.placed}`} tone={sc.placed && sc.right === sc.placed ? 'good' : undefined} />
      </div>
      <div className={`fk-panel${lastJob ? (lastOk ? ' fk-panel--ok' : ' fk-panel--bad') : ''}`} aria-live="polite">
        {lastJob ? (
          <>
            <p className="fk-panel__title">{lastJob.label}: {lastOk ? (lastJob.best === 'either' ? 'fine on either board' : 'good choice') : 'better on the other board'}</p>
            <p>{lastJob.why}</p>
          </>
        ) : (
          <p>Place a card to see why it belongs where it does.</p>
        )}
      </div>
    </FigureFrame>
  );
}
