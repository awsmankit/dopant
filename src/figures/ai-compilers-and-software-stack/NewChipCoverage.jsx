import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BLOCK_FOR_CHIP, CHIP_SOFTWARE, chipCoverage } from './compilerModel.js';
import { SvgButton } from './parts.jsx';

// One transformer block on a brand-new chip. Switch the chip's software pieces on and off: each
// operation runs on the chip only if some piece can produce a kernel for it; otherwise it drops to the
// host CPU, and the activations are copied across every time the work changes side.

const W = 560;
const H = 250;
const COL0 = 66;
const STEP = 44;
const TILE = 40;
const CHIP_Y = 84;
const HOST_Y = 182;
const LANE_H = 54;
const SHORT = ['norm', 'QKV', 'rotary', 'attn', 'out', 'add', 'norm', 'up', 'GELU', 'down', 'add'];

export default function NewChipCoverage() {
  const [have, setHave] = useState({ driver: true, library: true, compiler: false });
  const [last, setLast] = useState('library');
  const r = chipCoverage(have);
  const toggle = (id) => {
    setHave((h) => ({ ...h, [id]: !h[id] }));
    setLast(id);
  };
  const piece = CHIP_SOFTWARE.find((p) => p.id === last);
  const cx = (i) => COL0 + i * STEP + TILE / 2;

  const switches = [];
  const seq = [true, ...r.onChip, true];
  if (r.count > 0) {
    for (let i = 0; i + 1 < seq.length; i++) if (seq[i] !== seq[i + 1]) switches.push({ x: COL0 + i * STEP - 2, down: seq[i] });
  }

  return (
    <FigureFrame
      title="A new chip runs only what its software covers"
      kind="interactive"
      hint="Click the three software pieces at the top to switch them on and off."
      caption="A matrix-multiply library puts the heaviest operations on the new chip, but every other operation falls back to the host and costs two copies. Only a compiler backend can produce kernels for every operation, and nothing runs at all without a driver."
      illustrative="a generic transformer block; which operations a real library covers varies by vendor."
      description={`Software present: ${CHIP_SOFTWARE.filter((p) => have[p.id]).map((p) => p.name).join(', ') || 'none'}. ${r.count} of ${BLOCK_FOR_CHIP.length} operations run on the new chip; ${r.transfers} copies between chip and host. On the host: ${BLOCK_FOR_CHIP.filter((_, i) => !r.onChip[i]).map((o) => o.name).join(', ') || 'nothing'}.`}
      controls={
        <>
          <Readout label="Operations on the new chip" value={`${r.count} of ${BLOCK_FOR_CHIP.length}`} tone={r.count === BLOCK_FOR_CHIP.length ? 'good' : 'bad'} />
          <Readout label="Copies, chip ⇄ host" value={r.transfers} tone={r.transfers ? 'bad' : 'good'} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The block's operations on the new chip or on the host">
        {CHIP_SOFTWARE.map((p, i) => {
          const on = have[p.id];
          const x = 10 + i * 182;
          return (
            <SvgButton key={p.id} label={`${p.name}: ${on ? 'on' : 'off'}`} pressed={on} onActivate={() => toggle(p.id)}>
              <rect x={x} y={8} width={174} height={34} rx="8" fill={on ? ui.ink : ui.paper} stroke={on ? ui.ink : ui.accent} strokeWidth="2" strokeDasharray={on ? 'none' : '5 3'} />
              <text x={x + 14} y={30} fontSize="14" fontWeight="800" fill={on ? ui.paper : ui.accent}>{on ? '✓' : '+'}</text>
              <text x={x + 32} y={30} fontSize="13.5" fontWeight="700" fill={on ? ui.paper : ui.ink}>{p.name}</text>
            </SvgButton>
          );
        })}

        <rect x={6} y={CHIP_Y - 8} width={W - 12} height={LANE_H + 16} rx="10" fill="#e4f0e6" stroke={ui.ok} strokeWidth="1.5" />
        <rect x={6} y={HOST_Y - 8} width={W - 12} height={LANE_H + 16} rx="10" fill="#f3e3c6" stroke={ui.ink2} strokeWidth="1.5" />
        <text x={14} y={CHIP_Y + 22} fontSize="12.5" fontWeight="800" fill={ui.ok}>new</text>
        <text x={14} y={CHIP_Y + 38} fontSize="12.5" fontWeight="800" fill={ui.ok}>chip</text>
        <text x={14} y={HOST_Y + 22} fontSize="12.5" fontWeight="800" fill={ui.ink2}>host</text>
        <text x={14} y={HOST_Y + 38} fontSize="12.5" fontWeight="800" fill={ui.ink2}>CPU</text>

        {switches.map((s, i) => (
          <g key={`s${i}`}>
            <line x1={s.x} x2={s.x} y1={CHIP_Y + LANE_H + 6} y2={HOST_Y - 6} stroke={ui.bad} strokeWidth="2.5" />
            <path d={s.down ? `M${s.x - 5} ${HOST_Y - 12} L${s.x} ${HOST_Y - 4} L${s.x + 5} ${HOST_Y - 12} z` : `M${s.x - 5} ${CHIP_Y + LANE_H + 12} L${s.x} ${CHIP_Y + LANE_H + 4} L${s.x + 5} ${CHIP_Y + LANE_H + 12} z`} fill={ui.bad} />
          </g>
        ))}
        {switches.length > 0 && (
          <text x={12} y={(CHIP_Y + LANE_H + HOST_Y) / 2 + 4} fontSize="12" fontWeight="700" fill={ui.bad}>copies</text>
        )}

        {BLOCK_FOR_CHIP.map((op, i) => {
          const on = r.onChip[i];
          const y = on ? CHIP_Y : HOST_Y;
          const mm = op.kind === 'matmul';
          return (
            <g key={`o${i}`} style={{ transition: 'transform 300ms' }}>
              <rect x={COL0 + i * STEP} y={y} width={TILE} height={LANE_H} rx="6" fill={on ? ui.ok : '#fff'} stroke={on ? ui.ok : ui.ink2} strokeWidth={mm ? 2.6 : 1.3} />
              <text x={cx(i)} y={y + LANE_H / 2 + 4} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>{SHORT[i]}</text>
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{piece.name}{have[piece.id] ? '' : ' (off)'}</p>
        <p>{piece.does}</p>
      </div>
    </FigureFrame>
  );
}
