import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { log10 } from '../kit/scales.js';
import { BOARDS, LINEUP, formatBytes, ratio } from './boardModel.js';
import { useWidth, pressable } from './boardParts.js';
import BoardView from '../kit/boards3d/BoardView.jsx';
import { useBoardMode } from '../kit/boards3d/useBoardMode.js';

// The four boards to the same scale, with the clock and RAM of each on log axes below. The boards are 3D
// models on one cutting mat (kit/boards3d), orbitable; the 2D fallback (no WebGL, reduced motion, very
// small screens) draws them from their real artwork (kit/boards). Clicking a board, or its button,
// selects it; the panel lists its datasheet numbers.

// Each board is its real artwork (kit/boards), turned upright so the long side runs up the page.
const ART = { uno: 'uno', esp32: 'esp32', pico: 'pico', pico2: 'pico2', pi4: 'pi4', pi5: 'pi5' };
const TURN = { uno: 90, esp32: -90, pico: 0, pi: -90 };
const KB = 1024;
// Pico and ESP32 sit close on both axes, so their names lean away from each other.
const ANCHOR = { uno: 'middle', esp32: 'start', pico: 'end', pi: 'middle' };

function Outline({ id, variant, b, x, base, k, selected, onPick, fs }) {
  const w = b.size.w * k;
  const h = b.size.h * k;
  const y = base - h;
  const ext = (b.size.extra ?? 0) * k;
  return (
    <g {...pressable(onPick, `${b.short}: ${b.size.w} by ${b.size.h} mm`, selected)}>
      <rect x={x - 4} y={y - ext - 4} width={w + 8} height={h + ext + 8} rx="8" fill="transparent" stroke={selected ? ui.accent : 'none'} strokeWidth="3" />
      <BoardImage board={BOARD_ART[ART[variant]]} x={x} y={y} k={k} turn={TURN[id]} />
      <text x={x + w / 2} y={base + fs + 6} fontSize={fs} fontWeight={selected ? 800 : 600} fill={selected ? ui.accent : ui.ink} textAnchor="middle">
        {b.short}
      </text>
      <text x={x + w / 2} y={base + 2 * fs + 8} fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">
        {`${b.size.w} × ${b.size.h} mm`}
      </text>
    </g>
  );
}

function LogRow({ x0, x1, y, label, scale, ticks, points, sel, fs }) {
  return (
    <g>
      <text x={x0} y={y - 18} fontSize={fs} fontWeight="700" fill={ui.ink}>{label}</text>
      <line x1={x0} x2={x1} y1={y} y2={y} stroke={ui.ink2} strokeWidth="1.5" />
      {ticks.map(([v, t]) => (
        <g key={t}>
          <line x1={scale(v)} x2={scale(v)} y1={y - 4} y2={y + 4} stroke={ui.ink2} />
          <text x={scale(v)} y={y + fs + 6} fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">{t}</text>
        </g>
      ))}
      {points.map((p) => (
        <circle key={p.id} cx={scale(p.v)} cy={y} r={p.id === sel ? 7 : 5} fill={p.id === sel ? ui.accent : ui.ink2} stroke="#fff" strokeWidth="1.5" />
      ))}
      {points.map((p) => (
        <text key={`n-${p.id}`} x={scale(p.v) + (ANCHOR[p.id] === 'start' ? 4 : ANCHOR[p.id] === 'end' ? -4 : 0)} y={y + 2 * fs + 8} fontSize={fs - 1} fontWeight={p.id === sel ? 800 : 600} fill={p.id === sel ? ui.accent : ui.ink2} textAnchor={ANCHOR[p.id]}>
          {p.name}
        </text>
      ))}
      {points
        .filter((p) => p.id === sel)
        .map((p) => (
          <text key={p.id} x={scale(p.v)} y={y - 10} fontSize={fs} fontWeight="800" fill={ui.accent} textAnchor="middle">
            {p.text}
          </text>
        ))}
    </g>
  );
}

export default function BoardLineup() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const mode = useBoardMode();
  const flat = !mode.show3d;
  const [sel, setSel] = useState('esp32');
  const [variant, setVariant] = useState({ uno: 'uno', esp32: 'esp32', pico: 'pico', pi: 'pi5' });
  const board = BOARDS[variant[sel]];

  const W = narrow ? 400 : 780;
  const fs = narrow ? 13 : 13;
  const k = narrow ? 1.75 : 2.6; // px per mm
  const gap = narrow ? 14 : 34;
  const base = flat ? 30 + 91 * k : 0; // tallest outline (Pi, 85 mm, plus room for the ESP32 antenna)
  const widths = LINEUP.map((l) => BOARDS[l.variants[0]].size.w * k);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (LINEUP.length - 1);
  const x0 = (W - total) / 2;
  const xs = widths.map((_, i) => x0 + widths.slice(0, i).reduce((a, w) => a + w + gap, 0));

  const rowY1 = flat ? base + 2 * fs + 64 : 44;
  const rowY2 = rowY1 + 84;
  const H = rowY2 + 46;
  const ax0 = 24;
  const ax1 = W - 24;
  const clock = log10([10, 10000], [ax0, ax1]);
  const ram = log10([KB, 16 * KB ** 3], [ax0, ax1]);
  const cur = (id) => BOARDS[variant[id]];
  const clockPts = LINEUP.map((l) => ({ id: l.id, name: cur(l.id).short, v: cur(l.id).clockMHz, text: `${cur(l.id).clockMHz} MHz` }));
  const ramPts = LINEUP.map((l) => ({ id: l.id, name: cur(l.id).short, v: cur(l.id).ram, text: cur(l.id).ramText ?? formatBytes(cur(l.id).ram) }));
  const bar = 10 * k;
  const lineup = LINEUP.find((l) => l.id === sel);

  const models = LINEUP.map((l) => {
    const b = cur(l.id);
    return { key: l.id, layout: ART[variant[l.id]], turn: TURN[l.id], label: b.short, name: `${b.short}: ${b.size.w} by ${b.size.h} mm`, short: b.short };
  });
  return (
    <FigureFrame
      title="Four boards to scale"
      kind={flat ? 'interactive' : '3d'}
      hint={flat ? 'Click a board to read its numbers; the dots below move to it.' : 'Click a board to read its numbers; the dots below move to it. Drag to turn the table, scroll or pinch to zoom.'}
      caption={`The boards are ${flat ? 'drawn' : 'modelled'} to one scale from their makers' drawings${flat ? '' : ', on a mat with a 10 mm grid'}. The axes below are logarithmic: each step is ten times the last. The smallest Raspberry Pi 5 has ${ratio(BOARDS.pi5.ram, BOARDS.uno.ram).toLocaleString('en-GB')} times the RAM of an Uno.`}
      illustrative={flat ? boardCredits('uno', 'esp32', 'pico', 'pico2', 'pi4', 'pi5') : `outlines, connector positions and heights from the makers' drawings and datasheets; small parts are printed flat. Each board rests on its own pins, as it would on a table. Printed tops: ${boardCredits('uno', 'esp32', 'pico', 'pico2', 'pi4', 'pi5')}`}
      description={`To scale: Arduino Uno ${BOARDS.uno.size.w} by ${BOARDS.uno.size.h} mm, ESP32-DevKitC ${BOARDS.esp32.size.w} by ${BOARDS.esp32.size.h} mm plus a ${BOARDS.esp32.size.extra} mm antenna, Pico ${BOARDS.pico.size.w} by ${BOARDS.pico.size.h} mm, Raspberry Pi ${BOARDS.pi5.size.w} by ${BOARDS.pi5.size.h} mm. Selected: ${board.name}, ${board.clockMHz} MHz, ${board.ramText ?? formatBytes(board.ram)} RAM, ${board.logicV} V logic, radio: ${board.radio}.`}
    >
      <BoardView
        mode={mode}
        kind="lineup"
        fallback={null}
        aspect="16 / 8"
        aspectNarrow="16 / 11"
        boards={models}
        parts={models.map((m) => ({ id: m.key, name: m.name, short: m.short }))}
        listLabel="Boards"
        selected={sel}
        onSelect={setSel}
        label="3D models of an Arduino Uno, an ESP32-DevKitC, a Raspberry Pi Pico and a Raspberry Pi on one mat, to the same scale. Drag to turn the view, scroll or pinch to zoom, click a board to select it; the board buttons below do the same with a keyboard."
      />
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={flat ? 'Four boards drawn to scale' : 'Clock and RAM of the four boards on logarithmic axes'}>
        {flat && LINEUP.map((l, i) => (
          <Outline key={l.id} id={l.id} variant={variant[l.id]} b={cur(l.id)} x={xs[i]} base={base} k={k} fs={fs} selected={sel === l.id} onPick={() => setSel(l.id)} />
        ))}
        {flat && (
          <g transform={`translate(${W - 24 - bar} 22)`}>
            <line x1="0" x2={bar} y1="0" y2="0" stroke={ui.ink} strokeWidth="2" />
            <line x1="0" x2="0" y1="-4" y2="4" stroke={ui.ink} strokeWidth="2" />
            <line x1={bar} x2={bar} y1="-4" y2="4" stroke={ui.ink} strokeWidth="2" />
            <text x={bar / 2} y="-8" fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">10 mm</text>
          </g>
        )}
        <LogRow x0={ax0} x1={ax1} y={rowY1} fs={fs} label="Clock" scale={clock} sel={sel} points={clockPts} ticks={[[10, '10 MHz'], [100, '100 MHz'], [1000, '1 GHz'], [10000, '10 GHz']]} />
        <LogRow x0={ax0} x1={ax1} y={rowY2} fs={fs} label="RAM" scale={ram} sel={sel} points={ramPts} ticks={[[KB, '1 KB'], [KB ** 2, '1 MB'], [KB ** 3, '1 GB']]} />
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{board.name}</p>
        {lineup.variants.length > 1 && (
          <Segmented
            label="Version"
            value={variant[sel]}
            options={lineup.variants.map((v) => ({ value: v, label: BOARDS[v].short }))}
            onChange={(v) => setVariant((s) => ({ ...s, [sel]: v }))}
          />
        )}
        <p><b>Chip:</b> {board.chip}, {board.cpu}, {board.clockMHz} MHz</p>
        <p><b>Memory:</b> {board.ramText ?? formatBytes(board.ram)} RAM; {board.storage}</p>
        <p><b>Logic level:</b> {board.logicV} V. <b>Radio:</b> {board.radio}</p>
        <p><b>You write:</b> {board.languages}</p>
        <p className="fk-panel__meta">{board.extra}</p>
      </div>
    </FigureFrame>
  );
}
