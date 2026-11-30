import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BLOCKS, blockPower, chipPower } from './powerModel.js';
import { SvgButton } from './parts.jsx';
import { useWidth } from './figureHelpers.js';

// A die with four matrix units and two SRAM banks. Clicking a block cycles it through running, clock
// gated (no switching, still leaking) and power gated (switched off). A bar beside the die stacks the
// chip's switching power on its leakage.

const NEXT = { run: 'clock-gated', 'clock-gated': 'power-gated', 'power-gated': 'run' };
const STATE_TEXT = { run: 'running', 'clock-gated': 'clock stopped', 'power-gated': 'power off' };
const DYN = ui.accent;
const LEAK = ui.blue;
const ORDER = ['mx1', 'mx2', 'sram1', 'mx3', 'mx4', 'sram2'];

function ClockWave({ x, y }) {
  return <path d={`M${x} ${y} h6 v-8 h6 v8 h6 v-8 h6 v8 h6`} fill="none" stroke={DYN} strokeWidth="2" />;
}

export default function GatingFloorplan() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [states, setStates] = useState({});
  const p = chipPower(BLOCKS, states);
  const byId = Object.fromEntries(BLOCKS.map((b) => [b.id, b]));

  const W = narrow ? 360 : 660;
  const die = narrow ? { x: 6, y: 10, w: 348, h: 250 } : { x: 14, y: 20, w: 420, h: 270 };
  const H = narrow ? 360 : 312;
  const gap = 10;
  const bw = (die.w - gap * 4) / 3;
  const bh = (die.h - gap * 3) / 2;
  const fs = narrow ? 14 : 13.5;

  // Bar: vertical beside the die when wide, horizontal underneath when narrow.
  const bar = narrow ? { x: 10, y: 300, len: 340, thick: 26 } : { x: 520, y: 40, len: 240, thick: 40 };
  const scale = (w) => (w / 100) * bar.len;

  const cycle = (id) => setStates((s) => ({ ...s, [id]: NEXT[s[id] ?? 'run'] }));
  const setAll = (state) => setStates(Object.fromEntries(BLOCKS.map((b) => [b.id, state])));

  return (
    <FigureFrame
      title="Switching power and leakage"
      kind="interactive"
      hint="Click a block on the die to stop its clock, click again to switch its power off, and once more to run it."
      caption="Stopping a block's clock removes its switching power, but its transistors still leak. Only switching the power off removes both, and then the block must wake up before it can work."
      illustrative="the 100 W chip and its split into 76 W switching and 24 W leakage are invented round numbers. Real splits depend on the process, the temperature and the design."
      description={`Six blocks: four matrix units and two SRAM banks. ${ORDER.map((id) => `${byId[id].label}: ${STATE_TEXT[states[id] ?? 'run']}`).join('; ')}. Switching power ${p.dyn} W, leakage ${p.leak} W, total ${p.total} W.`}
      controls={
        <>
          <Readout label="Switching (α·C·V²·f)" value={`${p.dyn} W`} />
          <Readout label="Leakage" value={`${p.leak} W`} />
          <Readout label="Chip total" value={`${p.total} W`} tone="good" />
          <Button onClick={() => setAll('run')}>All running</Button>
          <Button onClick={() => setAll('clock-gated')}>Stop all clocks</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A die of six blocks and a power bar">
        <rect x={die.x} y={die.y} width={die.w} height={die.h} rx="8" fill="#d9dde3" stroke={ui.ink2} strokeWidth="1.5" />
        {ORDER.map((id, i) => {
          const b = byId[id];
          const st = states[id] ?? 'run';
          const bp = blockPower(b, st);
          const x = die.x + gap + (i % 3) * (bw + gap);
          const y = die.y + gap + Math.floor(i / 3) * (bh + gap);
          const off = st === 'power-gated';
          const fill = st === 'run' ? '#fbd9b5' : off ? '#5d5047' : '#f6ecdc';
          const ink = off ? '#fff' : ui.ink;
          return (
            <SvgButton key={id} onClick={() => cycle(id)} label={`${b.label}: ${STATE_TEXT[st]}. Click to change.`} pressed={st !== 'run'}>
              <rect x={x} y={y} width={bw} height={bh} rx="6" fill={fill} stroke={st === 'run' ? DYN : ui.ink2} strokeWidth="2" strokeDasharray={st === 'clock-gated' ? '5 4' : undefined} />
              <text x={x + (narrow ? 7 : 10)} y={y + 22} fontSize={fs} fontWeight="800" fill={ink}>{narrow ? b.label.replace('Matrix unit', 'Matrix').replace('SRAM bank', 'SRAM') : b.label}</text>
              <text x={x + 10} y={y + 42} fontSize={fs - 1} fill={off ? '#eee' : ui.ink2}>{STATE_TEXT[st]}</text>
              {st === 'run' && <ClockWave x={x + 10} y={y + 66} />}
              {st === 'clock-gated' && <line x1={x + 10} x2={x + 40} y1={y + 62} y2={y + 62} stroke={ui.ink2} strokeWidth="2" />}
              <text x={x + 10} y={y + bh - 30} fontSize={fs - 1} fontWeight="700" fill={off ? '#bbb' : DYN}>{bp.dyn} W {narrow ? 'switch' : 'switching'}</text>
              <text x={x + 10} y={y + bh - 12} fontSize={fs - 1} fontWeight="700" fill={off ? '#bbb' : LEAK}>{bp.leak} W {narrow ? 'leak' : 'leaking'}</text>
            </SvgButton>
          );
        })}

        {narrow ? (
          <g>
            <text x={bar.x} y={bar.y - 10} fontSize="13" fontWeight="700" fill={ui.ink}>Chip power: {p.total} W of 100 W</text>
            <rect x={bar.x} y={bar.y} width={bar.len} height={bar.thick} fill="none" stroke={ui.grid} strokeWidth="1.5" />
            <rect x={bar.x} y={bar.y} width={scale(p.dyn)} height={bar.thick} fill={DYN} style={{ transition: 'width 0.25s' }} />
            <rect x={bar.x + scale(p.dyn)} y={bar.y} width={scale(p.leak)} height={bar.thick} fill={LEAK} style={{ transition: 'all 0.25s' }} />
            <text x={bar.x} y={bar.y + bar.thick + 18} fontSize="12.5" fontWeight="700" fill={DYN}>switching {p.dyn} W</text>
            <text x={bar.x + bar.len} y={bar.y + bar.thick + 18} textAnchor="end" fontSize="12.5" fontWeight="700" fill={LEAK}>leakage {p.leak} W</text>
          </g>
        ) : (
          <g>
            <text x={bar.x + bar.thick / 2} y={bar.y - 22} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>chip power</text>
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={bar.x - 6} x2={bar.x} y1={bar.y + bar.len - scale(v)} y2={bar.y + bar.len - scale(v)} stroke={ui.ink2} />
                <text x={bar.x - 10} y={bar.y + bar.len - scale(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v} W</text>
              </g>
            ))}
            <rect x={bar.x} y={bar.y} width={bar.thick} height={bar.len} fill="none" stroke={ui.grid} strokeWidth="1.5" />
            <rect x={bar.x} y={bar.y + bar.len - scale(p.leak)} width={bar.thick} height={scale(p.leak)} fill={LEAK} style={{ transition: 'all 0.25s' }} />
            <rect x={bar.x} y={bar.y + bar.len - scale(p.total)} width={bar.thick} height={scale(p.dyn)} fill={DYN} style={{ transition: 'all 0.25s' }} />
            {p.dyn > 0 && <text x={bar.x + bar.thick + 8} y={bar.y + bar.len - scale(p.leak) - scale(p.dyn) / 2 + 4} fontSize="12.5" fontWeight="700" fill={DYN}>switching</text>}
            {p.leak > 0 && <text x={bar.x + bar.thick + 8} y={bar.y + bar.len - scale(p.leak) / 2 + 4} fontSize="12.5" fontWeight="700" fill={LEAK}>leakage</text>}
            <text x={bar.x + bar.thick / 2} y={bar.y + bar.len + 26} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>{p.total} W</text>
          </g>
        )}
      </svg>
    </FigureFrame>
  );
}
