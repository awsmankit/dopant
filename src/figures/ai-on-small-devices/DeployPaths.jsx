import { useId, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, materials } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { placeBoard } from '../kit/boards/place.js';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { SvgButton } from './parts.jsx';
import { useNarrow } from './layout.js';

// From training to a running model: one pipeline that branches to four kinds of target. Clicking a
// target lights its path and says which runtime runs the model, where the model is kept and what to
// install first. Facts from the LiteRT, Espressif, Raspberry Pi and Edge Impulse documentation.

const STEPS = [
  ['1. Train', 'on a computer', 'on a PC'],
  ['2. Convert', 'and quantize to int8', 'to int8'],
  ['3. Model file', 'small enough to ship', 'small file'],
];

const TARGETS = [
  {
    id: 'uno',
    name: 'Arduino Uno',
    sub: 'ATmega328P',
    ok: false,
    runtime: 'None that fits. 32 KB of flash and 2 KB of SRAM are too small even for the int8 keyword model (38,600 bytes).',
    store: 'Use the Uno to read sensors and let a bigger board run the model.',
    first: 'Pick an ESP32 or a Pico instead.',
  },
  {
    id: 'mcu',
    name: 'ESP32 or Pico',
    sub: 'microcontroller',
    ok: true,
    runtime: 'LiteRT for Microcontrollers (TensorFlow Lite Micro), compiled into your program. No operating system needed.',
    store: 'The model is a C array in flash; the numbers in flight sit in an SRAM block, the tensor arena.',
    first: "ESP32: Espressif's esp-tflite-micro examples (micro_speech, person_detection). Pico: Raspberry Pi's pico-tflmicro. Or let Edge Impulse build an Arduino library.",
  },
  {
    id: 'pi',
    name: 'Raspberry Pi 4 or 5',
    sub: 'Linux computer',
    ok: true,
    runtime: 'LiteRT in Python, or ONNX Runtime for models in the ONNX format. The Pi’s CPU does the MACs.',
    store: 'The model file sits on the SD card and is loaded into RAM.',
    first: 'pip install ai-edge-litert numpy (64-bit Raspberry Pi OS, in a virtual environment)',
  },
  {
    id: 'hat',
    name: 'Pi 5 + AI HAT+',
    sub: 'Hailo NPU',
    ok: true,
    runtime: "Hailo's software on the Pi sends the layers to the NPU (neural processing unit, 13 or 26 TOPS) over the Pi 5's PCIe port.",
    store: "A model built with Hailo's tools, or one from Hailo's model zoo.",
    first: 'sudo apt install dkms, then sudo apt install hailo-all and rpicam-apps',
  },
];

// Each target tile shows the real board behind a dark film; the ESP32-or-Pico tile shows one of each.
const TILE_ART = { uno: [['uno', 0]], mcu: [['esp32', 0], ['pico', 90]], pi: [['pi4', 0]], hat: [['pi5', 0]] };

/** Whole boards fitted into a tile (one per slice of it) on a dark ground, cropped to the tile's rounded corners. */
function TileBoards({ id, clip, x, y, w, h }) {
  const list = TILE_ART[id];
  const sw = w / list.length;
  return (
    <g clipPath={`url(#${clip})`} aria-hidden="true">
      <rect x={x} y={y} width={w} height={h} fill="#232326" />
      {list.map(([art, turn], i) => {
        const b = BOARD_ART[art];
        const one = placeBoard(b, { x: 0, y: 0, k: 1, turn });
        const k = Math.min((sw - 6) / one.w, (h - 6) / one.h);
        return (
          <g key={art} clipPath={list.length > 1 ? `url(#${clip}-${i})` : undefined}>
            <BoardImage board={b} x={x + i * sw + (sw - one.w * k) / 2} y={y + (h - one.h * k) / 2} k={k} turn={turn} />
          </g>
        );
      })}
      <rect x={x} y={y} width={w} height={h} fill="#101010" opacity="0.5" />
    </g>
  );
}

export default function DeployPaths() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svgRef, narrow] = useNarrow();
  const [sel, setSel] = useState('mcu');
  const t = TARGETS.find((x) => x.id === sel);

  const W = narrow ? 340 : 700;
  const fs = 14;
  const pad = 10;
  const gap = narrow ? 8 : 16;
  const stepW = (W - 2 * pad - 2 * gap) / 3;
  const stepH = 54;
  const tY = narrow ? 104 : 150;
  const cols = narrow ? 1 : 4;
  const tGap = 10;
  const busX = pad + 10;
  const tX0 = narrow ? pad + 28 : pad;
  const tW = narrow ? W - tX0 - pad : (W - 2 * pad - (cols - 1) * tGap) / cols;
  const tH = narrow ? 62 : 74;
  const rows = Math.ceil(TARGETS.length / cols);
  const H = tY + rows * (tH + 12) + 4;
  const fileX = pad + 2 * (stepW + gap) + stepW / 2;
  const convX = pad + stepW + gap + stepW / 2;

  return (
    <FigureFrame
      title="One model, four kinds of target"
      kind="interactive"
      hint="Click a board at the bottom to light its path and see what runs the model."
      caption="Train once, convert to a small int8 model, then run it with the runtime that suits the board. The AI HAT+ is the first board here with a chip built only for AI layers."
      illustrative={`boards are pictured for recognition only. ${boardCredits('uno', 'esp32', 'pico', 'pi4', 'pi5')}`}
      description={`Train, convert and quantize, then ship a model file to a target. Selected: ${t.name}. Runtime: ${t.runtime} Storage: ${t.store} First step: ${t.first}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Pipeline from training to four kinds of board">
        <defs>
          <marker id="dp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {STEPS.map(([a, b, bShort], i) => {
          const x = pad + i * (stepW + gap);
          return (
            <g key={a}>
              <rect x={x} y={14} width={stepW} height={stepH} rx="8" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
              <text x={x + stepW / 2} y={36} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{a}</text>
              <text x={x + stepW / 2} y={55} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{narrow ? bShort : b}</text>
              {i < 2 && <line x1={x + stepW + 1} x2={x + stepW + gap - 1} y1={14 + stepH / 2} y2={14 + stepH / 2} stroke={ui.ink2} strokeWidth="2" markerEnd="url(#dp-arrow)" />}
            </g>
          );
        })}

        {narrow && <path d={`M${fileX},${14 + stepH} V${14 + stepH + 10} H${busX}`} fill="none" stroke={ui.ink2} strokeWidth="2" />}
        {TARGETS.map((tg, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = tX0 + col * (tW + tGap);
          const y = tY + row * (tH + 12);
          const on = tg.id === sel;
          const fromX = tg.id === 'hat' ? convX : fileX;
          const fromY = 14 + stepH;
          const toX = x + tW / 2;
          const midY = (fromY + tY) / 2 + (tg.id === 'hat' ? 10 : 0);
          const stroke = on ? (tg.ok ? ui.accent : ui.bad) : ui.grid;
          return (
            <g key={tg.id}>
              {narrow ? (
                <path
                  d={`M${busX},${fromY + 10} V${y + tH / 2} H${x}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={on ? 3.5 : 2}
                  strokeDasharray={tg.ok ? undefined : '6 4'}
                />
              ) : (
                <path
                  d={`M${fromX},${fromY} C${fromX},${midY} ${toX},${midY} ${toX},${y}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={on ? 3.5 : 2}
                  strokeDasharray={tg.ok ? undefined : '6 4'}
                />
              )}
              {tg.id === 'hat' && !narrow && (
                <text x={(convX + toX) / 2 + 30} y={midY - 6} fontSize={fs - 2} fill={on ? ui.accent : ui.ink2}>{"Hailo's tools"}</text>
              )}
              <SvgButton onClick={() => setSel(tg.id)} label={`${tg.name}: show how a model runs on it`} pressed={on}>
                <clipPath id={`dp-${uid}-${tg.id}`}><rect x={x} y={y} width={tW} height={tH} rx="8" /></clipPath>
                {TILE_ART[tg.id].length > 1 && TILE_ART[tg.id].map((_, j, all) => (
                  <clipPath key={j} id={`dp-${uid}-${tg.id}-${j}`}><rect x={x + (j * tW) / all.length} y={y} width={tW / all.length} height={tH} /></clipPath>
                ))}
                <TileBoards id={tg.id} clip={`dp-${uid}-${tg.id}`} x={x} y={y} w={tW} h={tH} />
                <rect x={x} y={y} width={tW} height={tH} rx="8" fill="none" stroke={on ? ui.accent : 'none'} strokeWidth="4" />
                {tg.id === 'hat' && <rect x={x + tW - 66} y={y + tH - 30} width="24" height="24" rx="3" fill="#2b2b2e" stroke={materials.gold.color} />}
                <text x={x + 10} y={y + 28} fontSize={fs} fontWeight="800" fill="#fff">{tg.name}</text>
                <text x={x + 10} y={y + 50} fontSize={fs - 2} fill="#e8f2ea">{tg.sub}</text>
                <circle cx={x + tW - 16} cy={y + tH - 16} r="10" fill={tg.ok ? ui.ok : ui.bad} stroke="#fff" strokeWidth="1.5" />
                <text x={x + tW - 16} y={y + tH - 11.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{tg.ok ? '✓' : '✗'}</text>
              </SvgButton>
            </g>
          );
        })}
      </svg>
      <div className={`fk-panel ${t.ok ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{t.name}</p>
        <p><strong>Runs the model:</strong> {t.runtime}</p>
        <p><strong>Where it lives:</strong> {t.store}</p>
        <p><strong>First step:</strong> {t.ok && t.id !== 'mcu' ? <code>{t.first}</code> : t.first}</p>
      </div>
    </FigureFrame>
  );
}
