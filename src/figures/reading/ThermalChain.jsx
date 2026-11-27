import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Place, ResistorUS } from './symbols.jsx';
import { R_JA, R_JC, R_CA, TJ_MAX, junctionTemp, caseTemp, allowedPower } from './thermalModel.js';

const TA_MIN = 0;
const TA_MAX = 150;
const P_MAX = 0.8;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r1 = (v) => Math.round(v * 10) / 10;
const mW = (p) => `${Math.round(p * 1000)} mW`;
const degC = (t) => `${Math.round(t)} °C`;

export default function ThermalChain() {
  const [ta, setTa] = useState(25);
  const [p, setP] = useState(0.3);
  const chainRef = useRef(null);
  const plotRef = useRef(null);
  const tj = junctionTemp(ta, p);
  const tc = caseTemp(ta, p);
  const pAllowed = allowedPower(ta);
  const over = tj > TJ_MAX + 1e-9 || p > pAllowed + 1e-9;

  // thermometer
  const ty = linear([0, 180], [300, 48]);
  const tyc = (t) => ty(clamp(t, 0, 180));
  // power gauge beside the heat source
  const py = linear([0, P_MAX], [236, 116]);
  // derating plot
  const M = { l: 58, r: 16, t: 22, b: 46 };
  const px = linear([TA_MIN, TA_MAX], [M.l, 380 - M.r]);
  const pp = linear([0, P_MAX], [330 - M.b, M.t]);
  const line = `M${px(0)},${pp(0.625)} L${px(25)},${pp(0.625)} L${px(150)},${pp(0)}`;

  const hot = over ? ui.bad : ui.accent;
  const nodes = [
    { y: 70, t: tj, label: 'junction', c: hot },
    { y: 165, t: tc, label: 'case', c: ui.ink2 },
    { y: 265, t: ta, label: 'ambient', c: ui.blue },
  ];

  const description = `Thermal chain for the 2N3904: heat P flows from the junction through RθJC = 83.3 °C/W to the case and on to the ambient air, ${R_JA} °C/W in total (RθJA). With ${mW(p)} at ${degC(ta)} ambient the junction is at ${r1(tj)} °C (limit 150 °C). The derating plot allows 625 mW up to 25 °C, falling by 5 mW per °C to 0 at 150 °C; at ${degC(ta)} it allows ${mW(pAllowed)}.`;

  return (
    <FigureFrame
      title="Heat flow as a resistor chain, and derating"
      hint="Drag the orange dot on the derating plot, or the power and ambient knobs, and watch the junction temperature climb toward 150 °C."
      caption="Temperature works like voltage and heat like current: the junction sits 200 °C/W × P above the air. The derating line is just every (ambient, power) pair that puts the junction at exactly 150 °C."
      illustrative="The split of RθJA into a junction-to-case part (83.3 °C/W, from the datasheet) and a case-to-air remainder (116.7 °C/W) is a simple series model for picturing the path; TI warns that RθJA is a test-board figure."
      description={description}
      controls={
        <>
          <Readout label="Ambient" value={degC(ta)} />
          <Readout label="Power" value={mW(p)} />
          <Readout label="Junction" value={`${r1(tj)} °C`} tone={over ? 'bad' : tj > 125 ? undefined : 'good'} />
          <Readout label="Allowed at this ambient" value={mW(pAllowed)} />
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0, padding: '6px 6px 0' }}>
          <svg ref={chainRef} className="fk-svg" viewBox="0 0 380 330" role="group" aria-label="Thermal resistor chain and temperature scale">
            {/* temperature scale */}
            <line x1="96" x2="96" y1={ty(180)} y2={ty(0)} stroke={ui.ink} strokeWidth="2" />
            {[0, 25, 50, 75, 100, 125, 150, 175].map((t) => (
              <g key={t}>
                <line x1="96" x2="102" y1={ty(t)} y2={ty(t)} stroke={ui.ink} />
                <text x="105" y={ty(t) + 4} fontSize="10" fill={ui.ink2}>
                  {t}
                </text>
              </g>
            ))}
            <text x="96" y="22" textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
              °C
            </text>
            <line x1="88" x2="150" y1={ty(150)} y2={ty(150)} stroke={ui.bad} strokeDasharray="5 4" />
            <text x="122" y={ty(150) - 5} fontSize="11" fontWeight="700" fill={ui.bad}>
              max 150
            </text>

            {nodes.slice(0, 2).map((n) => (
              <g key={n.label}>
                <circle cx="96" cy={tyc(n.t)} r="6" fill={n.c} stroke="#fff" strokeWidth="1.5" />
                <text x="86" y={tyc(n.t) + 4} textAnchor="end" fontSize="11" fontWeight="800" fill={n.c}>
                  {n.label === 'junction' ? 'TJ' : 'TC'} {Math.round(n.t)}
                </text>
              </g>
            ))}
            <text x="86" y={tyc(ta) + 4} textAnchor="end" fontSize="11" fontWeight="800" fill={ui.blue}>
              TA {Math.round(ta)}
            </text>

            {/* the chain */}
            <path d="M230,70 L230,88 M230,148 L230,183 M230,243 L230,265" stroke={ui.ink} strokeWidth="2" />
            <Place x={230} y={88}>
              <ResistorUS />
            </Place>
            <Place x={230} y={183}>
              <ResistorUS />
            </Place>
            <line x1="170" x2="300" y1="265" y2="265" stroke={ui.blue} strokeWidth="3" />
            <text x="300" y="283" textAnchor="end" fontSize="11" fontWeight="700" fill={ui.blue}>
              ambient air
            </text>
            {nodes.map((n) => (
              <g key={n.label}>
                <circle cx="230" cy={n.y} r="5" fill={n.c} />
                <text x="222" y={n.y - 8} textAnchor="end" fontSize="11" fontWeight="700" fill={n.c}>
                  {n.label}
                </text>
              </g>
            ))}
            <text x="246" y="114" fontSize="11" fontWeight="700" fill={ui.ink}>
              RθJC
            </text>
            <text x="246" y="128" fontSize="10.5" fill={ui.ink2}>
              {R_JC} °C/W
            </text>
            <text x="246" y="209" fontSize="11" fontWeight="700" fill={ui.ink}>
              case to air
            </text>
            <text x="246" y="223" fontSize="10.5" fill={ui.ink2}>
              ≈ {R_CA} °C/W
            </text>
            {/* RθJA bracket */}
            <path d="M184,74 L178,74 L178,258 L184,258" fill="none" stroke={ui.ok} strokeWidth="1.8" />
            <text x="173" y="168" textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ok} transform="rotate(-90 173 168)">
              RθJA = {R_JA} °C/W
            </text>

            {/* heat source and power gauge */}
            <line x1="230" x2="318" y1="70" y2="70" stroke={hot} strokeWidth={2 + p * 8} strokeLinecap="round" />
            <circle cx="332" cy="70" r="15" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
            <path d="M342,70 L322,70 M328,64 L322,70 L328,76" fill="none" stroke={ui.ink} strokeWidth="2" />
            <text x="332" y="44" textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
              P = {mW(p)}
            </text>
            <line x1="332" x2="332" y1={py(P_MAX)} y2={py(0)} stroke="#d9c49d" strokeWidth="6" strokeLinecap="round" />
            <line x1="332" x2="332" y1={py(p)} y2={py(0)} stroke={ui.accent} strokeWidth="6" strokeLinecap="round" />
            <text x="346" y={py(0) + 4} fontSize="10" fill={ui.ink2}>
              0
            </text>
            <text x="346" y={py(P_MAX) + 4} fontSize="10" fill={ui.ink2}>
              0.8 W
            </text>
            <text x="332" y={py(0) + 22} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
              heat from
            </text>
            <text x="332" y={py(0) + 34} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
              the die
            </text>
            <DragHandle
              svgRef={chainRef}
              x={332}
              y={py(p)}
              axis="y"
              label="Power dissipated"
              valueText={`${mW(p)}, junction ${Math.round(tj)} °C`}
              onDrag={(pt) => setP(clamp(py.invert(pt.y), 0, P_MAX))}
              onStep={(dir, big) => setP((v) => clamp(Math.round((v + dir * (big ? 0.1 : 0.01)) * 100) / 100, 0, P_MAX))}
            />
            <DragHandle
              svgRef={chainRef}
              x={96}
              y={ty(ta)}
              axis="y"
              label="Ambient temperature"
              valueText={degC(ta)}
              onDrag={(pt) => setTa(clamp(Math.round(ty.invert(pt.y)), TA_MIN, TA_MAX))}
              onStep={(dir, big) => setTa((v) => clamp(v + dir * (big ? 10 : 1), TA_MIN, TA_MAX))}
            >
              <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
              <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
            </DragHandle>
            <text x="190" y="320" textAnchor="middle" fontSize="12" fontWeight="800" fill={over ? ui.bad : ui.ink}>
              TJ = {Math.round(ta)} + {R_JA} × {r1(p)} = {r1(tj)} °C{over ? '  too hot' : ''}
            </text>
          </svg>
        </div>
        <div style={{ flex: '1 1 320px', minWidth: 0, padding: '6px 6px 0' }}>
          <svg ref={plotRef} className="fk-svg" viewBox="0 0 380 330" role="group" aria-label="Derating plot: allowed power against ambient temperature">
            <path d={`${line} L${px(150)},${pp(0)} L${px(0)},${pp(0)} Z`} fill={ui.ok} opacity="0.1" />
            {[0, 25, 50, 75, 100, 125, 150].map((t) => (
              <g key={t}>
                <line x1={px(t)} x2={px(t)} y1={M.t} y2={330 - M.b} stroke={ui.grid} />
                <text x={px(t)} y={330 - M.b + 16} textAnchor="middle" fontSize="11" fill={ui.ink2}>
                  {t}
                </text>
              </g>
            ))}
            {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
              <g key={v}>
                <line x1={M.l} x2={380 - M.r} y1={pp(v)} y2={pp(v)} stroke={ui.grid} />
                <text x={M.l - 6} y={pp(v) + 4} textAnchor="end" fontSize="11" fill={ui.ink2}>
                  {v * 1000}
                </text>
              </g>
            ))}
            <text x={(M.l + 380 - M.r) / 2} y="322" textAnchor="middle" fontSize="11.5" fill={ui.ink2}>
              ambient temperature (°C)
            </text>
            <text x="14" y={(M.t + 330 - M.b) / 2} textAnchor="middle" fontSize="11.5" fill={ui.ink2} transform={`rotate(-90 14 ${(M.t + 330 - M.b) / 2})`}>
              allowed power (mW)
            </text>
            <path d={line} fill="none" stroke={ui.ink} strokeWidth="2.5" />
            <text x={px(100)} y={pp(0.37)} fontSize="11" fill={ui.ink2} transform={`rotate(38.8 ${px(100)} ${pp(0.37)})`}>
              −5 mW per °C
            </text>
            {[
              [25, 0.625, '625 mW at 25 °C'],
              [70, 0.4, '400 mW at 70 °C'],
            ].map(([t, v, lab]) => (
              <g key={lab}>
                <circle cx={px(t)} cy={pp(v)} r="4" fill={ui.ink} />
                <text x={t === 70 ? px(t) - 8 : px(t) + 7} y={t === 70 ? pp(v) + 18 : pp(v) - 7} textAnchor={t === 70 ? 'end' : 'start'} fontSize="11" fontWeight="700" fill={ui.ink}>
                  {lab}
                </text>
              </g>
            ))}
            <text x={px(8)} y={pp(0.1)} fontSize="11.5" fontWeight="700" fill={ui.ok}>
              safe: TJ below 150 °C
            </text>
            <line x1={px(ta)} x2={px(ta)} y1={pp(p)} y2={pp(0)} stroke={hot} strokeDasharray="3 3" />
            <line x1={M.l} x2={px(ta)} y1={pp(p)} y2={pp(p)} stroke={hot} strokeDasharray="3 3" />
            <DragHandle
              svgRef={plotRef}
              x={px(ta)}
              y={pp(p)}
              label="Operating point: ambient temperature and power"
              valueText={`${degC(ta)} ambient, ${mW(p)}, junction ${Math.round(tj)} °C`}
              onDrag={(pt) => {
                setTa(clamp(Math.round(px.invert(pt.x)), TA_MIN, TA_MAX));
                setP(clamp(pp.invert(pt.y), 0, P_MAX));
              }}
              onStep={(dir, big) => setTa((v) => clamp(v + dir * (big ? 10 : 1), TA_MIN, TA_MAX))}
            >
              <circle r="11" fill={hot} opacity="0.22" className="fk-drag__halo" />
              <circle r="7" fill={hot} stroke="#fff" strokeWidth="2" />
            </DragHandle>
          </svg>
        </div>
      </div>
    </FigureFrame>
  );
}
