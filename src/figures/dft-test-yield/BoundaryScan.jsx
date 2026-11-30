import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { levelColor } from '../logic/circuitGeom.js';
import { extestCapture } from './dftModel.js';
import { useNarrow } from './useNarrow.js';

// Two chips on a board joined by four traces. Each pin has a boundary-scan cell between the chip's logic
// and the pin, and all the cells form one chain from TDI to TDO. Under EXTEST, U1's cells drive a
// pattern onto the traces and U2's cells capture what arrives.

const H = 310;
const NETS = 4;
const ROW = (i) => 96 + i * 46;
const CELL = 26;
// A wide drawing and a compact one for phones, so the labels stay readable.
function geometry(narrow) {
  const W = narrow ? 340 : 520;
  const U1 = narrow ? { x: 10, y: 62, w: 86, h: 200 } : { x: 30, y: 62, w: 130, h: 200 };
  const U2 = narrow ? { x: 244, y: 62, w: 86, h: 200 } : { x: 360, y: 62, w: 130, h: 200 };
  return { W, U1, U2, C1X: U1.x + U1.w - CELL - 8, C2X: U2.x + 8, MID: (U1.x + U1.w + U2.x) / 2 };
}
const FAULT_CYCLE = [null, 'open', 'short'];

function clickable(onActivate) {
  return {
    className: 'lg-click',
    role: 'button',
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    },
  };
}

export default function BoundaryScan() {
  const [wrapRef, narrow] = useNarrow();
  const { W, U1, U2, C1X, C2X, MID } = geometry(narrow);
  const [drive, setDrive] = useState([1, 0, 1, 0]);
  const [faults, setFaults] = useState([null, 'open', null, null]);
  const got = extestCapture(drive, faults);
  const bad = got.map((g, i) => g !== drive[i]);
  const found = bad.some(Boolean);
  const anyFault = faults.some(Boolean);

  const setFault = (i) =>
    setFaults((f) => {
      const n = [...f];
      let next = FAULT_CYCLE[(FAULT_CYCLE.indexOf(f[i]) + 1) % FAULT_CYCLE.length];
      if (next === 'short' && i === NETS - 1) next = null; // the last trace has no lower neighbour
      n[i] = next;
      return n;
    });

  const verdict = !anyFault
    ? found
      ? 'Mismatch.'
      : 'Every bit arrived as sent: these four joints are good.'
    : found
      ? `Found it: ${bad.map((b, i) => (b ? `net ${i + 1}` : null)).filter(Boolean).join(' and ')} arrived wrong, so the joint or trace there is faulty. No probe touched the board.`
      : 'The board has a fault, but this pattern hides it (an open pin floats to 1 here, and shorted nets that carry the same bit look fine). Change the bits U1 drives.';

  return (
    <FigureFrame
      title="Boundary scan tests the solder joints you cannot reach"
      kind="interactive"
      hint="Click a trace to break it (open) or short it to the next one. Then click U1's cells to change the pattern and see what U2 captures."
      caption="JTAG shifts a pattern into U1's boundary cells through TDI, U1's pins drive it onto the board, U2's cells capture what arrives, and the result shifts out of TDO. A difference points to a bad joint or trace. One all-ones pattern can hide a fault, so testers use several."
      illustrative="an open input reads 1 (as if pulled up) and a short acts as an AND of the two drivers; real boards differ, so test patterns are chosen to catch both."
      description={`U1 drives ${drive.join(' ')} on nets 1 to 4. Faults: ${faults.map((f, i) => `net ${i + 1} ${f ?? 'good'}`).join(', ')}. U2 captures ${got.join(' ')}. ${verdict}`}
      controls={
        <>
          <Readout label="U1 drives" value={drive.join(' ')} />
          <Readout label="U2 captures" value={got.join(' ')} tone={found ? 'bad' : 'good'} />
          <Button onClick={() => setDrive([1, 0, 1, 0])}>1010</Button>
          <Button onClick={() => setDrive([0, 1, 0, 1])}>0101</Button>
          <Button onClick={() => setDrive([0, 0, 0, 0])}>all 0</Button>
          <Button onClick={() => setFaults([null, null, null, null])}>Mend the board</Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two chips joined by four board traces, with boundary-scan cells at every pin">
        <KitStyle />
        <rect x="4" y="40" width={W - 8} height={H - 48} rx="12" fill="#e8f0e0" stroke="#9fb894" />
        <text x="14" y="58" fontSize="12.5" fill={ui.ink2}>circuit board</text>

        {[U1, U2].map((u, k) => (
          <g key={k}>
            <rect x={u.x} y={u.y} width={u.w} height={u.h} rx="8" fill="#3b3330" />
            <text x={u.x + (k ? u.w - 12 : 12)} y={u.y + 22} textAnchor={k ? 'end' : 'start'} fontSize="15" fontWeight="800" fill="#fff">U{k + 1}</text>
            <text x={u.x + (k ? u.w - 12 : 12)} y={u.y + u.h / 2 + 4} textAnchor={k ? 'end' : 'start'} fontSize="12.5" fill="#e8dccb">chip</text>
            <text x={u.x + (k ? u.w - 12 : 12)} y={u.y + u.h / 2 + 20} textAnchor={k ? 'end' : 'start'} fontSize="12.5" fill="#e8dccb">logic</text>
          </g>
        ))}

        {/* the scan chain path TDI -> U1 cells -> U2 cells -> TDO */}
        <path
          d={`M14,24 H${C1X + CELL / 2} V276 H${C2X + CELL / 2} V24 H${W - 14}`}
          fill="none"
          stroke={ui.accent}
          strokeWidth="1.6"
          strokeDasharray="5 4"
          opacity="0.8"
        />
        <text x="14" y="18" fontSize="13" fontWeight="800" fill={ui.accent}>TDI</text>
        <text x={W - 14} y="18" textAnchor="end" fontSize="13" fontWeight="800" fill={ui.accent}>TDO</text>
        <text x={W / 2} y="18" textAnchor="middle" fontSize="12.5" fill={ui.ink2}>{narrow ? 'scan chain (plus TCK, TMS)' : 'scan chain through every boundary cell (also TCK, TMS)'}</text>

        {Array.from({ length: NETS }, (_, i) => {
          const y = ROW(i);
          const f = faults[i];
          const x1 = U1.x + U1.w;
          const x2 = U2.x;
          const col = levelColor(f === 'open' ? drive[i] : got[i]);
          return (
            <g key={i}>
              {/* trace */}
              {f === 'open' ? (
                <>
                  <line x1={x1} x2={MID - 10} y1={y} y2={y} stroke={levelColor(drive[i])} strokeWidth="4" />
                  <line x1={MID + 10} x2={x2} y1={y} y2={y} stroke={signal.highZ} strokeWidth="4" opacity="0.6" />
                  <path d={`M${MID - 12},${y - 9} l6,18 M${MID + 6},${y - 9} l6,18`} stroke={ui.bad} strokeWidth="2.5" />
                </>
              ) : (
                <line x1={x1} x2={x2} y1={y} y2={y} stroke={col} strokeWidth="4" />
              )}
              {f === 'short' && <rect x={MID - 7} y={y} width="14" height="46" rx="4" fill={ui.bad} opacity="0.85" />}
              <g {...clickable(() => setFault(i))} aria-label={`Net ${i + 1}: ${f ?? 'good'}. Click to change.`}>
                <rect x={MID - 52} y={y - 14} width="104" height="28" fill="transparent" />
                <rect className="lg-click__hover" x={MID - 52} y={y - 14} width="104" height="28" rx="6" fill={ui.accent} opacity="0" />
                <rect className="lg-click__focus" x={MID - 52} y={y - 14} width="104" height="28" rx="6" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              </g>
              <text x={MID} y={y - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill={f ? ui.bad : ui.ink2} style={{ pointerEvents: 'none' }}>
                {f === 'open' ? 'open joint' : f === 'short' ? `short to net ${i + 2}` : `net ${i + 1}`}
              </text>

              {/* U1 boundary cell: drives */}
              <g {...clickable(() => setDrive((d) => d.map((b, j) => (j === i ? 1 - b : b))))} aria-label={`U1 boundary cell ${i + 1} drives ${drive[i]}. Click to change.`}>
                <rect x={C1X - 3} y={y - CELL / 2 - 3} width={CELL + 6} height={CELL + 6} rx="7" fill={ui.accent} opacity="0.25" />
                <rect x={C1X} y={y - CELL / 2} width={CELL} height={CELL} rx="5" fill={levelColor(drive[i])} stroke="#fff" strokeWidth="1.5" />
                <text x={C1X + CELL / 2} y={y + 5.5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">{drive[i]}</text>
                <rect className="lg-click__focus" x={C1X - 5} y={y - CELL / 2 - 5} width={CELL + 10} height={CELL + 10} rx="8" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              </g>
              {/* U2 boundary cell: captures */}
              <rect x={C2X} y={y - CELL / 2} width={CELL} height={CELL} rx="5" fill={levelColor(got[i])} stroke={bad[i] ? ui.bad : '#fff'} strokeWidth={bad[i] ? 3 : 1.5} />
              <text x={C2X + CELL / 2} y={y + 5.5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">{got[i]}</text>
              {bad[i] && <text x={C2X + CELL + 8} y={y + 5} fontSize="13" fontWeight="800" fill="#ff8a8a">≠ {drive[i]}</text>}
            </g>
          );
        })}
        <text x={C1X + CELL / 2} y={296} textAnchor="middle" fontSize="12" fill={ui.ink2}>drive</text>
        <text x={C2X + CELL / 2} y={296} textAnchor="middle" fontSize="12" fill={ui.ink2}>capture</text>
      </svg>
      </div>
      <div className={`fk-panel${anyFault ? (found ? ' fk-panel--ok' : ' fk-panel--bad') : ''}`} aria-live="polite">
        <p>{verdict}</p>
      </div>
    </FigureFrame>
  );
}
