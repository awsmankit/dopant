import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, materials } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { BODY, DEVICES, gateControl, roadmapRow } from './scalingModel.js';

// Three transistors drawn along the channel, source on the left and drain on the right. The red zone is
// the natural length λ: the stretch of channel the drain, not the gate, controls. The learner drags the
// drain to shorten the gate; the planar device loses control first because its gate sits on one side only.

const L_MIN = 5;
const L_MAX = 40;
const STATE = {
  good: { text: 'gate in control', color: ui.ok },
  marginal: { text: 'drain creeping in', color: '#b38600' },
  lost: { text: 'drain takes over: leaks', color: ui.bad },
};
const IRDS_LG = [2022, 2028].map((yr) => ({ yr, lg: roadmapRow(yr).lg }));

function CrossSection({ id, x, y, s }) {
  // A small cut across the channel: silicon in blue-grey, gate metal in purple.
  const si = materials.silicon.color;
  const gm = materials.gateMetal.color;
  if (id === 'planar') {
    return (
      <g>
        <rect x={x} y={y + s * 0.45} width={s} height={s * 0.5} fill={si} />
        <rect x={x + s * 0.12} y={y + s * 0.25} width={s * 0.76} height={s * 0.18} fill={gm} />
      </g>
    );
  }
  if (id === 'finfet') {
    return (
      <g>
        <rect x={x} y={y + s * 0.8} width={s} height={s * 0.18} fill={si} />
        <path d={`M${x + s * 0.2},${y + s * 0.8} V${y + s * 0.08} H${x + s * 0.8} V${y + s * 0.8} H${x + s * 0.6} V${y + s * 0.26} H${x + s * 0.4} V${y + s * 0.8} Z`} fill={gm} />
        <rect x={x + s * 0.42} y={y + s * 0.28} width={s * 0.16} height={s * 0.52} fill={si} />
      </g>
    );
  }
  return (
    <g>
      <rect x={x} y={y + s * 0.84} width={s} height={s * 0.14} fill={si} />
      <rect x={x + s * 0.1} y={y + s * 0.1} width={s * 0.8} height={s * 0.72} rx="3" fill={gm} />
      {[0.2, 0.42, 0.64].map((f) => (
        <rect key={f} x={x + s * 0.22} y={y + s * f} width={s * 0.56} height={s * 0.1} fill={si} />
      ))}
    </g>
  );
}

export default function GateControlLength() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [len, setLen] = useState(16);

  const W = narrow ? 420 : 720;
  const fs = narrow ? 13 : 12.5;
  const icon = narrow ? 46 : 58;
  const x0 = narrow ? 104 : 170; // left edge of the source
  const src = narrow ? 30 : 56;
  const k = narrow ? 6 : 10; // px per nm of gate length
  const chX = x0 + src;
  const drX = chX + len * k;
  const rowH = narrow ? 104 : 96;
  const top = 74;
  const H = top + rowH * 3 + 8;

  const rows = DEVICES.map((d) => ({ ...d, ...gateControl(len, d.gates, d.tsi, BODY.tox) }));
  const set = (v) => setLen(Math.round(Math.min(L_MAX, Math.max(L_MIN, v))));

  return (
    <FigureFrame
      title="Shrink the gate: who controls the channel?"
      kind="interactive"
      hint="Drag the orange handle on the drain to make the gate shorter, and watch which transistor loses control first."
      caption="The red zone is the part of the channel the drain controls instead of the gate. Its length depends on how many sides the gate covers. Once the gate is less than about 5 to 10 times that zone, the drain can switch the transistor on by itself and it leaks. More gate sides allow a shorter gate."
      illustrative={`zone length λ = √(3 × body × oxide ÷ gate sides) with an invented 1 nm oxide, 6 nm planar and fin bodies, 5 nm sheets. The planar device is drawn as a thin-body one; an ordinary bulk planar transistor is worse.`}
      description={`Gate length ${len} nm. ${rows.map((r) => `${r.name}: drain zone ${r.lambda.toFixed(1)} nm, gate is ${r.ratio.toFixed(1)} times it, ${STATE[r.state].text}.`).join(' ')}`}
      controls={
        <>
          <Readout label="Gate length" value={`${len} nm`} />
          {rows.map((r) => (
            <Readout key={r.id} label={`${r.name}: gate ÷ zone`} value={`${r.ratio.toFixed(1)}×`} tone={r.state === 'good' ? 'good' : r.state === 'lost' ? 'bad' : undefined} />
          ))}
          <Button onClick={() => setLen(16)}>IRDS 2022: 16 nm</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Planar, FinFET and nanosheet transistors drawn along the channel">
        {/* ruler for gate length */}
        <line x1={chX} x2={chX + L_MAX * k} y1={36} y2={36} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        {[10, 20, 30, 40].map((v) => (
          <text key={v} x={chX + v * k} y={22} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v} nm</text>
        ))}
        {IRDS_LG.map(({ yr, lg }) => (
          <g key={yr}>
            <line x1={chX + lg * k} x2={chX + lg * k} y1={42} y2={top - 6} stroke={ui.ink2} strokeDasharray="2 3" />
            <text x={chX + lg * k} y={top - 8} textAnchor={yr === 2028 ? 'end' : 'start'} dx={yr === 2028 ? -3 : 3} fontSize={fs - 2} fill={ui.ink2}>IRDS {yr}</text>
          </g>
        ))}
        <text x={x0 - 8} y={40} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>gate length</text>

        {rows.map((r, i) => {
          const yTop = top + i * rowH;
          const chY = yTop + 44;
          const chH = 16;
          const st = STATE[r.state];
          const lam = Math.min(len, r.lambda) * k;
          return (
            <g key={r.id}>
              <CrossSection id={r.id} x={8} y={yTop + 18} s={icon} />
              <text x={8} y={yTop + 12} fontSize={fs} fontWeight="700" fill={ui.ink}>{r.name}</text>
              <text x={8 + icon + 6} y={yTop + 30} fontSize={fs - 1.5} fill={ui.ink2}>{r.gates} side{r.gates > 1 ? 's' : ''}</text>
              {/* source, channel, drain */}
              <rect x={x0} y={chY - 6} width={src} height={chH + 12} rx="3" fill={materials.siliconDoped.color} />
              <text x={x0 + src / 2} y={chY + chH + 22} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2}>S</text>
              <rect x={chX} y={chY} width={len * k} height={chH} fill={materials.silicon.color} />
              <rect x={drX - lam} y={chY} width={lam} height={chH} fill={ui.bad} opacity="0.75" />
              <rect x={drX} y={chY - 6} width={src} height={chH + 12} rx="3" fill={materials.siliconDoped.color} />
              <text x={drX + src / 2} y={chY + chH + 22} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2}>D</text>
              {/* gate above (and below for the wrapped devices) */}
              <rect x={chX} y={chY - 14} width={len * k} height={10} fill={materials.gateMetal.color} />
              {r.gates > 1 && <rect x={chX} y={chY + chH + 4} width={len * k} height={10} fill={materials.gateMetal.color} opacity={r.gates === 4 ? 1 : 0.45} />}
              <text x={x0} y={yTop + 16} fontSize={fs - 0.5} fontWeight="700" fill={st.color}>
                {st.text}
                {!narrow && <tspan fontWeight="400" fill={ui.ink2}>{`  ·  drain zone ${r.lambda.toFixed(1)} nm, gate ${r.ratio.toFixed(1)}× it`}</tspan>}
              </text>
            </g>
          );
        })}

        <line x1={drX} x2={drX} y1={36} y2={top - 2} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
        <DragHandle
          svgRef={svgRef}
          x={drX}
          y={36}
          axis="x"
          label="Gate length"
          valueText={`${len} nanometres`}
          onDrag={({ x }) => set((x - chX) / k)}
          onStep={(d, big) => set(len + d * (big ? 5 : 1))}
        />
      </svg>
    </FigureFrame>
  );
}
