import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { Chip, Clickable } from './parts.jsx';
import { fmt } from './format.js';
import { CELLS, stack } from './powerProjectsModel.js';

// Aha: cells in series add their voltages, but the capacity in mAh stays that of one cell (the same
// charge flows through every cell); the energy in Wh grows with the voltage. Each chemistry has its
// own full, nominal and empty voltage per cell, so a "3S" pack spans a wide range.
const W = 640;
const H = 370;
const MAXN = 4;
const CELL_H = 58;
const SX = 290; // centre of the stack
const BASE = 352; // bottom of the stack
const vy = linear([0, 17], [BASE, 76]); // the voltage scale on the right
const GX = 492;

function CellShape({ type, y, i }) {
  const pouch = type === 'lipo';
  const w = pouch ? 150 : 96;
  const body = (
    <g>
      <rect x={SX - w / 2} y={y + 8} width={w} height={CELL_H - 12} rx={pouch ? 4 : 10} fill={pouch ? '#c9ccd1' : type === 'liion' ? '#2457b5' : type === 'nimh' ? '#2a6b43' : '#2e1f14'} stroke={ui.ink} strokeWidth="1.5" />
      {!pouch && <rect x={SX - 12} y={y + 2} width={24} height={7} rx="2" fill="#c9ccd1" stroke={ui.ink} strokeWidth="1.2" />}
      {pouch && (
        <>
          <rect x={SX - 40} y={y + 1} width={10} height={9} fill="#c9ccd1" stroke={ui.ink} strokeWidth="1" />
          <rect x={SX + 30} y={y + 1} width={10} height={9} fill="#c9ccd1" stroke={ui.ink} strokeWidth="1" />
        </>
      )}
      <Label x={SX} y={y + CELL_H / 2 + 8} anchor="middle" size={13} color={pouch ? ui.ink : '#fff'} weight={700} stroke="none">
        {`cell ${i + 1}: ${CELLS[type].nominal} V`}
      </Label>
    </g>
  );
  return body;
}

export default function CellsInSeries() {
  const svgRef = useRef(null);
  const [type, setType] = useState('lipo');
  const [n, setN] = useState(2);
  const c = CELLS[type];
  const s = stack(type, n);
  const top = BASE - n * CELL_H;

  return (
    <FigureFrame
      title="Cells in series add their voltages"
      hint="Click a battery type, click the empty slot to add a cell, and click the top cell to take it away."
      caption="In series, the voltages add but the capacity in mAh stays that of one cell, because the same charge flows through every cell. The energy in Wh grows with the voltage. A pack of n lithium cells is called nS: 2S, 3S."
      illustrative="one example cell of each type, with values from its maker's data sheet; the alkaline capacity is read from the chart in Energizer's data sheet."
      description={`${n} × ${c.name} (${c.part}) in series: ${s.nominal.toFixed(1)} V nominal${s.full ? `, ${s.full.toFixed(1)} V full` : ''}, ${s.empty.toFixed(1)} V empty, ${c.mAh} mAh (${c.mAhNote}), ${s.wh.toFixed(1)} Wh.${s.maxA ? ` Maximum current ${s.maxA} A, ${s.cRate}C.` : ''}`}
      controls={
        <>
          <Readout label={`${n}${c.full ? 'S' : ' cells'} pack`} value={`${s.nominal.toFixed(1)} V nominal`} />
          <Readout label="Capacity" value={`${c.mAh.toLocaleString('en-GB')} mAh`} />
          <Readout label="Energy, V × Ah" value={fmt.wh(s.wh)} />
          <Readout label="Most current" value={s.maxA ? `${s.maxA} A (${s.cRate}C)` : 'falls at high current'} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A stack of battery cells in series and the stack's voltage range">
        {Object.entries(CELLS).map(([k, v], i) => (
          <Chip key={k} x={8 + i * 158} y={8} w={148} h={30} text={v.name} active={k === type} onClick={() => setType(k)} label={`${v.name}, ${v.part}`} />
        ))}
        <Label x={10} y={80} size={12} color={ui.ink} weight={700}>one cell</Label>
        <Label x={10} y={98} size={11}>{c.part}</Label>
        {c.full && <Label x={10} y={116} size={11}>full {c.full.toFixed(1)} V</Label>}
        <Label x={10} y={134} size={11}>nominal {c.nominal.toFixed(1)} V</Label>
        <Label x={10} y={152} size={11}>empty {c.empty.toFixed(1)} V</Label>
        <Label x={10} y={170} size={11}>{c.rechargeable ? 'rechargeable' : 'not rechargeable'}</Label>

        {/* the stack, bottom up */}
        {Array.from({ length: n }, (_, i) => {
          const y = BASE - (i + 1) * CELL_H;
          const isTop = i === n - 1 && n > 1;
          const shape = <CellShape type={type} y={y} i={i} />;
          return isTop ? (
            <Clickable key={i} onClick={() => setN(n - 1)} label={`Remove cell ${i + 1}`}>
              {shape}
              <circle cx={SX + 88} cy={y + CELL_H / 2 + 2} r="11" fill={ui.bad} />
              <path d={`M${SX + 82},${y + CELL_H / 2 + 2} h12`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
            </Clickable>
          ) : (
            <g key={i}>{shape}</g>
          );
        })}
        {n < MAXN && (
          <Clickable onClick={() => setN(n + 1)} label="Add a cell in series">
            <rect x={SX - 75} y={top - CELL_H + 8} width={150} height={CELL_H - 12} rx="8" fill={ui.paper} stroke={ui.accent} strokeWidth="2" strokeDasharray="6 4" />
            <Label x={SX} y={top - CELL_H / 2 + 7} anchor="middle" size={13} color={ui.accent} weight={700}>+ add a cell</Label>
          </Clickable>
        )}
        <Label x={SX - 104} y={BASE - 4} anchor="end" size={13} color={ui.ink} weight={700}>−</Label>
        <Label x={SX - 104} y={top + 20} anchor="end" size={13} color={ui.ink} weight={700}>+</Label>
        <path d={`M${SX - 96},${BASE - 2} H${SX - 86} V${top + 14} H${SX - 96}`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />
        <Label x={SX - 100} y={(BASE + top) / 2 + 4} anchor="end" size={13} color={ui.accent} weight={800}>{s.nominal.toFixed(1)} V</Label>

        {/* the pack's voltage range */}
        <Label x={GX - 20} y={64} size={12} color={ui.ink} weight={700}>pack voltage</Label>
        <line x1={GX} x2={GX} y1={vy(0)} y2={vy(17)} stroke={ui.ink2} strokeWidth="1.4" />
        {[0, 4, 8, 12, 16].map((v) => (
          <g key={v}>
            <line x1={GX - 5} x2={GX} y1={vy(v)} y2={vy(v)} stroke={ui.ink2} />
            <Label x={GX - 8} y={vy(v) + 4} anchor="end" size={11}>{v} V</Label>
          </g>
        ))}
        <rect x={GX + 4} y={vy(s.full ?? s.nominal)} width={26} height={vy(s.empty) - vy(s.full ?? s.nominal)} rx="4" fill={ui.accent} opacity="0.3" />
        {[
          ['full', s.full],
          ['nominal', s.nominal],
          ['empty', s.empty],
        ]
          .filter(([, v]) => v != null)
          .map(([name, v], k, arr) => {
            // keep the three labels apart when the range is small
            const yy = vy(v);
            const minGap = 17;
            const ly = k === 0 ? Math.min(yy, vy(arr[1]?.[1] ?? v) - minGap) : k === arr.length - 1 && arr.length === 3 ? Math.max(yy, vy(arr[1][1]) + minGap) : yy;
            return (
              <g key={name}>
                <line x1={GX + 2} x2={GX + 34} y1={yy} y2={yy} stroke={name === 'nominal' ? ui.accent : ui.ink} strokeWidth="2" />
                <Label x={GX + 40} y={ly + 4} size={12} color={name === 'nominal' ? ui.accent : ui.ink} weight={700}>
                  {name} {v.toFixed(1)} V
                </Label>
              </g>
            );
          })}
      </SchematicSvg>
    </FigureFrame>
  );
}
