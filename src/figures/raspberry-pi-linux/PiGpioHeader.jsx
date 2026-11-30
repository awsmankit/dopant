import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { HEADER, GROUPS, pinAt, pinPos, describePin, gpiozeroNames } from './piModel.js';

// The 40-pin header laid out like the official pinout: pin 1 at the top left, odd pins on the left,
// even pins on the right. Click a pin (or its label), or move with the arrow keys; the panel gives its
// physical number, GPIO number, job, and the names gpiozero accepts. Group buttons light up a family.

const W = 370;
const TOP = 42;
const PITCH = 26;
const X = [170, 200];
const R = 11;
const H = TOP + 20 * PITCH + 18;
const KIND_FILL = { '3v3': '#f08a3c', '5v': '#b50f27', gnd: '#2b2b2e', gpio: '#e0b400', id: '#ffffff' };
const KIND_TEXT = { '3v3': '#2e1f14', '5v': '#fff', gnd: '#fff', gpio: '#2e1f14', id: '#2e1f14' };
const KEY = [
  ['3v3', '3.3 V'], ['5v', '5 V'], ['gnd', 'Ground'], ['gpio', 'GPIO'], ['id', 'Reserved'],
];

export default function PiGpioHeader() {
  const [sel, setSel] = useState(11);
  const [group, setGroup] = useState(null);
  const refs = useRef({});
  const p = pinAt(sel);

  const go = (pin) => {
    setSel(pin);
    refs.current[pin]?.focus();
  };
  const onKey = (e) => {
    const { row, col } = pinPos(sel);
    const moves = { ArrowUp: row > 0 ? -2 : 0, ArrowDown: row < 19 ? 2 : 0, ArrowLeft: col === 1 ? -1 : 0, ArrowRight: col === 0 ? 1 : 0 };
    if (e.key in moves) {
      e.preventDefault();
      if (moves[e.key]) go(sel + moves[e.key]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      go(40);
    }
  };

  const names = gpiozeroNames(sel);
  const where = `${pinPos(sel).col === 0 ? 'left' : 'right'} column, row ${pinPos(sel).row + 1}`;

  return (
    <FigureFrame
      title="The 40-pin header, pin by pin"
      kind="interactive"
      hint="Click any pin or its label (or use the arrow keys) to see its physical number, GPIO number and job; the buttons light up a whole family."
      caption="The physical number is the pin's place on the header; the GPIO number is what your code uses. GPIO 17 is pin 11. Power and ground pins are fixed, and every GPIO pin works at 3.3 V."
      description={`Raspberry Pi 40-pin header, pin 1 at the top left. Selected: physical pin ${sel}, ${p.name}. ${describePin(sel)}${names.length ? ` In gpiozero: ${names.join(', ')}.` : ''}${group ? ` Highlighted: ${GROUPS.find((g) => g.id === group).label} pins.` : ''}`}
      controls={
        <>
          {GROUPS.map((g) => (
            <Button key={g.id} aria-pressed={group === g.id} primary={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)}>
              {g.label}
            </Button>
          ))}
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="listbox" aria-label="40-pin GPIO header" style={{ maxWidth: 440, margin: '0 auto', display: 'block', userSelect: 'none' }}>
        <text x={X[0] + 4} y={14} textAnchor="end" fontSize="12" fontWeight="700" fill={ui.ink2}>odd pins</text>
        <text x={X[1] - 4} y={14} fontSize="12" fontWeight="700" fill={ui.ink2}>even pins</text>
        <rect x={X[0] - R - 6} y={TOP - R - 6} width={X[1] - X[0] + 2 * R + 12} height={20 * PITCH + 2} rx="6" fill="#2b2b2e" />
        {HEADER.map((pin) => {
          const { row, col } = pinPos(pin.pin);
          const cx = X[col];
          const cy = TOP + row * PITCH;
          const on = pin.pin === sel;
          const dim = group && !pin.groups.includes(group);
          const lit = group && pin.groups.includes(group);
          const hitX = col === 0 ? 0 : X[1] - R - 4;
          const hitW = col === 0 ? X[0] + R + 4 : W - hitX;
          return (
            <g
              key={pin.pin}
              ref={(el) => { refs.current[pin.pin] = el; }}
              role="option"
              aria-selected={on}
              aria-label={`Pin ${pin.pin}, ${pin.name}`}
              tabIndex={on ? 0 : -1}
              onClick={() => go(pin.pin)}
              onKeyDown={onKey}
              style={{ cursor: 'pointer', outline: 'none' }}
              opacity={dim ? 0.28 : 1}
              className="pi-pin"
            >
              <rect x={hitX} y={cy - PITCH / 2} width={hitW} height={PITCH} fill={on ? ui.accent : 'transparent'} opacity={on ? 0.18 : 1} rx="4" className="pi-pin__hit" />
              <circle cx={cx} cy={cy} r={R} fill={KIND_FILL[pin.kind]} stroke={on || lit ? ui.accent : '#000'} strokeWidth={on || lit ? 3.5 : 1} />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={KIND_TEXT[pin.kind]} style={{ pointerEvents: 'none' }}>{pin.pin}</text>
              <text
                x={col === 0 ? X[0] - R - 12 : X[1] + R + 12}
                y={cy + 4.5}
                textAnchor={col === 0 ? 'end' : 'start'}
                fontSize="13"
                fontWeight={on ? 800 : 500}
                fill={on ? ui.accent : ui.ink}
                style={{ pointerEvents: 'none' }}
              >
                {pin.name}
              </text>
            </g>
          );
        })}
        <text x={W / 2 + 0} y={H - 2} textAnchor="middle" fontSize="11" fill={ui.ink2}>on the board: pin 1 is inner row, far from the USB ports</text>
      </svg>
      <style>{'.pi-pin:hover .pi-pin__hit{fill:#d9621f;opacity:.12} .pi-pin:focus-visible circle{stroke:#d9621f;stroke-width:4}'}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', justifyContent: 'center', margin: '4px 12px 0', fontSize: '0.82rem' }} aria-hidden="true">
        {KEY.map(([k, label]) => (
          <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 12, height: 12, borderRadius: 6, background: KIND_FILL[k], border: '1px solid #000' }} />
            {label}
          </span>
        ))}
      </div>
      <div className={`fk-panel${p.kind === '5v' ? ' fk-panel--bad' : ''}`} aria-live="polite">
        <p className="fk-panel__title">
          Physical pin {sel}
          {p.gpio !== null ? ` · GPIO ${p.gpio}` : ` · ${p.label}`}
        </p>
        <p className="fk-panel__meta">{where}</p>
        <p>{describePin(sel)}</p>
        {names.length > 0 ? (
          <p>
            In gpiozero: <code>LED({names[0]})</code>, <code>LED({names[1]})</code> or <code>LED({names[2]})</code>
          </p>
        ) : (
          <p>Code cannot switch this pin.</p>
        )}
      </div>
    </FigureFrame>
  );
}
