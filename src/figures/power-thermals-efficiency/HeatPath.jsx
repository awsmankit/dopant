import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { THERMAL, junctionTemp, maxPower, temperatureStack } from './powerModel.js';
import { SvgButton } from './parts.jsx';
import { useWidth, fmt } from './figureHelpers.js';

// The heat path from the die up to the coolant, drawn as a cross-section, beside a temperature column
// that climbs one step per layer: each step is the power times that layer's thermal resistance.

const TIM = [
  { theta: 0.0123, label: 'good paste', k: 5 },
  { theta: 0.0614, label: 'poor paste', k: 1 },
];
const COOLER = [
  { theta: 0.02, label: 'better cooler' },
  { theta: 0.04, label: 'as assumed' },
  { theta: 0.08, label: 'weaker cooler' },
];
const P_MIN = 100;
const P_MAX = 1000;
const T_LO = 20;
const T_HI = 140;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SEG = { die: '#6c7b92', tim: '#9a9a9a', cooler: '#c47a45' };

export default function HeatPath() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [power, setPower] = useState(THERMAL.power);
  const [tim, setTim] = useState(0);
  const [cooler, setCooler] = useState(1);
  const thetas = [THERMAL.layers[0].theta, TIM[tim].theta, COOLER[cooler].theta];
  const total = thetas.reduce((a, b) => a + b, 0);
  const tj = junctionTemp(power, THERMAL.coolant, thetas);
  const pMax = maxPower(THERMAL.limit, THERMAL.coolant, thetas);
  const stack = temperatureStack(power, THERMAL.coolant, thetas); // coolant, after cooler, after TIM, junction
  const hot = tj > THERMAL.limit;

  const W = narrow ? 360 : 680;
  const H = narrow ? 420 : 380;
  const fs = narrow ? 13 : 12.5;
  // cross-section geometry
  const sx = narrow ? 10 : 24;
  const sw = narrow ? 340 : 300;
  const L = { coolant: [30, 64], cooler: [64, 118], tim: [118, 132], lid: [132, 166], die: [166, 186], sub: [186, 204] };
  // temperature column
  const tx = narrow ? 290 : 470;
  const tw = narrow ? 36 : 50;
  const ty = linear([T_LO, T_HI], [H - 40, 24]);
  const hx = linear([T_LO, T_HI], [sx + 6, sx + sw - 6]);
  const hy = 340;
  // power track under the cross-section
  const trackY = narrow ? 262 : 262;
  const px = linear([P_MIN, P_MAX], [sx + 10, sx + sw - 10]);

  const segs = [
    { id: 'cooler', from: stack[0], to: stack[1], name: 'cold plate', color: SEG.cooler },
    { id: 'tim', from: stack[1], to: stack[2], name: 'paste', color: SEG.tim },
    { id: 'die', from: stack[2], to: stack[3], name: 'die and lid', color: SEG.die },
  ];

  const layerRect = (key, fill, extra = {}) => <rect x={sx} y={L[key][0]} width={sw} height={L[key][1] - L[key][0]} fill={fill} {...extra} />;
  const label = (key, text, color = '#fff') => (
    <text x={sx + 10} y={(L[key][0] + L[key][1]) / 2 + 4.5} fontSize={fs} fontWeight="700" fill={color}>{text}</text>
  );

  return (
    <FigureFrame
      title="The heat path, from die to coolant"
      kind="interactive"
      hint="Drag the orange dot to change the chip's power. Click the paste or the cold plate to swap it, and watch the junction temperature."
      caption="Each layer adds a temperature step equal to the power times its thermal resistance θ, so the junction sits at T coolant + P × (sum of θ). Double the power and every step doubles. The power at which the junction reaches its limit is what the cooling can support."
      illustrative="the 30 °C coolant, the 90 °C limit and every θ are assumed round values for a 700 W liquid-cooled accelerator (700 W is the H100 SXM's maximum TDP in NVIDIA's datasheet). Heat is taken as spread evenly over the die; hot spots run hotter."
      description={`Power ${power} W. Thermal resistances: die and lid ${thetas[0]} K/W, paste ${thetas[1]} K/W, cold plate ${thetas[2]} K/W, total ${total.toFixed(4)} K/W. Coolant ${THERMAL.coolant} °C, junction ${tj.toFixed(1)} °C against a ${THERMAL.limit} °C limit. This cooling supports at most ${Math.round(pMax)} W.`}
      controls={
        <>
          <Readout label="Junction temperature" value={`${fmt(tj, 1)} °C`} tone={hot ? 'bad' : 'good'} />
          <Readout label="Total θ" value={`${fmt(total, 4)} K/W`} />
          <Readout label={`Most power under ${THERMAL.limit} °C`} value={`${fmt(pMax)} W`} />
          <Button onClick={() => { setPower(700); setTim(0); setCooler(1); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Cross-section of a cooled chip and its temperature steps">
        {/* coolant */}
        {layerRect('coolant', '#cfe0f5')}
        {label('coolant', narrow ? `coolant ${THERMAL.coolant} °C` : `coolant in, ${THERMAL.coolant} °C`, ui.blue)}
        <path d={`M${sx + sw - 70} ${L.coolant[0] + 17} h50 m-8 -6 l8 6 l-8 6`} fill="none" stroke={ui.blue} strokeWidth="2" />
        {/* lid, die, substrate */}
        {layerRect('lid', '#b9bec6')}
        {label('lid', 'package lid', ui.ink)}
        <rect x={sx + sw * 0.15} y={L.die[0]} width={sw * 0.7} height={L.die[1] - L.die[0]} fill={SEG.die} />
        <rect x={sx + sw * 0.15} y={L.die[1] - 5} width={sw * 0.7} height="5" fill={ui.accent} opacity="0.9" />
        <text x={sx + sw / 2} y={L.die[0] + 14} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">die</text>
        {layerRect('sub', '#3f6b4f')}
        <text x={sx + sw / 2} y={L.sub[1] + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.accent} fontWeight="700">{narrow ? 'junction: where the heat is made' : 'junction: the transistors, where the heat is made'}</text>
        {/* cold plate */}
        <SvgButton onClick={() => setCooler((c) => (c + 1) % COOLER.length)} label={`Cold plate, ${COOLER[cooler].label}, ${COOLER[cooler].theta} K/W. Click to swap.`}>
          {layerRect('cooler', SEG.cooler, { stroke: ui.accent, strokeWidth: 2 })}
          <text x={sx + 10} y={L.cooler[0] + 22} fontSize={fs} fontWeight="700" fill="#fff">cold plate: {COOLER[cooler].label}</text>
          <text x={sx + 10} y={L.cooler[0] + 42} fontSize={fs - 1} fill="#fff">θ = {COOLER[cooler].theta} K/W (click)</text>
        </SvgButton>
        {/* TIM */}
        <SvgButton onClick={() => setTim((t) => (t + 1) % TIM.length)} label={`Thermal paste, ${TIM[tim].label}, ${TIM[tim].theta} K/W. Click to swap.`}>
          <rect x={sx} y={L.tim[0] - 4} width={sw} height={L.tim[1] - L.tim[0] + 8} fill="transparent" />
          {layerRect('tim', tim === 0 ? '#b5b5b5' : '#7d7064', { stroke: ui.accent, strokeWidth: 1.5 })}
          <text x={narrow ? sx + 110 : sx + sw + 6} y={narrow ? L.lid[0] + 21 : L.tim[1] - 1} fontSize={fs - 1} fill={narrow ? ui.ink : ui.ink2}>{narrow ? '↑ ' : ''}{`paste: ${TIM[tim].label.replace(' paste', '')}`}</text>
        </SvgButton>
        {/* heat arrows */}
        {(narrow ? [0.8, 0.87, 0.94] : [0.74, 0.84, 0.94]).map((f) => (
          <path key={f} d={`M${sx + sw * f} ${L.die[0] - 2} V${L.cooler[0] + 6} m-5 7 l5 -7 l5 7`} fill="none" stroke={ui.accent} strokeWidth={1.5 + (power / P_MAX) * 3} opacity="0.75" />
        ))}

        {/* power track */}
        <text x={sx} y={trackY - 16} fontSize="13" fontWeight="700" fill={ui.ink}>heat from the chip: {power} W</text>
        <line x1={px(P_MIN)} x2={px(P_MAX)} y1={trackY} y2={trackY} stroke={ui.accent} strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        {[100, 400, 700, 1000].map((v) => (
          <text key={v} x={px(v)} y={trackY + 22} textAnchor={narrow && v === 100 ? 'start' : narrow && v === 1000 ? 'end' : 'middle'} fontSize={fs - 1} fill={ui.ink2}>{v} W</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={px(power)}
          y={trackY}
          axis="x"
          label="Chip power"
          valueText={`${power} watts, junction ${tj.toFixed(1)} °C`}
          onDrag={({ x }) => setPower(clamp(Math.round(px.invert(x) / 10) * 10, P_MIN, P_MAX))}
          onStep={(dir, big) => setPower((p) => clamp(p + dir * (big ? 100 : 10), P_MIN, P_MAX))}
        />

        {/* temperature: a column beside the drawing, or a horizontal bar under it on phones */}
        {narrow ? (
          <g>
            {[20, 60, 100, 140].map((t) => (
              <text key={t} x={hx(t)} y={hy + 64} textAnchor={t === 20 ? 'start' : t === 140 ? 'end' : 'middle'} fontSize={fs - 1} fill={ui.ink2}>{t} °C</text>
            ))}
            <rect x={hx(T_LO)} y={hy} width={hx(THERMAL.coolant) - hx(T_LO)} height="26" fill={ui.blue} opacity="0.35" />
            {segs.map((sg) => {
              const a0 = hx(Math.min(T_HI, sg.from));
              const a1 = hx(Math.min(T_HI, sg.to));
              return (
                <g key={sg.id}>
                  <rect x={a0} y={hy} width={Math.max(0, a1 - a0)} height="26" fill={sg.color} stroke="#fff" style={{ transition: 'all 0.2s' }} />
                  {sg.to <= T_HI && a1 - a0 > 34 && <text x={(a0 + a1) / 2} y={hy + 42} textAnchor="middle" fontSize={fs - 2} fill={ui.ink}>+{fmt(sg.to - sg.from, 1)} K</text>}
                </g>
              );
            })}
            <line x1={hx(THERMAL.limit)} x2={hx(THERMAL.limit)} y1={hy - 26} y2={hy + 30} stroke={ui.bad} strokeWidth="2" strokeDasharray="5 3" />
            <text x={hx(THERMAL.limit) + 4} y={hy - 30} fontSize={fs - 1} fontWeight="700" fill={ui.bad}>limit {THERMAL.limit} °C</text>
            <circle cx={hx(Math.min(T_HI, tj))} cy={hy - 8} r="5" fill={hot ? ui.bad : ui.ok} />
            <text x={Math.min(hx(Math.min(T_HI, tj)), hx(THERMAL.limit) - 4)} y={hy - 18} textAnchor="end" fontSize={fs} fontWeight="800" fill={hot ? ui.bad : ui.ok}>junction {tj > T_HI ? `${fmt(tj)} °C →` : `${fmt(tj, 1)} °C`}</text>
          </g>
        ) : (
          <g>
          {[20, 40, 60, 80, 100, 120, 140].map((t) => (
            <g key={t}>
              <line x1={tx - 4} x2={tx} y1={ty(t)} y2={ty(t)} stroke={ui.ink2} />
              <text x={tx - 8} y={ty(t) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{t} °C</text>
            </g>
          ))}
          <line x1={tx} x2={tx} y1={ty(T_LO)} y2={ty(T_HI)} stroke={ui.ink2} />
          <rect x={tx + 6} y={ty(THERMAL.coolant)} width={tw} height={ty(T_LO) - ty(THERMAL.coolant)} fill={ui.blue} opacity="0.35" />
          {segs.map((s) => {
            const yTop = ty(Math.min(T_HI, s.to));
            const yBot = ty(Math.min(T_HI, s.from));
            const rise = s.to - s.from;
            return (
              <g key={s.id}>
                <rect x={tx + 6} y={yTop} width={tw} height={Math.max(0, yBot - yTop)} fill={s.color} stroke="#fff" strokeWidth="1" style={{ transition: 'all 0.2s' }} />
                {s.to <= T_HI && yBot - yTop > 11 && (
                  <text x={tx + tw + 12} y={(yTop + yBot) / 2 + 4} fontSize={fs - 1} fill={ui.ink}>{narrow ? `+${fmt(rise, 1)} K` : `${s.name} +${fmt(rise, 1)} K`}</text>
                )}
              </g>
            );
          })}
          <line x1={tx - 2} x2={W - 6} y1={ty(THERMAL.limit)} y2={ty(THERMAL.limit)} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
          <text x={W - 6} y={ty(THERMAL.limit) - 6} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.bad}>limit {THERMAL.limit} °C</text>
          <circle cx={tx + 6 + tw / 2} cy={ty(Math.min(T_HI, tj))} r="5" fill={hot ? ui.bad : ui.ok} />
          <text x={tx + 6 + tw / 2} y={ty(Math.min(T_HI, tj)) - 10} textAnchor="middle" fontSize={fs} fontWeight="800" fill={hot ? ui.bad : ui.ok}>
            {tj > T_HI ? `${fmt(tj)} °C ↑` : `${fmt(tj, 1)} °C`}
          </text>
          <text x={tx + 6 + tw / 2} y={H - 12} textAnchor="middle" fontSize={fs} fill={ui.ink}>temperature</text>
          </g>
        )}
      </svg>
      <div className={`fk-panel fk-panel--${hot ? 'bad' : 'ok'}`}>
        <p className="fk-panel__title">{hot ? 'Too hot: the chip would throttle' : 'Inside the limit'}</p>
        <p>
          {fmt(THERMAL.coolant)} °C + {power} W × {fmt(total, 4)} K/W = {fmt(tj, 1)} °C. {hot ? `Lower the power below ${fmt(pMax)} W or improve a layer.` : `This cooling could take up to ${fmt(pMax)} W.`}
        </p>
      </div>
    </FigureFrame>
  );
}
