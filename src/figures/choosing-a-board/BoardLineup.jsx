import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui, materials } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { BOARDS, LINEUP, formatBytes, ratio } from './boardModel.js';
import { useWidth, pressable } from './boardParts.js';

// The four board outlines drawn to the same scale from their mechanical drawings, with the clock and
// RAM of each on log axes below. Clicking a board selects it; the panel lists its datasheet numbers.

const COLORS = { uno: '#1f6e8c', esp32: '#26262a', pico: materials.solderMask.color, pi: materials.solderMask.color };
const KB = 1024;
// Pico and ESP32 sit close on both axes, so their names lean away from each other.
const ANCHOR = { uno: 'middle', esp32: 'start', pico: 'end', pi: 'middle' };

function Outline({ id, b, x, base, k, selected, onPick, fs }) {
  const w = b.size.w * k;
  const h = b.size.h * k;
  const y = base - h;
  const ext = (b.size.extra ?? 0) * k;
  return (
    <g {...pressable(onPick, `${b.short}: ${b.size.w} by ${b.size.h} mm`, selected)}>
      <rect x={x - 4} y={y - ext - 4} width={w + 8} height={h + ext + 8} rx="8" fill="transparent" stroke={selected ? ui.accent : 'none'} strokeWidth="3" />
      {ext > 0 && <rect x={x + (w - 18 * k) / 2} y={y - ext} width={18 * k} height={ext + 4} rx="2" fill={materials.aluminium.color} stroke={ui.ink2} strokeWidth="0.8" />}
      <rect x={x} y={y} width={w} height={h} rx={Math.min(6, 3 * k)} fill={COLORS[id]} />
      {id === 'esp32' && <rect x={x + (w - 18 * k) / 2} y={y} width={18 * k} height={19 * k} rx="2" fill={materials.aluminium.color} />}
      {id === 'uno' && <rect x={x + w * 0.35} y={y + h * 0.55} width={w * 0.5} height={h * 0.12} rx="1.5" fill="#1d1d20" />}
      {id === 'pico' && <rect x={x + w * 0.27} y={y + h * 0.42} width={w * 0.46} height={w * 0.46} rx="1.5" fill="#1d1d20" />}
      {id === 'pi' && <rect x={x + w * 0.3} y={y + h * 0.4} width={w * 0.3} height={w * 0.3} rx="2" fill={materials.aluminium.color} />}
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
  const [sel, setSel] = useState('esp32');
  const [variant, setVariant] = useState({ uno: 'uno', esp32: 'esp32', pico: 'pico', pi: 'pi5' });
  const board = BOARDS[variant[sel]];

  const W = narrow ? 400 : 780;
  const fs = narrow ? 13 : 13;
  const k = narrow ? 1.75 : 2.6; // px per mm
  const gap = narrow ? 14 : 34;
  const base = 30 + 91 * k; // tallest outline (Pi, 85 mm, plus room for the ESP32 antenna)
  const widths = LINEUP.map((l) => BOARDS[l.variants[0]].size.w * k);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (LINEUP.length - 1);
  const x0 = (W - total) / 2;
  const xs = widths.map((_, i) => x0 + widths.slice(0, i).reduce((a, w) => a + w + gap, 0));

  const rowY1 = base + 2 * fs + 64;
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

  return (
    <FigureFrame
      title="Four boards to scale"
      kind="interactive"
      hint="Click a board to read its numbers; the dots below move to it."
      caption={`The boards are drawn to one scale from their makers' drawings. The axes below are logarithmic: each step is ten times the last. The smallest Raspberry Pi 5 has ${ratio(BOARDS.pi5.ram, BOARDS.uno.ram).toLocaleString('en-GB')} times the RAM of an Uno.`}
      description={`To scale: Arduino Uno ${BOARDS.uno.size.w} by ${BOARDS.uno.size.h} mm, ESP32-DevKitC ${BOARDS.esp32.size.w} by ${BOARDS.esp32.size.h} mm plus a ${BOARDS.esp32.size.extra} mm antenna, Pico ${BOARDS.pico.size.w} by ${BOARDS.pico.size.h} mm, Raspberry Pi ${BOARDS.pi5.size.w} by ${BOARDS.pi5.size.h} mm. Selected: ${board.name}, ${board.clockMHz} MHz, ${board.ramText ?? formatBytes(board.ram)} RAM, ${board.logicV} V logic, radio: ${board.radio}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four boards drawn to scale">
        {LINEUP.map((l, i) => (
          <Outline key={l.id} id={l.id} b={cur(l.id)} x={xs[i]} base={base} k={k} fs={fs} selected={sel === l.id} onPick={() => setSel(l.id)} />
        ))}
        <g transform={`translate(${W - 24 - bar} 22)`}>
          <line x1="0" x2={bar} y1="0" y2="0" stroke={ui.ink} strokeWidth="2" />
          <line x1="0" x2="0" y1="-4" y2="4" stroke={ui.ink} strokeWidth="2" />
          <line x1={bar} x2={bar} y1="-4" y2="4" stroke={ui.ink} strokeWidth="2" />
          <text x={bar / 2} y="-8" fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">10 mm</text>
        </g>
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
