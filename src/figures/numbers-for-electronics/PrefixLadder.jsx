import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { LADDER_EXAMPLES, PREFIXES, bestExp, plainDecimal, scientific, withBestPrefix } from './numbersModel.js';

// A ladder of SI prefixes, one rung per factor of 1,000. The orange marker sits at the value of the
// chosen quantity; drag it and every rung rewrites the same value with its own prefix.

const W = 400;
const H = 372;
const TOP = 40;
const BOTTOM = 354;
const LOG_MAX = 12; // the marker can go up to just under 1,000 G
const LOG_MIN = -12; // and down to 1 p
const k = (BOTTOM - TOP) / (LOG_MAX - LOG_MIN);
const yOf = (lg) => TOP + (LOG_MAX - lg) * k;
const RAIL_L = 86;
const RAIL_R = 140;
const MID = (RAIL_L + RAIL_R) / 2;
const sup = (n) => String(n).replace('-', '−');

const clampLog = (lg) => Math.min(LOG_MAX - 0.001, Math.max(LOG_MIN, lg));
const round3 = (v) => Number(v.toPrecision(3));

function Sci({ value, unit }) {
  const { mantissa, exp } = scientific(value);
  return (
    <>
      {mantissa} × 10<sup>{sup(exp)}</sup> {unit}
    </>
  );
}

export default function PrefixLadder() {
  const svgRef = useRef(null);
  const [exampleId, setExampleId] = useState('led');
  const example = LADDER_EXAMPLES.find((e) => e.id === exampleId);
  const [value, setValue] = useState(example.value);
  const unit = example.unit;
  const best = withBestPrefix(value);
  const bestRung = bestExp(value);
  const plain = plainDecimal(value);
  const lg = Math.log10(value);

  const choose = (id) => {
    setExampleId(id);
    setValue(LADDER_EXAMPLES.find((e) => e.id === id).value);
  };
  const setLog = (l) => setValue(round3(10 ** clampLog(l)));

  return (
    <FigureFrame
      title="The prefix ladder"
      kind="interactive"
      hint="Drag the orange marker up or down the ladder and watch every rung rewrite the same value."
      caption="Each rung is 1,000 times the one below. The value never changes; only where the decimal point sits does. The highlighted rung is the one that leaves a number from 1 to 999."
      description={`The value is ${best.number} ${best.sym}${unit}, which is ${plain ?? 'too long to write out'} ${unit} as a plain decimal. Rungs from giga (10 to the 9) down to pico (10 to the minus 12), each a factor of 1,000 apart.`}
      controls={
        <>
          <Segmented label="Example" value={exampleId} options={LADDER_EXAMPLES.map((e) => ({ value: e.id, label: e.label }))} onChange={choose} />
          <Readout label="With the best prefix" value={`${best.number} ${best.sym}${unit}`} tone="good" />
          <Readout label="Plain decimal" value={plain ? `${plain} ${unit}` : 'too many zeros'} />
          <Readout label="Scientific notation" value={<Sci value={value} unit={unit} />} />
        </>
      }
    >
      <svg
        ref={svgRef}
        className="fk-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label="Prefix ladder"
        style={{ maxWidth: 580, margin: '0 auto', userSelect: 'none' }}
      >
        {/* rails */}
        <line x1={RAIL_L} x2={RAIL_L} y1={TOP - 8} y2={BOTTOM + 6} stroke={ui.ink2} strokeWidth="5" strokeLinecap="round" />
        <line x1={RAIL_R} x2={RAIL_R} y1={TOP - 8} y2={BOTTOM + 6} stroke={ui.ink2} strokeWidth="5" strokeLinecap="round" />
        <text x={W - 6} y={14} textAnchor="end" fontSize="13" fill={ui.ink2}>
          the same value on each rung
        </text>
        <text x={4} y={14} fontSize="13" fontWeight="700" fill={ui.ink2}>
          each rung up: × 1,000
        </text>
        {PREFIXES.map((p) => {
          const y = yOf(p.exp);
          const on = p.exp === bestRung;
          const num = plainDecimal(value / 10 ** p.exp, 3, 10);
          return (
            <g key={p.exp}>
              {on && <rect x={2} y={y - 18} width={W - 4} height={34} rx="8" fill={ui.accent} opacity="0.12" />}
              <line x1={RAIL_L} x2={RAIL_R} y1={y} y2={y} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 5 : 4} strokeLinecap="round" />
              <text x={RAIL_L - 14} y={y + 1} textAnchor="end" fontSize="19" fontWeight="800" fill={on ? ui.accent : ui.ink}>
                {p.sym || unit}
              </text>
              <text x={RAIL_L - 14} y={y + 14} textAnchor="end" fontSize="12" fill={ui.ink2}>
                {p.name === '(none)' ? 'no prefix' : p.name}
              </text>
              <text x={RAIL_R + 10} y={y + 5} fontSize="13" fill={ui.ink2}>
                10<tspan dy="-6" fontSize="10">{sup(p.exp)}</tspan>
              </text>
              <text x={W - 6} y={y + 5} textAnchor="end" fontSize="15" fontWeight={on ? 800 : 500} fill={on ? ui.accent : num ? ui.ink : ui.ink2}>
                {num ? `${num} ${p.sym}${unit}` : 'too many zeros'}
              </text>
            </g>
          );
        })}
        <DragHandle
          svgRef={svgRef}
          x={MID}
          y={yOf(lg)}
          axis="y"
          label={`${example.label}: drag up or down the ladder`}
          valueText={`${best.number} ${best.sym}${unit}`}
          onDrag={({ y }) => setLog(LOG_MAX - (y - TOP) / k)}
          onStep={(dir, big) => setLog(lg + dir * (big ? 3 : 0.25))}
        >
          <circle r="13" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <rect x="-24" y="-9" width="48" height="18" rx="9" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          <text y="4.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">
            {best.number}
          </text>
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
