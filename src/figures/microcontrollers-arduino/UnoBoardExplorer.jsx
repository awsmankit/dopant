import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, materials } from '../kit/theme.js';
import { BOARD_PARTS } from './mcuModel.js';

// The Uno R3 from above, in its real 68.6 × 53.4 mm outline. Every part is clickable (or focusable and
// Enter/Space) and says what it does. The ATmega328P is selected first: everything else serves it.

const BOARD = '#1f6f8b';
const PART_FILL = { usb: '#c3c8cf', jack: '#2b2b2e', reg: '#2b2b2e', u2: '#2b2b2e', reset: '#c3c8cf', led: '#e9a23b', clock: '#d8b04c', mcu: '#2b2b2e', icsp: '#2b2b2e', digital: '#2b2b2e', power: '#2b2b2e', analog: '#2b2b2e' };

function Pins({ p, n }) {
  const pitch = p.w / n;
  return Array.from({ length: n }, (_, i) => (
    <rect key={i} x={p.x + i * pitch + pitch / 2 - 5} y={p.y + p.h / 2 - 5} width="10" height="10" fill="#111" />
  ));
}

function Part({ p, selected, onSelect }) {
  const fill = PART_FILL[p.id];
  const ring = selected ? ui.accent : 'transparent';
  const select = () => onSelect(p.id);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={p.name}
      aria-pressed={selected}
      onClick={select}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      }}
      style={{ cursor: 'pointer', outline: 'none' }}
      className="uno-part"
    >
      <rect x={p.x - 8} y={p.y - 8} width={p.w + 16} height={p.h + 16} rx="8" fill={selected ? ui.accent : '#fff'} opacity={selected ? 0.3 : 0} className="uno-part__hover" />
      {p.id === 'reset' ? (
        <>
          <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="4" fill={fill} />
          <circle cx={p.x + p.w / 2} cy={p.y + p.h / 2} r={p.w / 3.2} fill="#b23a3a" />
        </>
      ) : p.id === 'clock' ? (
        <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="10" fill={fill} />
      ) : p.id === 'led' ? (
        <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="3" fill={fill} />
      ) : (
        <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.id === 'jack' || p.id === 'usb' ? 6 : 3} fill={fill} />
      )}
      {p.id === 'mcu' && (
        <>
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i}>
              <rect x={p.x + 8 + i * 25.4} y={p.y - 9} width="9" height="10" fill={materials.solder.color} />
              <rect x={p.x + 8 + i * 25.4} y={p.y + p.h - 1} width="9" height="10" fill={materials.solder.color} />
            </g>
          ))}
          <circle cx={p.x + 14} cy={p.y + p.h / 2} r="7" fill="#444" />
          <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 7} textAnchor="middle" fontSize="22" fontWeight="700" fill="#ddd">ATMEGA328P</text>
        </>
      )}
      {p.id === 'digital' && <Pins p={p} n={18} />}
      {p.id === 'power' && <Pins p={p} n={8} />}
      {p.id === 'analog' && <Pins p={p} n={6} />}
      {p.id === 'icsp' &&
        [0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={p.x + 10 + c * 22} y={p.y + 12 + r * 22} width="10" height="10" fill={materials.gold.color} />))}
      {p.id === 'usb' && <rect x={p.x + 30} y={p.y + 30} width={p.w - 60} height={p.h - 60} rx="4" fill="#8f949b" />}
      {p.id === 'jack' && <circle cx={p.x + 50} cy={p.y + p.h / 2} r="22" fill="#555" />}
      <rect x={p.x - 4} y={p.y - 4} width={p.w + 8} height={p.h + 8} rx="6" fill="none" stroke={ring} strokeWidth="5" />
    </g>
  );
}

export default function UnoBoardExplorer() {
  const [sel, setSel] = useState('mcu');
  const part = BOARD_PARTS.find((p) => p.id === sel);
  return (
    <FigureFrame
      title="An Arduino Uno, part by part"
      kind="interactive"
      hint="Click any part of the board (or Tab to it and press Enter) to see what it does."
      caption="The board is mostly support for one chip: power in, a clock, a USB link for uploads, and sockets that bring the chip's pins out to your wires."
      illustrative="parts are drawn as simple shapes in their usual places on the Uno R3; positions and sizes are approximate."
      description={`Top view of an Arduino Uno R3 with twelve clickable parts: USB-B connector, power jack, voltage regulators, USB-serial chip, reset button, pin 13 LED, 16 MHz resonator, ATmega328P, ICSP header, digital pins, power pins and analog inputs. Selected: ${part.name}. ${part.does}`}
    >
      <style>{'.uno-part:hover .uno-part__hover{opacity:.22} .uno-part:focus-visible .uno-part__hover{opacity:.35}'}</style>
      <svg className="fk-svg" viewBox="-34 -14 734 560" role="group" aria-label="Arduino Uno board with clickable parts" style={{ maxWidth: 600, margin: '0 auto', display: 'block' }}>
        <rect x="0" y="0" width="686" height="534" rx="16" fill={BOARD} />
        <text x="440" y="150" textAnchor="middle" fontSize="40" fontWeight="800" fill="#fff" opacity="0.85">UNO</text>
        <text x="80" y="230" fontSize="20" fill="#fff" opacity="0.75">USB</text>
        <text x="20" y="372" fontSize="20" fill="#fff" opacity="0.75">power in</text>
        <text x="262" y="68" fontSize="18" fill="#fff" opacity="0.8">13</text>
        <text x="650" y="68" textAnchor="end" fontSize="18" fill="#fff" opacity="0.8">0</text>
        <text x="300" y="488" fontSize="18" fill="#fff" opacity="0.8">5V GND VIN</text>
        <text x="494" y="488" fontSize="18" fill="#fff" opacity="0.8">A0 … A5</text>
        {BOARD_PARTS.map((p) => (
          <Part key={p.id} p={p} selected={p.id === sel} onSelect={setSel} />
        ))}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.does}</p>
      </div>
    </FigureFrame>
  );
}
