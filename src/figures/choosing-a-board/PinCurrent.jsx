import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { placeBoard, fitScale } from '../kit/boards/place.js';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { log10 } from '../kit/scales.js';
import { PIN_LIMITS, LOADS, loadCurrent, pinVerdict } from './boardModel.js';
import { useWidth, pressable } from './boardParts.js';

// One output pin and four things to hang on it. Clicking a load wires it to the pin; the log bar below
// shows the current it needs against what the board's maker allows.

const BOARD_IDS = ['uno', 'esp32', 'pico', 'pi5'];
const NAMES = { uno: 'Uno', esp32: 'ESP32', pico: 'Pico', pi5: 'Pi 5' };
// The real boards (kit/boards); the Pico is turned on its side to fit the same box.
const TURN = { uno: 0, esp32: 0, pico: 90, pi5: 0 };

/** Where the board sits in its box (room left for overhanging sockets) and where its output pin is. */
function boardPlace(id, [bx, by, bw, bh]) {
  const art = BOARD_ART[id];
  const k = fitScale(art, bw * 0.86, bh, TURN[id]);
  const at = placeBoard(art, { x: 0, y: 0, k, turn: TURN[id] });
  const x = bx + (bw - at.w) / 2 + (id === 'esp32' ? -bw * 0.05 : id === 'uno' ? bw * 0.05 : 0);
  const y = by + (bh - at.h) / 2;
  const placed = placeBoard(art, { x, y, k, turn: TURN[id] });
  return { art, x, y, k, pin: placed.point(art.pin) };
}
const LOAD_IDS = ['led', 'motorRun', 'motorStart', 'driver'];
const FLOOR = 0.1;
const fmtmA = (v) => (v === 0 ? '≈ 0 mA' : v >= 1000 ? `${+(v / 1000).toFixed(2)} A` : v >= 100 ? `${Math.round(v)} mA` : `${v.toFixed(1)} mA`);

function LoadIcon({ id, x, y }) {
  if (id === 'led') {
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d="M-6,-8 L6,0 L-6,8 Z" fill="#e0453a" />
        <line x1="6" x2="6" y1="-8" y2="8" stroke={ui.ink} strokeWidth="2" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="10" fill="#f6d65c" stroke={ui.ink} strokeWidth="1.5" />
      <text y="4" fontSize="11" fontWeight="800" textAnchor="middle" fill={ui.ink}>M</text>
    </g>
  );
}

export default function PinCurrent() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [board, setBoard] = useState('uno');
  const [load, setLoad] = useState('led');

  const lim = PIN_LIMITS[board];
  const mA = loadCurrent(load, board);
  const ok = pinVerdict(mA, board) === 'ok';

  const G = narrow
    ? { W: 400, H: 400, fs: 13, b: [10, 30, 150, 110], tabs: [10, 172, 72], cards: [184, 20, 208, 48], bar: [20, 380, 320] }
    : { W: 780, H: 372, fs: 13, b: [20, 40, 190, 120], tabs: [20, 172, 92], cards: [440, 26, 320, 46], bar: [40, 740, 310] };
  const { fs } = G;
  const place = boardPlace(board, G.b);
  const { pin } = place;
  const cardY = (i) => G.cards[1] + i * (G.cards[3] + 10);
  const sx = log10([FLOOR, 3000], [G.bar[0], G.bar[1]]);
  const by = G.bar[2];
  const xv = sx(Math.max(FLOOR, mA));
  const li = LOAD_IDS.indexOf(load);
  const cy = cardY(li) + G.cards[3] / 2;
  const cx = G.cards[0];

  const verdict =
    load === 'driver'
      ? 'The pin only switches a MOSFET’s gate, which draws almost no steady current. The motor’s current comes from its own battery through the MOSFET.'
      : load === 'led'
        ? `(${lim.v} V − 2.0 V) ÷ 330 Ω = ${fmtmA(mA)}: well inside the ${NAMES[board]}’s ${lim.pinShort}.`
        : `${fmtmA(mA)} is ${Math.round(mA / lim.pin)} times the ${NAMES[board]}’s ${lim.pinShort}. The pin cannot supply it, and a motor also throws a voltage spike back when it stops. Use a driver.`;

  return (
    <FigureFrame
      title="What a pin can supply"
      kind="interactive"
      hint="Click a load to wire it to the pin, and click a board to change the limit."
      caption="Every board’s pins supply milliamps: enough for an LED or a signal. A small motor needs hundreds of milliamps running and over an amp to start, so it always goes through a driver with its own supply."
      illustrative={`The LED is a red one taken as 2.0 V with 330 Ω. Motor currents are Adafruit’s bench measurements of its TT gear motor at 3 V: 150 mA running free, 1.1 A stalled, which is also what it draws for an instant as it starts. The axis is logarithmic. ${boardCredits('uno', 'esp32', 'pico', 'pi5')}`}
      description={`${NAMES[board]} pin (${BOARD_ART[board].pin.label}): ${lim.pinText}; ${lim.totalText}. Load: ${LOADS[load].name}, ${fmtmA(mA)}. ${verdict}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${G.W} ${G.H}`} role="group" aria-label="A board pin, four loads and a current scale">
        {/* board: its real artwork, the output pin ringed */}
        <BoardImage board={place.art} x={place.x} y={place.y} k={place.k} turn={TURN[board]} />
        <g transform={`translate(${G.b[0] + 4} ${G.b[1] + G.b[3] - 44})`}>
          <rect width={narrow ? 112 : 126} height="42" rx="7" fill="#141414" opacity="0.8" />
          <text x="10" y="18" fontSize={fs + 2} fontWeight="800" fill="#fff">{NAMES[board]}</text>
          <text x="10" y="34" fontSize={fs - 1} fill="#e8f2f6">{`${lim.v} V output pin`}</text>
        </g>
        {/* wire to the chosen load */}
        <path d={`M${pin.x},${pin.y} C${pin.x + 50},${pin.y} ${cx - 50},${cy} ${cx},${cy}`} fill="none" stroke={ok ? ui.accent : ui.bad} strokeWidth={ok ? 3 : 5} strokeLinecap="round" />
        <circle cx={pin.x} cy={pin.y} r="4.5" fill={ok ? ui.accent : ui.bad} stroke="#fff" strokeWidth="1.5" />
        {!ok && (
          <text x={(pin.x + cx) / 2} y={(pin.y + cy) / 2 - 10} fontSize={fs + 1} fontWeight="800" fill={ui.bad} textAnchor="middle">too much</text>
        )}

        {/* board tabs */}
        {BOARD_IDS.map((id, i) => {
          const tw = G.tabs[2];
          const x = G.tabs[0] + (i % 2) * (tw + 6);
          const y = G.tabs[1] + Math.floor(i / 2) * 36;
          const on = board === id;
          return (
            <g key={id} {...pressable(() => setBoard(id), `${NAMES[id]} board`, on)}>
              <rect x={x} y={y} width={tw} height="30" rx="6" fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth="1.5" />
              <text x={x + tw / 2} y={y + 20} fontSize={fs} fontWeight={on ? 800 : 600} fill={on ? '#fff' : ui.ink} textAnchor="middle">{NAMES[id]}</text>
            </g>
          );
        })}

        {/* loads */}
        {LOAD_IDS.map((id, i) => {
          const y = cardY(i);
          const on = load === id;
          const c = loadCurrent(id, board);
          return (
            <g key={id} {...pressable(() => setLoad(id), `${LOADS[id].name}, ${fmtmA(c)}`, on)}>
              <rect x={G.cards[0]} y={y} width={G.cards[2]} height={G.cards[3]} rx="8" fill={on ? '#fff3df' : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2.5 : 1.5} />
              <LoadIcon id={id} x={G.cards[0] + 22} y={y + G.cards[3] / 2} />
              <text x={G.cards[0] + 42} y={y + 19} fontSize={fs} fontWeight={on ? 800 : 600} fill={ui.ink}>{narrow ? LOADS[id].short : LOADS[id].name}</text>
              <text x={G.cards[0] + 42} y={y + 36} fontSize={fs - 1} fill={ui.ink2}>{id === 'driver' ? 'pin current ≈ 0' : fmtmA(c)}</text>
            </g>
          );
        })}

        {/* current scale */}
        <text x={G.bar[0]} y={by - 46} fontSize={fs} fontWeight="700" fill={ui.ink}>Current from the pin</text>
        <rect x={G.bar[0]} y={by - 12} width={G.bar[1] - G.bar[0]} height="24" rx="4" fill="#f4e4c8" />
        <rect x={G.bar[0]} y={by - 12} width={Math.max(3, xv - G.bar[0])} height="24" rx="4" fill={ok ? ui.ok : ui.bad} />
        {[0.1, 1, 10, 100, 1000].map((v) => (
          <g key={v}>
            <line x1={sx(v)} x2={sx(v)} y1={by + 12} y2={by + 18} stroke={ui.ink2} />
            <text x={sx(v)} y={by + 32} fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">{v >= 1000 ? '1 A' : `${v} mA`}</text>
          </g>
        ))}
        <line x1={sx(lim.pin)} x2={sx(lim.pin)} y1={by - 26} y2={by + 14} stroke={ui.ink} strokeWidth="2.5" strokeDasharray="5 3" />
        <text x={sx(lim.pin)} y={by - 30} fontSize={fs - 1} fontWeight="700" fill={ui.ink} textAnchor="middle">
          {board === 'pi5' ? '50 mA, all pins' : `${lim.pin} mA per pin`}
        </text>
        <text x={Math.min(G.bar[1] - 4, Math.max(xv, G.bar[0] + 50))} y={by + 52} fontSize={fs} fontWeight="800" fill={ok ? ui.ok : ui.bad} textAnchor="end">
          {fmtmA(mA)}
        </text>
      </svg>
      <div className={`fk-panel ${ok ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{LOADS[load].name} on the {NAMES[board]}</p>
        <p>{verdict}</p>
        <p className="fk-panel__meta">{`${NAMES[board]}: ${lim.pinText}; ${lim.totalText}.`}</p>
      </div>
    </FigureFrame>
  );
}
