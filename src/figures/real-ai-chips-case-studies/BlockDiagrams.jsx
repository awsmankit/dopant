import { useId, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { CHIPS, CHIP } from './chipsModel.js';
import { DIAGRAMS, VIEW, largestMemory, placeDiagram } from './diagramData.js';
import { Clickable, RacStyle } from './chipParts.jsx';
import { useNarrow } from './useNarrow.js';

// Aha: the four designs spend their silicon differently, and the biggest store of memory sits in a
// different place: on a card (TPU v1), in stacks beside the chip (TPU v4, H100) or on the wafer itself.

const KIND = {
  compute: { fill: '#fde3cf', stroke: ui.accent },
  memory: { fill: '#dbe5f6', stroke: ui.blue },
  offmem: { fill: '#dbe5f6', stroke: ui.blue },
  link: { fill: '#dcefe2', stroke: ui.ok },
  control: { fill: '#efe0c4', stroke: ui.ink2 },
  host: { fill: '#efe0c4', stroke: ui.ink2 },
};

function Decor({ b }) {
  if (b.stacks && b.horizontal) {
    const top = b.y + 60;
    const w = (b.w - 24) / b.stacks;
    return Array.from({ length: b.stacks }, (_, i) => (
      <rect key={i} x={b.x + 12 + i * w + 3} y={top} width={w - 6} height={b.h - 92} rx="3" fill="#b9cbea" stroke={ui.blue} strokeWidth="1" />
    ));
  }
  if (b.stacks) {
    const top = b.y + 74;
    const h = (b.h - 82 - (b.largest ? 26 : 0)) / b.stacks;
    return Array.from({ length: b.stacks }, (_, i) => (
      <rect key={i} x={b.x + 16} y={top + i * h + 3} width={b.w - 32} height={h - 6} rx="3" fill="#b9cbea" stroke={ui.blue} strokeWidth="1" />
    ));
  }
  if (!b.grid) return null;
  const [cols, rows] = b.grid;
  const top = b.y + (b.sub.includes('|') ? 62 : 48);
  const gw = b.w - 16;
  const gh = b.y + b.h - (b.largest ? 32 : 8) - top;
  const cw = gw / cols;
  const ch = gh / rows;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(<rect key={`${r}-${c}`} x={b.x + 8 + c * cw + 1} y={top + r * ch + 1} width={Math.max(1, cw - 2)} height={Math.max(1, ch - 2)} rx="1.5" fill={b.kind === 'memory' ? '#b9cbea' : '#f6c39d'} />);
    }
  }
  return cells;
}

export default function BlockDiagrams() {
  const uid = useId().replace(/:/g, '');
  const [chipId, setChipId] = useState('tpuv1');
  const [sel, setSel] = useState(() => largestMemory('tpuv1').block.id);
  const d = DIAGRAMS[chipId];
  const chip = CHIP[chipId];
  const block = d.blocks.find((b) => b.id === sel) ?? d.blocks[0];
  const big = largestMemory(chipId);
  const narrow = useNarrow();
  const L = placeDiagram(chipId, narrow);

  const switchChip = (id) => {
    setChipId(id);
    setSel(largestMemory(id).block.id);
  };

  return (
    <FigureFrame
      title="Where each chip keeps its memory"
      kind="interactive"
      hint="Pick a chip, then click any block of its diagram to see what it is and how big it is."
      caption="Blue boxes are memory, orange compute, green links. Three chips keep their biggest memory outside the chip; only the wafer keeps it all on the silicon."
      illustrative="boxes are arranged for reading, not to scale or to the real floorplan. Values from each chip’s paper or whitepaper; the H100 bandwidth from its datasheet."
      description={`${d.title}. Blocks: ${d.blocks.map((b) => `${b.label.replace('|', ' ')} (${b.sub.replace('|', ', ')})${b.x >= VIEW.outsideX ? ', outside the chip' : ''}`).join('; ')}. Largest memory: ${big.block.label.replace('|', ' ')}, ${big.onChip ? 'on the chip' : 'outside the chip'}. Selected: ${block.label.replace('|', ' ')}. ${block.detail}`}
      controls={
        <>
          <Segmented label="Chip" value={chipId} options={CHIPS.map((c) => ({ value: c.id, label: c.name }))} onChange={switchChip} />
          <Readout label="On-chip memory" value={chip.onChip.text} />
          <Readout label="Largest memory sits" value={big.onChip ? 'on the chip' : 'outside the chip'} tone={big.onChip ? 'good' : undefined} />
        </>
      }
    >
      <RacStyle />
      <svg className="fk-svg" style={{ maxWidth: 640, margin: '0 auto' }} viewBox={`0 0 ${L.w} ${L.h}`} role="group" aria-label={`Block diagram: ${d.title}`}>
        <defs>
          <marker id={`ah-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink} />
          </marker>
        </defs>
        <text x="12" y="20" fontSize="14" fontWeight="800" fill={ui.ink}>{d.title}</text>
        <rect x="10" y="44" width={VIEW.chipRight - 10} height={VIEW.h - 50 + 4} rx="12" fill="#fff6e8" stroke={ui.ink} strokeWidth="2" />
        <text x="18" y="39" fontSize="12" fontWeight="700" fill={ui.ink2}>ON THE CHIP</text>
        <text x={L.outside.x} y={L.outside.y} fontSize="12" fontWeight="700" fill={ui.ink2} textAnchor={L.outside.anchor}>OUTSIDE THE CHIP</text>
        {L.arrows.map((a, i) => (
          <line key={i} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke={ui.ink} strokeWidth="2" markerStart={`url(#ah-${uid})`} markerEnd={`url(#ah-${uid})`} />
        ))}
        {L.blocks.map((b) => {
          const k = KIND[b.kind];
          const on = b.id === block.id;
          const labels = b.label.split('|');
          const subs = b.sub.split('|');
          const small = b.w <= 124 && !b.horizontal;
          const cx = b.x + b.w / 2;
          return (
            <Clickable
              key={`${chipId}-${b.id}`}
              label={`${b.label.replace('|', ' ')}, ${b.sub.replace('|', ', ')}. Show details`}
              pressed={on}
              onClick={() => setSel(b.id)}
              ring={{ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8, r: 10 }}
            >
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill={k.fill} stroke={k.stroke} strokeWidth={on ? 4 : 1.8} strokeDasharray={b.kind === 'offmem' ? '7 4' : undefined} />
              <Decor b={b} />
              {labels.map((t, i) => (
                <text key={t} x={cx} y={b.y + 20 + i * 17} textAnchor="middle" fontSize={small ? 14 : 15} fontWeight="800" fill={ui.ink}>{t}</text>
              ))}
              {subs.map((t, i) => (
                <text key={t} x={cx} y={b.y + 20 + labels.length * 17 + i * 15} textAnchor="middle" fontSize="12.5" fill={ui.ink2}>{t}</text>
              ))}
              {b.largest && (
                <g>
                  <rect x={cx - 52} y={b.y + b.h - 26} width="104" height="20" rx="10" fill={ui.ink} />
                  <text x={cx} y={b.y + b.h - 12} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.paper}>most memory</text>
                </g>
              )}
            </Clickable>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': KIND[block.kind].stroke }}>
        <p className="fk-panel__title">{block.label.replace('|', ' ')}: {block.sub.replace('|', ', ')}</p>
        <p>{block.detail}</p>
      </div>
    </FigureFrame>
  );
}
