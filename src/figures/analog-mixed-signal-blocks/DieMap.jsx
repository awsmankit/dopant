import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { DIE, DIE_BLOCKS, DIE_SENSORS, SENSOR_INFO } from './amsModel.js';
import { useParentWidth, clickable } from './amsUtil.js';

// Aha: a digital AI chip is mostly digital area, but its edges are lined with analog and
// mixed-signal blocks: every link, clock, reference and pin.

const FILL = { digital: '#e9dcc4', phy: '#c9d7ee', analog: '#f6c9a6' };
const STROKE = { digital: ui.ink2, phy: ui.blue, analog: ui.accent };
const KIND_NAME = { digital: 'digital', phy: 'mixed-signal PHY', analog: 'analog' };

export default function DieMap() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [sel, setSel] = useState('pll-serdes');

  const k = narrow ? 3.6 : 6.2; // viewBox units per die unit
  const m = narrow ? { l: 34, t: 38, r: 34, b: 34 } : { l: 70, t: 66, r: 70, b: 40 };
  const W = DIE.w * k + m.l + m.r;
  const H = DIE.h * k + m.t + m.b;
  const fs = narrow ? 13.5 : 13;
  const X = (x) => m.l + x * k;
  const Y = (y) => m.t + y * k;

  const info = sel === 'sensors' ? { ...SENSOR_INFO, kind: 'analog' } : DIE_BLOCKS.find((b) => b.id === sel);

  return (
    <FigureFrame
      title="Where the analog blocks sit on a digital die"
      kind="interactive"
      hint="Click any block on the die, or a small thermometer dot, to see what it does and why it is analog."
      caption="Almost all the area is digital compute and memory. The analog and mixed-signal blocks line the edges, facing the memory, the other chips and the host they connect to, and the edge length limits how many of them fit."
      illustrative="an invented floorplan to show typical placement, not any real chip; block sizes are not to scale."
      description={`A die map. The centre is digital compute and SRAM. HBM PHYs sit on the left and right edges facing the memory stacks, SerDes lanes and their PLL along the top edge, the PCIe PHY, a core PLL, a block of bandgap reference, regulators, ADC and eFuses, and I/O cells with ESD protection along the bottom. Five temperature sensors are scattered through the compute. Selected: ${info.name}. ${info.job}`}
      controls={
        <div className="fk-panel" style={{ width: '100%' }} aria-live="polite">
          <div className="fk-panel__title">{info.name} <span style={{ fontWeight: 400, color: ui.ink2 }}>({KIND_NAME[info.kind]})</span></div>
          <p style={{ margin: '0.3em 0' }}>{info.job}</p>
          <p style={{ margin: 0, color: ui.ink2 }}><b>Why not plain logic:</b> {info.why}</p>
        </div>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Die map of an AI accelerator" style={{ userSelect: 'none' }}>
        {/* what each edge faces */}
        <text x={X(DIE.w / 2)} y={m.t - 10} textAnchor="middle" fontSize={fs} fill={ui.ink2}>to other chips</text>
        <text x={X(DIE.w / 2)} y={H - 10} textAnchor="middle" fontSize={fs} fill={ui.ink2}>to the host and the board</text>
        <text transform={`translate(${m.l - 12} ${Y(DIE.h / 2)}) rotate(-90)`} textAnchor="middle" fontSize={fs} fill={ui.ink2}>to an HBM stack</text>
        <text transform={`translate(${W - m.r + 12} ${Y(DIE.h / 2)}) rotate(90)`} textAnchor="middle" fontSize={fs} fill={ui.ink2}>to an HBM stack</text>

        <rect x={X(0)} y={Y(0)} width={DIE.w * k} height={DIE.h * k} rx="4" fill="#8a96a8" opacity="0.25" stroke={ui.ink} strokeWidth="2" />

        {DIE_BLOCKS.map((b) => {
          const on = sel === b.id;
                    const vertical = b.h > b.w * 1.5;
          const cx = X(b.x + b.w / 2);
          const cy = Y(b.y + b.h / 2);
          return (
            <g key={b.id} {...clickable(() => setSel(b.id), `${b.name}: show details`, on)}>
              <rect x={X(b.x)} y={Y(b.y)} width={b.w * k} height={b.h * k} rx="4" fill={FILL[b.kind]} stroke={on ? ui.accent : STROKE[b.kind]} strokeWidth={on ? 3.5 : 1.5} />
              <text
                x={cx}
                y={cy + fs * 0.35}
                transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
                textAnchor="middle"
                fontSize={b.kind === 'digital' ? fs + 2 : fs}
                fontWeight={on ? 800 : 600}
                fill={ui.ink}
                style={{ pointerEvents: 'none' }}
              >
                {narrow && b.mini ? b.mini : b.short}
              </text>
            </g>
          );
        })}

        <g {...clickable(() => setSel('sensors'), 'Temperature sensors: show details', sel === 'sensors')}>
          {DIE_SENSORS.map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={X(x)} cy={Y(y)} r={narrow ? 9 : 11} fill="transparent" />
              <circle cx={X(x)} cy={Y(y)} r={narrow ? 4.5 : 5.5} fill={ui.accent} stroke={sel === 'sensors' ? ui.ink : '#fff'} strokeWidth="2" />
            </g>
          ))}
          <text x={X(DIE_SENSORS[0][0]) + 9} y={Y(DIE_SENSORS[0][1]) - 8} fontSize={fs - 1} fill={ui.ink2} style={{ pointerEvents: 'none' }}>
            temp. sensors
          </text>
        </g>

        {/* legend */}
        {!narrow &&
          Object.entries(KIND_NAME).map(([kind, name], i) => (
            <g key={kind} transform={`translate(${m.l + i * 170} 8)`}>
              <rect width="14" height="14" rx="3" fill={FILL[kind]} stroke={STROKE[kind]} />
              <text x="20" y="11.5" fontSize={fs - 1} fill={ui.ink2}>{name}</text>
            </g>
          ))}
      </svg>
    </FigureFrame>
  );
}
