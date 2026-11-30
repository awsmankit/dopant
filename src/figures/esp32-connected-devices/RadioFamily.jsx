import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { CHIPS, RADIOS, chipsWith } from './esp32Model.js';
import { clickable } from './clickable.js';

// Pick a chip to see which radios it has; pick a radio to see which chips have it.

export default function RadioFamily() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [chipId, setChipId] = useState('esp32');
  const [radioId, setRadioId] = useState(null);
  const chip = CHIPS.find((c) => c.id === chipId);
  const having = radioId ? chipsWith(radioId) : null;
  const radio = RADIOS.find((r) => r.id === radioId);

  const W = narrow ? 360 : 680;
  const fs = narrow ? 12.5 : 12.5;
  // chip tiles
  const perRow = narrow ? 4 : 7;
  const gap = 6;
  const tileW = (W - 24 - gap * (perRow - 1)) / perRow;
  const tileH = 38;
  const rows = Math.ceil(CHIPS.length / perRow);
  const tilesBottom = 12 + rows * (tileH + gap);

  // block diagram
  const cx = 14;
  const cy = tilesBottom + 26;
  const cw = W - 28;
  const pad = 14;
  const leftW = narrow ? cw - 2 * pad : 250;
  const cpuH = 52;
  const ramH = 40;
  const radioX = narrow ? cx + pad : cx + pad + leftW + 22;
  const radioW = narrow ? cw - 2 * pad : cw - 2 * pad - leftW - 22;
  const radioTop = narrow ? cy + pad + cpuH + 8 + ramH + 26 : cy + pad + 14;
  const rH = 34;
  const rGap = 7;
  const ch = (radioTop - cy) + RADIOS.length * (rH + rGap) - rGap + pad;
  const H = cy + ch + 10;

  const pickChip = (id) => {
    setChipId(id);
    setRadioId(null);
  };

  const description = radioId
    ? `${radio.label} is on: ${having.map((id) => CHIPS.find((c) => c.id === id).name).join(', ') || 'none'}.`
    : `${chip.name}: ${chip.cpu}, ${chip.sram}. Radios: ${RADIOS.filter((r) => chip.radios[r.id]).map((r) => `${r.label} (${chip.radios[r.id]})`).join(', ')}. ${chip.note}`;

  return (
    <FigureFrame
      title="One family, different radios"
      kind="interactive"
      hint="Click a chip to see its radios, or click a radio block to see which chips have it."
      caption="Every chip here is programmed the same way from the Arduino IDE, but they do not share one radio set. Check the radio before you buy."
      illustrative="the block diagram is a simplified map of the datasheet's functional blocks, not the chip's layout."
      description={description}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="ESP32 family chips and their radios">
        {CHIPS.map((c, i) => {
          const x = 12 + (i % perRow) * (tileW + gap);
          const y = 12 + Math.floor(i / perRow) * (tileH + gap);
          const sel = !radioId && c.id === chipId;
          const has = having?.includes(c.id);
          const fill = sel ? ui.accent : has ? ui.ok : having ? '#efe0c4' : '#fffaf0';
          const ink = sel || has ? '#fff' : having ? ui.ink2 : ui.ink;
          return (
            <g key={c.id} {...clickable(() => pickChip(c.id), `Show the radios of ${c.name}`, sel)}>
              <rect x={x} y={y} width={tileW} height={tileH} rx="7" fill={fill} stroke={sel ? ui.accent : ui.grid} strokeWidth="1.5" />
              <text x={x + tileW / 2} y={y + tileH / 2 + 4.5} textAnchor="middle" fontSize={narrow ? 12 : 12.5} fontWeight="700" fill={ink}>
                {c.name.replace('ESP32-', narrow ? '' : 'ESP32-')}
              </text>
            </g>
          );
        })}

        {/* the chip */}
        <text x={cx} y={cy - 8} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
          {chip.name}
          <tspan fontWeight="400" fill={ui.ink2}>{radioId ? '  (click a chip tile to go back)' : '  inside the chip'}</tspan>
        </text>
        <rect x={cx} y={cy} width={cw} height={ch} rx="10" fill="#3b3a3e" />
        <g>
          <rect x={cx + pad} y={cy + pad} width={leftW} height={cpuH} rx="6" fill="#5b5f74" />
          <text x={cx + pad + 10} y={cy + pad + 21} fontSize={fs} fontWeight="700" fill="#fff">Processor</text>
          <text x={cx + pad + 10} y={cy + pad + 40} fontSize={fs - 1} fill="#e8e2d6">{chip.cpu}</text>
          <rect x={cx + pad} y={cy + pad + cpuH + 8} width={leftW} height={ramH} rx="6" fill="#4d6a6a" />
          <text x={cx + pad + 10} y={cy + pad + cpuH + 8 + 25} fontSize={fs} fill="#fff">{chip.sram}</text>
        </g>
        {/* antenna */}
        <path d={`M ${cx + cw - 30} ${cy} v -14 l -6 -8 m 6 8 l 6 -8`} stroke={ui.ink} strokeWidth="2" fill="none" />
        <text x={radioX} y={radioTop - 6} fontSize={fs - 1} fill="#e8e2d6">Radios (2.4 GHz unless marked)</text>
        {RADIOS.map((r, i) => {
          const y = radioTop + i * (rH + rGap);
          const has = !!chip.radios[r.id];
          const sel = radioId === r.id;
          return (
            <g key={r.id} {...clickable(() => setRadioId(sel ? null : r.id), `${r.label}: show which chips have it`, sel)}>
              <rect x={radioX} y={y} width={radioW} height={rH} rx="6" fill={has ? (sel ? ui.ok : '#2a6b43') : '#57524c'} stroke={sel ? '#fff' : 'none'} strokeWidth="2" opacity={has ? 1 : 0.85} />
              <text x={radioX + 10} y={y + rH / 2 + 4.5} fontSize={fs} fontWeight="700" fill={has ? '#fff' : '#a59d90'}>
                {narrow ? r.short : r.label}
              </text>
              <text x={radioX + radioW - 10} y={y + rH / 2 + 4.5} textAnchor="end" fontSize={fs - 1} fill={has ? '#e9f5ec' : '#a59d90'}>
                {has ? chip.radios[r.id] : 'not on this chip'}
              </text>
              {!has && <line x1={radioX + 8} x2={radioX + 8 + (narrow ? 70 : 150)} y1={y + rH / 2} y2={y + rH / 2} stroke="#a59d90" strokeWidth="1.5" />}
            </g>
          );
        })}
      </svg>
      <div className={`fk-panel${radioId ? ' fk-panel--ok' : ''}`} aria-live="polite">
        {radioId ? (
          <>
            <p className="fk-panel__title">{radio.label}</p>
            <p>On: {having.map((id) => CHIPS.find((c) => c.id === id).name).join(', ')}.</p>
          </>
        ) : (
          <>
            <p className="fk-panel__title">{chip.name}</p>
            <p>{chip.note}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
