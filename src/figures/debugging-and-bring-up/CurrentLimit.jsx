import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { log10, linear } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import Knob from '../signals-and-oscilloscope/Knob.jsx';
import { benchSupply, LIMITS, SUPPLY, healthyOhms } from './debugModel.js';

// A bench supply set to 5 V feeding a board. The learner turns the current-limit knob on the supply's
// front panel. On a healthy board nothing changes; on a board with an 18 Ω fault the limit is all that
// stands between the fault and 1.4 W, and V ÷ I on the display tells you it is a fault, not a load.

const mA = (a) => (a >= 1 ? `${a.toFixed(2)} A` : `${Math.round(a * 1000)} mA`);
const power = (w) => (w >= 1 ? `${w.toFixed(2)} W` : `${(w * 1000).toFixed(w < 0.1 ? 1 : 0)} mW`);
const ohms = (r) => (r >= 1000 ? `${(r / 1000).toFixed(1)} kΩ` : `${r.toFixed(r < 10 ? 1 : 0)} Ω`);

export default function CurrentLimit() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [idx, setIdx] = useState(LIMITS.indexOf(SUPPLY.suggestedLimit));
  const [board, setBoard] = useState('short');
  const limit = LIMITS[idx];
  const r = board === 'short' ? SUPPLY.faultOhms : healthyOhms;
  const s = benchSupply(SUPPLY.vSet, limit, r);
  const full = benchSupply(SUPPLY.vSet, 10, r);
  const heat = board === 'short' ? Math.min(1, s.p / full.p) : 0;

  const W = narrow ? 400 : 780;
  const sup = narrow ? { x: 20, y: 20, w: 360, h: 236 } : { x: 14, y: 24, w: 330, h: 236 };
  const brd = narrow ? { x: 60, y: 310, w: 300, h: 120 } : { x: 420, y: 24, w: 340, h: 118 };
  const plot = narrow ? { x: 60, y: 480, w: 300, h: 140 } : { x: 440, y: 182, w: 300, h: 100 };
  const H = narrow ? plot.y + plot.h + 44 : 320;
  const fs = narrow ? 16 : 13;

  // power in the board against the limit setting
  const px = log10([LIMITS[0], LIMITS.at(-1)], [plot.x, plot.x + plot.w]);
  const pmax = board === 'short' ? 1.5 : 0.03;
  const py = linear([0, pmax], [plot.y + plot.h, plot.y]);
  const curve = Array.from({ length: 81 }, (_, i) => {
    const lim = LIMITS[0] * (LIMITS.at(-1) / LIMITS[0]) ** (i / 80);
    return [px(lim), py(benchSupply(SUPPLY.vSet, lim, r).p)];
  });
  const cx = narrow ? sup.x + sup.w - 90 : sup.x + sup.w - 90;
  const knobY = sup.y + 176;
  const termX = sup.x + sup.w - 26;
  const termY = sup.y + 54;
  const faultX = brd.x + brd.w * 0.62;
  const faultY = brd.y + brd.h * 0.55;

  return (
    <FigureFrame
      title="Why the first power-on has a current limit"
      kind="interactive"
      hint="Turn the current-limit knob on the supply up, and watch the power going into the fault."
      caption={`With the limit at 50 mA the shorted board pulls the supply down to 0.9 V and the fault gets 45 mW. Turn it past ${Math.round((SUPPLY.vSet / SUPPLY.faultOhms) * 1000)} mA and the fault gets the full 5 V and 1.39 W. The display also diagnoses the board: 0.9 V at 50 mA is 18 Ω, a fault and not a load.`}
      illustrative="The board is modelled as a fixed resistance: 1.7 kΩ for the healthy board's 3 mA, 18 Ω for the fault. Real chips and shorts are not linear, but the supply behaves this way."
      description={`Bench supply set to 5 V with a ${mA(limit)} limit, driving the ${board === 'short' ? 'board with an 18 ohm fault' : 'healthy board'}. The supply is in ${s.mode === 'CC' ? 'constant current, limiting' : 'constant voltage'} mode and shows ${s.v.toFixed(2)} V and ${mA(s.i)}; ${power(s.p)} goes into the board; V divided by I is ${ohms(s.rSeen)}.`}
      controls={
        <>
          <Segmented
            label="Board on the bench"
            value={board}
            options={[{ value: 'short', label: 'Has a short' }, { value: 'healthy', label: 'Healthy' }]}
            onChange={setBoard}
          />
          <Readout label="V ÷ I" value={ohms(s.rSeen)} tone={board === 'short' ? 'bad' : 'good'} />
          <Readout label={board === 'short' ? 'Power in the fault' : 'Power in the board'} value={power(s.p)} tone={board === 'short' && s.p > 0.2 ? 'bad' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bench supply with a current-limit knob, wired to a board">
        {/* bench supply */}
        <rect x={sup.x} y={sup.y} width={sup.w} height={sup.h} rx="10" fill="#d9d3c5" stroke={ui.ink} strokeWidth="1.5" />
        <text x={sup.x + 14} y={sup.y + 20} fontSize={fs - 1} fontWeight="800" fill={ui.ink2} letterSpacing="0.05em">BENCH SUPPLY</text>
        <rect x={sup.x + 14} y={sup.y + 30} width={narrow ? 200 : 170} height="84" rx="6" fill="#1f2a22" />
        <text x={sup.x + 24} y={sup.y + 66} fontSize="28" fontWeight="700" fill="#9df0a8" fontFamily="var(--mono)">{`${s.v.toFixed(2)} V`}</text>
        <text x={sup.x + 24} y={sup.y + 104} fontSize="28" fontWeight="700" fill="#ffcf7a" fontFamily="var(--mono)">{s.i >= 1 ? `${s.i.toFixed(2)} A` : `${(s.i * 1000).toFixed(s.i < 0.01 ? 1 : 0)} mA`}</text>
        {['CV', 'CC'].map((m, i) => {
          const on = s.mode === m;
          const lx = sup.x + (narrow ? 236 : 206);
          const ly = sup.y + 46 + i * 34;
          return (
            <g key={m}>
              <circle cx={lx} cy={ly} r="8" fill={on ? (m === 'CC' ? '#ff4a2a' : '#4ad66a') : '#6d675c'} />
              <text x={lx + 14} y={ly + 5} fontSize={fs} fontWeight="800" fill={on ? ui.ink : ui.ink2}>{m}</text>
            </g>
          );
        })}
        <text x={sup.x + 14} y={sup.y + 132} fontSize={fs - 1} fill={ui.ink2}>{s.mode === 'CC' ? 'CC: holding the current at the limit' : 'CV: holding 5.00 V'}</text>
        <g transform={`translate(${sup.x + 70} ${knobY})`}>
          <circle r="20" fill="#4d3a2b" stroke={ui.ink} />
          <line x1="0" y1="0" x2="0" y2="-16" stroke="#cbbfa8" strokeWidth="3" />
          <text y="-28" textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill={ui.ink2}>VOLTAGE</text>
          <text y="36" textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>5.00 V</text>
        </g>
        <Knob x={cx} y={knobY + 4} label="CURRENT LIMIT" options={LIMITS} index={idx} onChange={setIdx} format={mA} fs={fs} r={20} />
        {/* terminals */}
        <circle cx={termX} cy={termY} r="9" fill="#c22a1f" stroke={ui.ink} />
        <circle cx={termX} cy={termY + 40} r="9" fill="#1d1d1f" stroke={ui.ink} />
        <text x={termX} y={termY + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">+</text>
        <text x={termX} y={termY + 44} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">−</text>

        {/* leads to the board */}
        {narrow ? (
          <>
            <path d={`M${termX + 8} ${termY} C${W - 4} ${termY} ${W - 4} ${brd.y - 30} ${brd.x + 35} ${brd.y + 44}`} fill="none" stroke="#c22a1f" strokeWidth="3.5" />
            <path d={`M${termX + 8} ${termY + 40} C${W - 10} ${termY + 40} ${W - 20} ${brd.y - 10} ${brd.x + 35} ${brd.y + 76}`} fill="none" stroke="#1d1d1f" strokeWidth="3.5" />
          </>
        ) : (
          <>
            <path d={`M${termX + 8} ${termY} C${termX + 50} ${termY} ${brd.x - 30} ${brd.y + 44} ${brd.x + 30} ${brd.y + 44}`} fill="none" stroke="#c22a1f" strokeWidth="3.5" />
            <path d={`M${termX + 8} ${termY + 40} C${termX + 50} ${termY + 40} ${brd.x - 30} ${brd.y + 76} ${brd.x + 30} ${brd.y + 76}`} fill="none" stroke="#1d1d1f" strokeWidth="3.5" />
          </>
        )}

        {/* board */}
        <rect x={brd.x} y={brd.y} width={brd.w} height={brd.h} rx="8" fill="#1d5c3a" />
        <rect x={brd.x + 24} y={brd.y + 30} width="22" height="56" rx="3" fill="#1d1d1f" />
        <text x={brd.x + 52} y={brd.y + 46} fontSize="11" fill="#f4f1e6">5V</text>
        <text x={brd.x + 52} y={brd.y + 80} fontSize="11" fill="#f4f1e6">GND</text>
        <rect x={brd.x + 110} y={brd.y + 34} width="80" height="48" rx="4" fill="#232326" />
        <text x={brd.x + 150} y={brd.y + 62} textAnchor="middle" fontSize="10" fill="#d9d9de">MCU</text>
        {heat > 0 && (
          <>
            <circle cx={faultX} cy={faultY} r={14 + 30 * heat} fill="#ff6a1f" opacity={0.15 + 0.45 * heat} />
            <circle cx={faultX} cy={faultY} r={8 + 12 * heat} fill="#ffd23c" opacity={0.25 + 0.6 * heat} />
          </>
        )}
        <rect x={faultX - 13} y={faultY - 7} width="26" height="14" rx="2" fill="#c8a77a" stroke={board === 'short' ? ui.bad : 'none'} strokeWidth="1.5" />
        <text x={faultX} y={brd.y + 18} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill="#f4f1e6">
          {board === 'short' ? 'C1 failed short: 18 Ω' : 'C1 fine'}
        </text>
        <text x={brd.x + brd.w - 10} y={brd.y + brd.h - 10} textAnchor="end" fontSize={fs - 2} fill="#f4f1e6">{board === 'short' ? 'board with a short' : 'healthy board, 3 mA'}</text>

        {/* power against limit */}
        <line x1={plot.x} x2={plot.x} y1={plot.y} y2={plot.y + plot.h} stroke={ui.ink} />
        <line x1={plot.x} x2={plot.x + plot.w} y1={plot.y + plot.h} y2={plot.y + plot.h} stroke={ui.ink} />
        {[0.01, 0.1, 1].map((t) => (
          <text key={t} x={px(t)} y={plot.y + plot.h + 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{mA(t)}</text>
        ))}
        <text x={plot.x + plot.w / 2} y={plot.y + plot.h + 32} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>current limit setting</text>
        {[0, pmax].map((t) => (
          <text key={t} x={plot.x - 6} y={py(t) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{t === 0 ? '0' : power(t)}</text>
        ))}
        <text x={plot.x + 6} y={plot.y - 6} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>{board === 'short' ? 'power into the fault' : 'power into the board'}</text>
        {board === 'short' && (
          <>
            <line x1={px(SUPPLY.vSet / SUPPLY.faultOhms)} x2={px(SUPPLY.vSet / SUPPLY.faultOhms)} y1={plot.y} y2={plot.y + plot.h} stroke={ui.ink2} strokeDasharray="4 3" />
            <text x={px(SUPPLY.vSet / SUPPLY.faultOhms) - 4} y={plot.y + plot.h - 8} textAnchor="end" fontSize={fs - 3} fill={ui.ink2}>5 V ÷ 18 Ω</text>
          </>
        )}
        <path d={curve.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={board === 'short' ? ui.bad : ui.ok} strokeWidth="2.4" />
        <circle cx={px(limit)} cy={py(s.p)} r="7" fill={ui.accent} stroke="#fff" strokeWidth="2" />
      </svg>
    </FigureFrame>
  );
}
