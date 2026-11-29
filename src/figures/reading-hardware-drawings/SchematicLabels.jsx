import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { busWidth, parseDesignator } from './drawingsModel.js';

// A small made-up schematic where the labels carry the information: power symbols and the WE_n net
// label connect parts with no wire drawn, D[7:0] is eight wires drawn as one, and each reference
// designator's letter says what kind of part it is. Click any label or part.

const W = 660;
const H = 350;
const U1 = { x: 40, y: 92, w: 140, h: 196 };
const U2 = { x: 430, y: 92, w: 140, h: 196 };
const BUS_Y = 132;
const WE_Y = 236;
const TAP_X = 320;
const R1_X = 400;
const C1_X = 612;

const BUS_BITS = busWidth(7, 0);

const des = (ref, role) => {
  const d = parseDesignator(ref);
  return { title: `${ref}: ${d.part}`, body: `${d.letters} means ${d.part}, and ${d.number} is just its number on this drawing. ${role}` };
};

const INFO = {
  U1: des('U1', 'Here it is the microcontroller that drives the bus.'),
  U2: des('U2', 'Here a memory chip. The letter U covers any IC, so read the name or part number to know which.'),
  R1: des('R1', 'It ties WE_n to 3V3 so the memory never writes by accident while nothing drives the pin: a pull-up.'),
  C1: des('C1', 'It sits between 3V3 and GND right next to U2, so it is almost certainly U2\'s decoupling capacitor.'),
  TP1: des('TP1', 'A pad where you can touch a probe to D[3] on the real board.'),
  we: { title: 'Net label WE_n', body: 'Two labels with the same name are one net: U1 and U2 are connected here, though no wire joins them on the page. The _n says the write enable is active low.' },
  v33: { title: 'Power symbol 3V3', body: 'Every 3V3 symbol is the same net, the 3.3 V supply. Four parts connect to it here, and not one wire is drawn between them.' },
  gnd: { title: 'Ground symbol GND', body: 'Every ground symbol is the same net, the 0 V reference. Power and ground are usually drawn this way to keep the page clear.' },
  bus: { title: 'Bus D[7:0]', body: `One thick line, ${BUS_BITS} wires: D7 down to D0, with D7 usually the most significant bit. The slash and the 8 say the same thing.` },
  tap: { title: 'Bus tap D[3]', body: 'A single wire taken off the bus: bit 3 only, which goes to test point TP1.' },
};

const IDLE = { title: 'Click a label or a part', body: 'Every name, symbol and letter on this drawing tells you something the wires do not.' };

function Hot({ id, sel, setSel, label, children }) {
  const pick = () => setSel(sel === id ? null : id);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={sel === id}
      aria-label={label}
      onClick={pick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick();
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      {children}
    </g>
  );
}

function Supply({ x, y, on }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - 14} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 3 : 1.8} />
      <line x1={x - 14} x2={x + 14} y1={y - 14} y2={y - 14} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 3.5 : 2.2} />
      <text x={x} y={y - 21} textAnchor="middle" fontSize="13" fontWeight="700" fill={on ? ui.accent : ui.ink}>3V3</text>
      <rect x={x - 20} y={y - 36} width="40" height="36" fill="transparent" />
    </g>
  );
}

function Ground({ x, y, on }) {
  const c = on ? ui.accent : ui.ink;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 12} stroke={c} strokeWidth={on ? 3 : 1.8} />
      {[0, 1, 2].map((i) => (
        <line key={i} x1={x - 13 + i * 4.5} x2={x + 13 - i * 4.5} y1={y + 12 + i * 5} y2={y + 12 + i * 5} stroke={c} strokeWidth={on ? 3 : 2} />
      ))}
      <text x={x + 18} y={y + 24} fontSize="12" fontWeight="700" fill={c}>GND</text>
      <rect x={x - 16} y={y} width="52" height="30" fill="transparent" />
    </g>
  );
}

export default function SchematicLabels() {
  const [sel, setSel] = useState(null);
  const info = sel ? INFO[sel] : IDLE;
  const hi = (id) => sel === id;
  const ink = (id) => (hi(id) ? ui.accent : ui.ink);
  const sw = (id, base = 1.8) => (hi(id) ? base + 1.4 : base);
  const p = { sel, setSel };
  const busOpen = sel === 'bus' || sel === 'tap';

  const chip = (id, c, name) => (
    <Hot id={id} label={`${id}, ${name}`} {...p}>
      <rect x={c.x} y={c.y} width={c.w} height={c.h} rx="5" fill={hi(id) ? '#fff1dc' : ui.paper} stroke={ink(id)} strokeWidth={sw(id, 2)} />
      <text x={c.x} y={c.y - 8} fontSize="15" fontWeight="800" fill={ink(id)}>{id}</text>
      <text x={c.x + c.w / 2} y={c.y + c.h / 2 + 4} textAnchor="middle" fontSize="13.5" fill={ui.ink2}>{name}</text>
    </Hot>
  );

  // Net-label flag pointing right (from x) or left (ending at x).
  const flag = (x, y, dir) => {
    const w = 64;
    const d = dir > 0 ? `M${x} ${y - 11} h${w - 10} l10 11 l-10 11 h${-(w - 10)} z` : `M${x} ${y - 11} h${-(w - 10)} l-10 11 l10 11 h${w - 10} z`;
    const cx = dir > 0 ? x + (w - 10) / 2 + 2 : x - (w - 10) / 2 - 2;
    return (
      <g>
        <path d={d} fill={hi('we') ? '#fff1dc' : '#fff'} stroke={ink('we')} strokeWidth={sw('we', 1.6)} />
        <text x={cx} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={ink('we')} style={{ fontFamily: 'var(--mono)' }}>WE_n</text>
      </g>
    );
  };

  return (
    <FigureFrame
      title="Names connect, letters identify"
      kind="interactive"
      hint="Click a name, a symbol or a part: same-named labels light up together."
      caption="On a schematic, a name is a connection: two labels with the same name are one net even with no wire between them. The letter in a reference designator says what kind of part it is."
      illustrative="A made-up circuit drawn to show the conventions."
      description={`A schematic with microcontroller U1 and memory U2 joined by the 8-bit bus D[7:0], a tap D[3] to test point TP1, net labels WE_n at both chips, pull-up R1, decoupling capacitor C1, and several 3V3 and GND symbols. Selected: ${info.title}. ${info.body}`}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A small schematic; each label and part is a button">
        {chip('U1', U1, 'Microcontroller')}
        {chip('U2', U2, 'Memory')}

        {/* power and ground for the chips */}
        <Hot id="v33" label="3V3 power symbol" {...p}>
          <line x1={U1.x + 70} y1={U1.y} x2={U1.x + 70} y2={U1.y - 22} stroke={ink('v33')} strokeWidth={sw('v33')} />
          <Supply x={U1.x + 70} y={U1.y - 22} on={hi('v33')} />
          <line x1={U2.x + 70} y1={U2.y} x2={U2.x + 70} y2={U2.y - 22} stroke={ink('v33')} strokeWidth={sw('v33')} />
          <Supply x={U2.x + 70} y={U2.y - 22} on={hi('v33')} />
          <Supply x={R1_X} y={184} on={hi('v33')} />
          <Supply x={C1_X} y={168} on={hi('v33')} />
        </Hot>
        <Hot id="gnd" label="Ground symbol" {...p}>
          <line x1={U1.x + 70} y1={U1.y + U1.h} x2={U1.x + 70} y2={U1.y + U1.h + 14} stroke={ink('gnd')} strokeWidth={sw('gnd')} />
          <Ground x={U1.x + 70} y={U1.y + U1.h + 14} on={hi('gnd')} />
          <line x1={U2.x + 70} y1={U2.y + U2.h} x2={U2.x + 70} y2={U2.y + U2.h + 14} stroke={ink('gnd')} strokeWidth={sw('gnd')} />
          <Ground x={U2.x + 70} y={U2.y + U2.h + 14} on={hi('gnd')} />
          <Ground x={C1_X} y={234} on={hi('gnd')} />
        </Hot>

        {/* the bus */}
        <Hot id="bus" label="Bus D[7:0]" {...p}>
          <rect x={U1.x + U1.w} y={BUS_Y - 24} width={U2.x - U1.x - U1.w} height="48" fill="transparent" />
          {busOpen ? (
            Array.from({ length: BUS_BITS }, (_, i) => {
              const bit = 7 - i;
              const y = BUS_Y - 21 + i * 6;
              const tapBit = bit === 3 && sel === 'tap';
              return (
                <g key={bit}>
                  <path d={`M${U1.x + U1.w} ${BUS_Y} C ${U1.x + U1.w + 30} ${BUS_Y}, ${U1.x + U1.w + 30} ${y}, ${U1.x + U1.w + 60} ${y} H ${U2.x - 60} C ${U2.x - 30} ${y}, ${U2.x - 30} ${BUS_Y}, ${U2.x} ${BUS_Y}`} fill="none" stroke={tapBit ? ui.accent : bit === 3 ? '#b35a1c' : ui.ink} strokeWidth={tapBit ? 2.6 : 1.2} />
                  {(bit === 7 || bit === 0) && (
                    <text x={U1.x + U1.w + 66} y={bit === 7 ? y - 6 : y + 15} fontSize="12" fontWeight="700" fill={ui.ink2} style={{ fontFamily: 'var(--mono)' }}>{`D${bit}`}</text>
                  )}
                </g>
              );
            })
          ) : (
            <>
              <line x1={U1.x + U1.w} x2={U2.x} y1={BUS_Y} y2={BUS_Y} stroke={ink('bus')} strokeWidth="6" />
              <line x1={222} x2={238} y1={BUS_Y + 10} y2={BUS_Y - 10} stroke={ink('bus')} strokeWidth="2" />
              <text x={232} y={BUS_Y - 14} textAnchor="middle" fontSize="13" fontWeight="700" fill={ink('bus')}>8</text>
            </>
          )}
          <text x={300} y={busOpen ? BUS_Y - 30 : BUS_Y - 22} textAnchor="middle" fontSize="14" fontWeight="800" fill={busOpen ? ui.accent : ui.ink} style={{ fontFamily: 'var(--mono)' }}>D[7:0]</text>
        </Hot>

        {/* the tap to TP1 */}
        <Hot id="tap" label="Bus tap D[3] to test point TP1" {...p}>
          <rect x={TAP_X - 12} y={BUS_Y + 6} width="64" height="44" fill="transparent" />
          <line x1={TAP_X} y1={BUS_Y + 3} x2={TAP_X} y2={BUS_Y + 40} stroke={ink('tap')} strokeWidth={sw('tap')} />
          <text x={TAP_X + 7} y={BUS_Y + 34} fontSize="12.5" fontWeight="700" fill={ink('tap')} style={{ fontFamily: 'var(--mono)' }}>D[3]</text>
        </Hot>
        <Hot id="TP1" label="TP1, test point" {...p}>
          <circle cx={TAP_X} cy={BUS_Y + 48} r="8" fill={hi('TP1') ? '#fff1dc' : '#fff'} stroke={ink('TP1')} strokeWidth={sw('TP1', 2)} />
          <text x={TAP_X} y={BUS_Y + 74} textAnchor="middle" fontSize="13.5" fontWeight="800" fill={ink('TP1')}>TP1</text>
        </Hot>

        {/* WE_n: two labels, no wire between them */}
        <Hot id="we" label="Net label WE_n, at both chips" {...p}>
          <line x1={U1.x + U1.w} x2={U1.x + U1.w + 12} y1={WE_Y} y2={WE_Y} stroke={ink('we')} strokeWidth={sw('we')} />
          {flag(U1.x + U1.w + 12, WE_Y, 1)}
          <line x1={U2.x} x2={U2.x - 40} y1={WE_Y} y2={WE_Y} stroke={ink('we')} strokeWidth={sw('we')} />
          {flag(U2.x - 40, WE_Y, -1)}
          {hi('we') && (
            <text x={(U1.x + U1.w + U2.x) / 2 - 4} y={WE_Y + 34} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.accent}>same name, same net</text>
          )}
        </Hot>

        {/* R1 pull-up on WE_n */}
        <Hot id="R1" label="R1, resistor" {...p}>
          <rect x={R1_X - 14} y={186} width="44" height={WE_Y - 186} fill="transparent" />
          <polyline
            points={`${R1_X},184 ${R1_X},192 ${R1_X - 7},196 ${R1_X + 7},202 ${R1_X - 7},208 ${R1_X + 7},214 ${R1_X - 7},220 ${R1_X},224 ${R1_X},${WE_Y}`}
            fill="none"
            stroke={ink('R1')}
            strokeWidth={sw('R1', 2)}
          />
          <circle cx={R1_X} cy={WE_Y} r="3.5" fill={ui.ink} />
          <text x={R1_X + 11} y={213} fontSize="13.5" fontWeight="800" fill={ink('R1')}>R1</text>
        </Hot>

        {/* C1 decoupling */}
        <Hot id="C1" label="C1, capacitor" {...p}>
          <rect x={C1_X - 18} y={168} width="44" height="66" fill="transparent" />
          <line x1={C1_X} x2={C1_X} y1={168} y2={196} stroke={ink('C1')} strokeWidth={sw('C1', 2)} />
          <line x1={C1_X - 13} x2={C1_X + 13} y1={196} y2={196} stroke={ink('C1')} strokeWidth={sw('C1', 2.6)} />
          <line x1={C1_X - 13} x2={C1_X + 13} y1={205} y2={205} stroke={ink('C1')} strokeWidth={sw('C1', 2.6)} />
          <line x1={C1_X} x2={C1_X} y1={205} y2={234} stroke={ink('C1')} strokeWidth={sw('C1', 2)} />
          <text x={C1_X + 17} y={205} fontSize="13.5" fontWeight="800" fill={ink('C1')}>C1</text>
        </Hot>
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{info.title}</p>
        <p>{info.body}</p>
      </div>
    </FigureFrame>
  );
}
