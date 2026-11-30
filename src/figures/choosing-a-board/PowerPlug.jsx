import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, materials } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { placeBoard } from '../kit/boards/place.js';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { useReducedMotion } from '../kit/hooks.js';
import { unoStartMs, PI_BOOT } from './boardModel.js';
import { useWidth, pressable } from './boardParts.js';

// Two boards, two USB plugs. The learner drags each plug in and out. The Uno just runs its sketch and
// stops; the Pi boots Linux in stages, needs a proper shutdown, and warns when its power is cut while
// it is running.

const START_MS = Math.round(unoStartMs());
const UNO = BOARD_ART.uno;
const PI5 = BOARD_ART.pi5;
const K_UNO = 2.5; // px per mm
const K_PI = 2;
const PI_TURN = 90; // the Pi stands on its short edge so its USB-C socket faces the plug on the left
const COL_H = 330;
const STAGE_MS = 900; // animation pace only; the real boot takes seconds and is not to scale

function Plug({ svgRef, x, y, plugged, onSet, label }) {
  const px = plugged ? x : x - 56;
  return (
    <g>
      <path d={`M${x - 110},${y + 34} C${x - 90},${y + 34} ${px - 70},${y} ${px - 30},${y}`} fill="none" stroke="#2b2b2e" strokeWidth="6" strokeLinecap="round" />
      <rect x={px - 32} y={y - 9} width="26" height="18" rx="3" fill="#3a3a3e" />
      <rect x={px - 7} y={y - 6} width="9" height="12" fill={materials.aluminium.color} />
      <DragHandle
        svgRef={svgRef}
        x={px - 19}
        y={y}
        axis="x"
        label={label}
        valueText={plugged ? 'plugged in' : 'unplugged'}
        onDrag={({ x: dx }) => onSet(dx > x - 47)}
        onStep={(dir) => onSet(dir > 0)}
      />
    </g>
  );
}

function Stage({ x, y, text, state, fs }) {
  const color = state === 'done' ? ui.ok : state === 'now' ? ui.accent : ui.ink2;
  return (
    <g>
      <circle cx={x + 6} cy={y - 4} r="6" fill={state === 'todo' ? 'none' : color} stroke={color} strokeWidth="1.5" />
      <text x={x + 18} y={y} fontSize={fs} fill={state === 'todo' ? ui.ink2 : ui.ink} fontWeight={state === 'now' ? 800 : 500}>
        {text}
      </text>
    </g>
  );
}

export default function PowerPlug() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const reduced = useReducedMotion();

  const [uno, setUno] = useState('off'); // off | starting | running
  const [pi, setPi] = useState({ s: 'off', stage: 0 }); // off | booting | running | halted | cut
  const [blink, setBlink] = useState(false);

  // Uno: the start-up delay is real (66 ms), so it is shown as a short flash of "starting".
  useEffect(() => {
    if (uno !== 'starting') return undefined;
    const t = setTimeout(() => setUno('running'), reduced ? 0 : 350);
    return () => clearTimeout(t);
  }, [uno, reduced]);

  useEffect(() => {
    if (uno !== 'running' || reduced) return undefined;
    const t = setInterval(() => setBlink((b) => !b), 500);
    return () => clearInterval(t);
  }, [uno, reduced]);

  useEffect(() => {
    if (pi.s !== 'booting') return undefined;
    const t = setTimeout(
      () => setPi((p) => (p.s !== 'booting' ? p : p.stage + 1 >= PI_BOOT.length - 1 ? { s: 'running', stage: PI_BOOT.length - 1 } : { s: 'booting', stage: p.stage + 1 })),
      reduced ? 0 : STAGE_MS,
    );
    return () => clearTimeout(t);
  }, [pi, reduced]);

  const unoPlugged = uno !== 'off';
  const piPlugged = pi.s === 'booting' || pi.s === 'running' || pi.s === 'halted';

  const setUnoPlug = (on) => {
    if (on === unoPlugged) return;
    setUno(on ? 'starting' : 'off');
  };
  const setPiPlug = (on) => {
    if (on === piPlugged) return;
    if (on) setPi({ s: 'booting', stage: 0 });
    else setPi((p) => ({ s: p.s === 'halted' ? 'off' : 'cut', stage: 0 }));
  };
  const shutdown = () => {
    if (pi.s === 'running' || pi.s === 'booting') setPi({ s: 'halted', stage: 0 });
  };

  const W = narrow ? 400 : 780;
  const colW = narrow ? 400 : 390;
  const H = narrow ? 2 * COL_H : COL_H;
  const fs = narrow ? 14 : 13;
  const o2 = narrow ? { x: 0, y: COL_H } : { x: 390, y: 0 };

  const unoMsg = {
    off: { tone: '', text: 'Off. The sketch stays in flash memory; plug in and it runs again.' },
    starting: { tone: '', text: `Starting: the chip waits about ${START_MS} ms for the power to settle, then runs the sketch.` },
    running: { tone: 'ok', text: `Running the sketch, ${START_MS} ms after power-up. Pull the plug any time: nothing breaks.` },
  }[uno];
  const piMsg = {
    off: { tone: '', text: 'Off. Linux and your files live on the microSD card.' },
    booting: { tone: '', text: `Booting: ${PI_BOOT[pi.stage]}. A real boot takes seconds.` },
    running: { tone: '', text: 'Running Linux and your program. Press the power button to shut down before you unplug.' },
    halted: { tone: 'ok', text: 'Shut down. Now it is safe to pull the plug.' },
    cut: { tone: 'bad', text: 'Power cut while Linux was running. A file being written to the SD card can be corrupted. Shut down first next time.' },
  }[pi.s];

  const piStageState = (i) => {
    if (pi.s === 'running') return 'done';
    if (pi.s !== 'booting') return 'todo';
    return i < pi.stage ? 'done' : i === pi.stage ? 'now' : 'todo';
  };

  // The boards' real artwork, placed so each USB socket faces its plug on the left.
  const unoAt = placeBoard(UNO, { x: 160, y: 52, k: K_UNO });
  const piAt = placeBoard(PI5, { x: o2.x + 150, y: o2.y + 62, k: K_PI, turn: PI_TURN });
  const B1 = { x: 160, y: 52, w: unoAt.w, h: unoAt.h };
  const B2 = { x: o2.x + 150, y: o2.y + 62, w: piAt.w, h: piAt.h };
  const unoUsb = unoAt.point({ x: UNO.parts.usb.x, y: UNO.parts.usb.y + UNO.parts.usb.h / 2 });
  const piUsb = piAt.point({ x: PI5.parts.power.x + PI5.parts.power.w / 2, y: PI5.parts.power.y + PI5.parts.power.h });
  const chip = unoAt.rect(UNO.parts.mcu);
  const led = unoAt.point({ x: UNO.parts.led.x + UNO.parts.led.w / 2, y: UNO.parts.led.y + UNO.parts.led.h / 2 });
  const soc = piAt.rect(PI5.parts.soc);
  const sd = piAt.rect(PI5.parts.sd);
  const btn = piAt.point({ x: PI5.parts.button.x + PI5.parts.button.w / 2, y: PI5.parts.button.y + PI5.parts.button.h / 2 });
  const ledOn = uno === 'running' && (reduced || blink);

  return (
    <FigureFrame
      title="Pull the plug: a microcontroller against a Linux computer"
      kind="interactive"
      hint="Drag each plug into its board, then pull it out again. Try the Pi's power button first."
      caption="A microcontroller board runs one program straight from flash and can lose power at any moment. A single-board computer runs Linux from an SD card: it takes seconds to boot and must be shut down before you pull the plug."
      illustrative={`The Pi's boot stages are speeded up and not to scale. The Uno's 66 ms is the chip's start-up delay set by its fuses. ${boardCredits('uno', 'pi5')}`}
      description={`Left: an Arduino Uno, now ${uno}. It runs its sketch about ${START_MS} ms after power-up and can be unplugged at any time. Right: a Raspberry Pi, now ${pi.s}. It boots in four stages (${PI_BOOT.join(', ')}), and should be shut down before power is removed, or files on its SD card can be corrupted.`}
      controls={
        <>
          <Button onClick={() => setUnoPlug(!unoPlugged)}>{unoPlugged ? 'Unplug the Uno' : 'Plug in the Uno'}</Button>
          <Button onClick={() => setPiPlug(!piPlugged)}>{piPlugged ? 'Unplug the Pi' : 'Plug in the Pi'}</Button>
          <Button onClick={shutdown} disabled={!(pi.s === 'running' || pi.s === 'booting')}>
            Shut down the Pi
          </Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="An Arduino Uno and a Raspberry Pi, each with a USB plug">
        {/* ---- Uno ---- */}
        <text x={16} y={26} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>Arduino Uno</text>
        <text x={16} y={44} fontSize={fs - 1} fill={ui.ink2}>one sketch, no operating system</text>
        <BoardImage board={UNO} x={B1.x} y={B1.y} k={K_UNO} />
        <text x={chip.x + chip.w / 2} y={chip.y + chip.h / 2 + 4} fontSize={fs - 2} fill="#e8e8e8" textAnchor="middle">ATmega328P</text>
        <g transform={`translate(${chip.x + chip.w / 2} ${chip.y + chip.h + 16})`}>
          <rect x="-66" y="-13" width="132" height="19" rx="5" fill="#101010" opacity="0.72" />
          <text fontSize={fs - 2} fill="#d6e7ee" textAnchor="middle">flash holds the sketch</text>
        </g>
        {ledOn && <circle cx={led.x} cy={led.y} r="9" fill="#ffb347" opacity="0.45" />}
        <circle cx={led.x} cy={led.y} r="4.5" fill={ledOn ? '#ffb347' : '#6b5a3a'} stroke="#fff" strokeWidth="1" />
        <g transform={`translate(${led.x + 10} ${led.y + 4})`}>
          <rect x="-3" y="-13" width="88" height="18" rx="5" fill="#101010" opacity="0.72" />
          <text fontSize={fs - 2} fill="#e8f2f6">LED on pin 13</text>
        </g>
        <Plug svgRef={svgRef} x={unoUsb.x} y={unoUsb.y} plugged={unoPlugged} onSet={setUnoPlug} label="Uno USB plug" />
        <g transform={`translate(16 ${B1.y + B1.h + 30})`}>
          <Stage x={0} y={0} fs={fs} text={`Start-up delay, about ${START_MS} ms`} state={uno === 'off' ? 'todo' : uno === 'starting' ? 'now' : 'done'} />
          <Stage x={0} y={24} fs={fs} text="Sketch runs: loop() forever" state={uno === 'running' ? 'done' : 'todo'} />
        </g>

        {/* ---- Pi ---- */}
        <text x={o2.x + 16} y={o2.y + 26} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>Raspberry Pi 5</text>
        <text x={o2.x + 16} y={o2.y + 44} fontSize={fs - 1} fill={ui.ink2}>Linux on a microSD card</text>
        <BoardImage board={PI5} x={B2.x} y={B2.y} k={K_PI} turn={PI_TURN} />
        <text x={soc.x + soc.w / 2} y={soc.y + soc.h / 2 + 4} fontSize={fs - 3} fill={ui.ink} textAnchor="middle">CPU</text>
        <rect x={sd.x - 2} y={sd.y - 2} width={sd.w + 4} height={sd.h + 4} rx="3" fill="none" stroke="#fff" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x={sd.x + sd.w + 6} y={B2.y - 6} fontSize={fs - 2} fill={ui.ink2}>microSD</text>
        <g {...pressable(shutdown, 'Pi power button: shut down')} transform={`translate(${btn.x - 4} ${btn.y - 4})`}>
          <rect x="-16" y="-16" width="40" height="40" rx="8" fill="transparent" />
          <circle cx="4" cy="4" r="11" fill={pi.s === 'running' || pi.s === 'booting' ? ui.accent : '#5d6b62'} stroke="#fff" strokeWidth="2" />
          <path d="M4,-2 L4,4 M-0.5,0.5 A6,6 0 1,0 8.5,0.5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </g>
        <text x={B2.x - 8} y={btn.y + 6} fontSize={fs - 2} fill={ui.ink2} textAnchor="end">power</text>
        {pi.s === 'cut' && (
          <g>
            <rect x={B2.x - 12} y={B2.y + B2.h / 2 - 13} width={B2.w + 24} height="26" rx="5" fill={ui.bad} />
            <text x={B2.x + B2.w / 2} y={B2.y + B2.h / 2 + 5} fontSize={fs - 1} fontWeight="800" fill="#fff" textAnchor="middle">SD card at risk</text>
          </g>
        )}
        <Plug svgRef={svgRef} x={piUsb.x} y={piUsb.y} plugged={piPlugged} onSet={setPiPlug} label="Raspberry Pi USB-C plug" />
        <g transform={`translate(${o2.x + 16} ${B2.y + B2.h + 22})`}>
          {PI_BOOT.map((t, i) => (
            <Stage key={t} x={0} y={i * 22} fs={fs} text={t} state={piStageState(i)} />
          ))}
        </g>
        {!narrow && <line x1={colW} x2={colW} y1="10" y2={H - 10} stroke={ui.grid} strokeWidth="2" />}
        {narrow && <line x1="10" x2={W - 10} y1={COL_H} y2={COL_H} stroke={ui.grid} strokeWidth="2" />}
      </svg>
      <div className={`fk-panel${unoMsg.tone ? ` fk-panel--${unoMsg.tone}` : ''}`} aria-live="polite">
        <p className="fk-panel__title">Uno</p>
        <p>{unoMsg.text}</p>
      </div>
      <div className={`fk-panel${piMsg.tone ? ` fk-panel--${piMsg.tone}` : ''}`} aria-live="polite">
        <p className="fk-panel__title">Raspberry Pi</p>
        <p>{piMsg.text}</p>
      </div>
    </FigureFrame>
  );
}
