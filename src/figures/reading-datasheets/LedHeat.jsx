import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Slider } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useNarrow } from './useNarrow.js';
import { LED, ledJunction } from './datasheetModel.js';

// Heat flows from the LED's chip (the junction) to the air through a thermal resistance, as current
// flows through a resistor: the chip sits RthJA × P above the air. Numbers from the Vishay TLHR5400
// datasheet (document 83012): RthJA 350 °C/W, junction limit 100 °C, VF 2 V typical and 3 V maximum
// (both at 20 mA, so the power is an estimate at other currents).

const H = 330;
const T_TOP = 120;

export default function LedHeat() {
  const [boxRef, narrow] = useNarrow();
  const W = narrow ? 360 : 560;
  const [i, setI] = useState(20);
  const [tAir, setTAir] = useState(25);
  const [vf, setVf] = useState(LED.vfTyp);
  const p = vf * i; // mW
  const tj = ledJunction(tAir, p);
  const rise = tj - tAir;
  const ok = tj <= LED.tjMax + 1e-9;

  // the chain on the left, the temperature scale on the right
  const cx = narrow ? 100 : 120;
  const sx = narrow ? 262 : 380;
  const ys = linear([0, T_TOP], [H - 34, 30]);
  const jy = 58;
  const ay = H - 58;
  const zig = Array.from({ length: 7 }, (_, k) => `${cx + (k % 2 ? 12 : -12)},${jy + 70 + k * ((ay - jy - 140) / 6)}`).join(' ');
  const fmt = (v) => `${Number(v.toFixed(1))}`;

  return (
    <FigureFrame
      title="How hot does the LED's chip get?"
      kind="interactive"
      hint="Change the current, the air temperature and the LED's voltage, and watch the chip's temperature against its 100 °C limit."
      caption="The chip sits 350 °C/W × P above the air. At 20 mA and 2 V that is only 14 °C; at 65 °C air and the full 100 mW it reaches exactly 100 °C, which is why the current limit falls above 65 °C."
      description={`Vishay TLHR5400 red LED. Current ${i} mA, forward voltage ${vf} V, so power ${fmt(p)} mW. Thermal resistance from junction to air 350 °C/W, so the junction sits ${fmt(rise)} °C above the ${tAir} °C air, at ${fmt(tj)} °C, against a 100 °C limit: ${ok ? 'inside the limit' : 'over the limit'}.`}
      controls={
        <>
          <Slider label="LED current" value={i} min={0} max={40} step={1} unit="mA" onChange={setI} />
          <Slider label="Air temperature" value={tAir} min={0} max={100} step={1} unit="°C" onChange={setTAir} />
          <Segmented
            label="LED voltage (at 20 mA)"
            value={vf}
            options={[
              { value: LED.vfTyp, label: '2 V typical' },
              { value: LED.vfMax, label: '3 V maximum' },
            ]}
            onChange={setVf}
          />
          <Readout label="Heat P = V × I" value={`${fmt(p)} mW`} />
          <Readout label="Chip above the air" value={`${fmt(rise)} °C`} />
          <Readout label={ok ? 'Chip temperature, under 100 °C' : 'Chip temperature, over 100 °C'} value={`${fmt(tj)} °C`} tone={ok ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={boxRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Junction ${fmt(tj)} °C, air ${tAir} °C, limit 100 °C`}>
          {/* the chain: junction, thermal resistance, air */}
          <rect x={cx - (narrow ? 58 : 80)} y={jy - 26} width={narrow ? 116 : 160} height="40" rx="6" fill={ok ? ui.accent : ui.bad} opacity="0.18" stroke={ok ? ui.accent : ui.bad} />
          <text x={cx} y={jy - 8} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>LED chip (junction)</text>
          <text x={cx} y={jy + 8} textAnchor="middle" fontSize="13" fontWeight="700" fill={ok ? ui.accent : ui.bad}>{fmt(tj)} °C</text>
          <line x1={cx} x2={cx} y1={jy + 14} y2={jy + 70} stroke={ui.ink} strokeWidth="2" />
          <polyline points={zig} fill="none" stroke={ui.ink} strokeWidth="2.5" />
          <line x1={cx} x2={cx} y1={ay - 70} y2={ay - 14} stroke={ui.ink} strokeWidth="2" />
          <text x={cx + 20} y={(jy + ay) / 2 - 6} fontSize="13" fontWeight="800" fill={ui.ink}>R<tspan fontSize="10" dy="3">thJA</tspan></text>
          <text x={cx + 20} y={(jy + ay) / 2 + 12} fontSize="12.5" fill={ui.ink2}>350 °C/W</text>
          <rect x={cx - (narrow ? 58 : 80)} y={ay - 14} width={narrow ? 116 : 160} height="40" rx="6" fill={ui.blue} opacity="0.12" stroke={ui.blue} />
          <text x={cx} y={ay + 4} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>air</text>
          <text x={cx} y={ay + 20} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.blue}>{tAir} °C</text>
          {/* heat arrow */}
          <line x1={cx - 30} x2={cx - 30} y1={jy + 40} y2={ay - 40} stroke={ui.accentSoft} strokeWidth="4" markerEnd="url(#heat-arrow)" />
          <text x={cx - 38} y={(jy + ay) / 2} textAnchor="end" fontSize="12.5" fontWeight="700" fill={ui.accent}>{fmt(p)} mW</text>
          <defs>
            <marker id="heat-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.accentSoft} />
            </marker>
          </defs>

          {/* temperature scale */}
          <rect x={sx - 10} y={ys(T_TOP)} width="20" height={ys(0) - ys(T_TOP)} rx="10" fill="#fff" stroke={ui.ink2} />
          <rect x={sx - 6} y={ys(Math.min(tj, T_TOP))} width="12" height={ys(0) - ys(Math.min(tj, T_TOP))} rx="6" fill={ok ? ui.accent : ui.bad} opacity="0.7" />
          {[0, 20, 40, 60, 80, 100, 120].map((v) => (
            <g key={v}>
              <line x1={sx - 16} x2={sx - 10} y1={ys(v)} y2={ys(v)} stroke={ui.ink2} />
              <text x={sx - 20} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v}</text>
            </g>
          ))}
          <text x={sx} y={18} textAnchor="middle" fontSize="12.5" fill={ui.ink}>°C</text>
          <line x1={sx - 14} x2={sx + 70} y1={ys(LED.tjMax)} y2={ys(LED.tjMax)} stroke={ui.bad} strokeWidth="2" strokeDasharray="5 3" />
          <text x={sx + 16} y={ys(LED.tjMax) - 6} fontSize="12" fontWeight="800" fill={ui.bad}>limit 100</text>
          <line x1={sx + 10} x2={sx + 24} y1={ys(tAir)} y2={ys(tAir)} stroke={ui.blue} strokeWidth="2.5" />
          <line x1={sx + 10} x2={sx + 24} y1={ys(Math.min(tj, T_TOP))} y2={ys(Math.min(tj, T_TOP))} stroke={ok ? ui.accent : ui.bad} strokeWidth="2.5" />
          {rise > 6 && (
            <g>
              <line x1={sx + 30} x2={sx + 30} y1={ys(tAir)} y2={ys(Math.min(tj, T_TOP))} stroke={ui.ink} strokeWidth="1.5" />
              <text x={sx + 36} y={(ys(tAir) + ys(Math.min(tj, T_TOP))) / 2 + 4} fontSize="12.5" fontWeight="700" fill={ui.ink}>+{fmt(rise)}</text>
            </g>
          )}
          <text x={sx + 30} y={ys(tAir) + (rise > 6 ? 16 : 18)} fontSize="12" fill={ui.blue}>air</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
