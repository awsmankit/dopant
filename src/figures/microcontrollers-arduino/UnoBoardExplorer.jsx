import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import BoardArt from '../kit/BoardArt.jsx';
import BoardView from '../kit/boards3d/BoardView.jsx';
import { useBoardMode } from '../kit/boards3d/useBoardMode.js';
import { BOARD_PARTS } from './mcuModel.js';
import unoArtUrl from './assets/uno-r3-fritzing.svg?url';

// The Uno R3 as a 3D model (kit/boards3d: parts from datasheet sizes, placed from Arduino's board file,
// the Fritzing artwork as the board's printed top), with every part clickable; the part buttons under
// it are the keyboard route. Without WebGL, under reduced motion or on very small screens it shows the
// Fritzing project's flat artwork (CC-BY-SA 3.0, see docs/asset-credits.md), whose parts are focusable
// and take Enter/Space. The ATmega328P is selected first: everything else serves it.

// Fritzing draws in points (1/72 in); the board's top-left corner sits right of the USB socket's overhang.
const UNO_ART = { src: unoArtUrl, width: 212.372, height: 151.2, origin: [17.972, 0], unitsPerMm: 72 / 25.4 };

// Details the Fritzing artwork leaves out, drawn in its flat style. Millimetres from the board's top-left
// corner; centres from Arduino's board file UNO-TH_Rev3e.brd (y flipped: 53.34 − y).
const DIP_PINS_X = Array.from({ length: 14 }, (_, i) => 29.845 + i * 2.54); // ZU4 centre x 46.355, 2.54 mm pitch
const DIP_BODY = { x: 27.81, y: 34.16, w: 37.08, h: 5.59 }; // as drawn by Fritzing
const LEAD = '#c4c7cc';

function UnoAdditions() {
  return (
    <g aria-hidden="true">
      {/* ATmega328P (ZU4): legs on both rows, pin-1 notch and dimple at the right end, and its marking */}
      {DIP_PINS_X.map((x) => (
        <g key={x} fill={LEAD}>
          <rect x={x - 0.6} y={33.3} width="1.2" height={DIP_BODY.y - 33.3} />
          <rect x={x - 0.6} y={DIP_BODY.y + DIP_BODY.h} width="1.2" height="0.85" />
        </g>
      ))}
      <path d={`M ${DIP_BODY.x + DIP_BODY.w} ${36.06} a 0.9 0.9 0 0 0 0 1.8 Z`} fill="#1c1c1c" />
      <circle cx="63.3" cy="35.1" r="0.42" fill="#262626" />
      <text x="45.6" y="37.5" textAnchor="middle" fontSize="1.55" fontFamily="ui-monospace, Menlo, monospace" letterSpacing="0.12" fill="#a9a9a9">ATMEGA328P-PU</text>

      {/* Y2: the CSTCE16M0V53 16 MHz ceramic resonator, 3.2 × 1.3 mm, centre (41.275, 28.448) */}
      <rect x="39.675" y="27.798" width="3.2" height="1.3" rx="0.12" fill="#d6c8a3" stroke="#8f8466" strokeWidth="0.08" />
      <rect x="39.675" y="27.798" width="0.4" height="1.3" fill={LEAD} />
      <rect x="42.475" y="27.798" width="0.4" height="1.3" fill={LEAD} />

      {/* U2: the LP2985 3.3 V regulator, SOT-23-5, centre (21.971, 38.100), turned upright */}
      <g fill={LEAD}>
        {[37.15, 38.1, 39.05].map((y) => <rect key={y} x="20.62" y={y - 0.2} width="0.6" height="0.4" />)}
        {[37.15, 39.05].map((y) => <rect key={y} x="22.72" y={y - 0.2} width="0.6" height="0.4" />)}
      </g>
      <rect x="21.171" y="36.65" width="1.6" height="2.9" rx="0.1" fill="#333" />
    </g>
  );
}

// Short names for the part buttons and the label over the selected part in 3D.
const SHORT = { usb: 'USB-B', jack: 'Power jack', reg: 'Regulators', u2: 'USB-serial chip', reset: 'Reset', led: 'Pin 13 LED', clock: '16 MHz resonator', mcu: 'ATmega328P', icsp: 'ICSP', digital: 'Digital pins', power: 'Power pins', analog: 'Analog inputs' };
const BUTTONS = BOARD_PARTS.map((p) => ({ id: p.id, name: p.name, short: SHORT[p.id] }));

export default function UnoBoardExplorer() {
  const [sel, setSel] = useState('mcu');
  const mode = useBoardMode();
  const part = BOARD_PARTS.find((p) => p.id === sel);
  const flat = (
    <BoardArt art={UNO_ART} parts={BOARD_PARTS} selected={sel} onSelect={setSel} label="Arduino Uno board with clickable parts">
      <UnoAdditions />
    </BoardArt>
  );
  return (
    <FigureFrame
      title="An Arduino Uno, part by part"
      kind={mode.show3d ? '3d' : 'interactive'}
      hint={mode.show3d ? 'Click any part of the board to see what it does; drag to turn the board and scroll or pinch to zoom.' : 'Click any part of the board (or Tab to it and press Enter) to see what it does.'}
      caption="The board is mostly support for one chip: power in, a clock, a USB link for uploads, and sockets that bring the chip's pins out to your wires."
      illustrative={mode.show3d
        ? "a 3D model of the Uno R3. Part sizes come from their datasheets, positions from the artwork and Arduino's own Rev3e board file; small resistors and capacitors are printed flat, and the reset button's colour follows the artwork. The printed top is the Fritzing project's artwork, CC-BY-SA 3.0."
        : "a simplified drawing of the Uno R3. Board artwork: Fritzing project, CC-BY-SA 3.0. Dopant added the 16 MHz resonator, the small 3.3 V regulator and the ATmega328P's legs and marking, placed from Arduino's own Rev3e board file."}
      description={`${mode.show3d ? 'A 3D model' : 'Top view'} of an Arduino Uno R3 with twelve clickable parts: USB-B connector, power jack, voltage regulators, USB-serial chip, reset button, pin 13 LED, 16 MHz resonator, ATmega328P, ICSP header, digital pins, power pins and analog inputs. Selected: ${part.name}. ${part.does}`}
    >
      <BoardView
        mode={mode}
        board="uno"
        fallback={flat}
        aspect="16 / 10"
        aspectNarrow="4 / 3"
        parts={BUTTONS}
        listLabel="Parts"
        names={SHORT}
        selected={sel}
        onSelect={setSel}
        label="3D model of an Arduino Uno R3. Drag to turn it, scroll or pinch to zoom, click a part to select it; the part buttons below do the same with a keyboard."
      />
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.does}</p>
      </div>
    </FigureFrame>
  );
}
