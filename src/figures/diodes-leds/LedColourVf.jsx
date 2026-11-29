import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, SplitStage, Label, Sub } from '../electronics/schematic.jsx';
import { COLOUR_LEDS, ledPhotonEv, supplyVerdict } from './diodesModel.js';

// Five LEDs on one voltage axis: the photon energy (as volts), the typical forward voltage and the
// range up to the datasheet maximum. The learner drags the supply line across them and reads, row by
// row, how much voltage is left for the series resistor.

const W = 440;
const ROW = 58;
const TOP = 66;
const H = TOP + ROW * COLOUR_LEDS.length + 36;
const X0 = 104;
const X1 = W - 18;
const xs = linear([1.5, 6], [X0, X1]);
const VMIN = 1.8;
const VMAX = 6;

const fmt = (v) => `${v.toFixed(1)} V`;

function statusText(v) {
  if (v.status === 'all') return `${fmt(v.leftWorst)} to ${fmt(v.left)} left for the resistor`;
  if (v.status === 'some') return `typical part: ${fmt(v.left)} left; worst-case part: none`;
  return 'no voltage left for a resistor';
}

// the shorter wording drawn on the figure, so it fits on a phone
function shortText(v) {
  if (v.status === 'all') return `${fmt(v.leftWorst)} to ${fmt(v.left)} for the resistor`;
  if (v.status === 'some') return `${fmt(v.left)} for the resistor; worst case none`;
  return 'no room for a resistor';
}

export default function LedColourVf() {
  const svgRef = useRef(null);
  const [vs, setVs] = useState(3.3);
  const clamp = (v) => Math.min(VMAX, Math.max(VMIN, Math.round(v * 10) / 10));
  const verdicts = COLOUR_LEDS.map((l) => ({ led: l, v: supplyVerdict(vs, l) }));
  const allOk = verdicts.filter((r) => r.v.status === 'all').map((r) => r.led.name.toLowerCase());

  return (
    <FigureFrame
      title="The colour sets the forward voltage"
      kind="interactive"
      hint="Drag the orange supply line left and right. Stop at 3.3 V, then at 5 V, and read each row."
      caption="Bluer light needs more energy per photon, so the LED needs more voltage. Every LED also varies from part to part, up to its datasheet maximum. The resistor only gets what the supply has left over."
      illustrative="datasheet values at 20 mA and 25 °C. The white LED makes its light with a phosphor, so it has no single photon energy."
      description={`Supply ${fmt(vs)}. ${verdicts.map((r) => `${r.led.name}: typical ${fmt(r.led.vfTyp)}, maximum ${fmt(r.led.vfMax)}, ${statusText(r.v)}.`).join(' ')}`}
      controls={
        <>
          <Readout label="Supply" value={fmt(vs)} />
          <Readout label="Every part lights with room for a resistor" value={allOk.length ? allOk.join(', ') : 'none'} tone={allOk.length === COLOUR_LEDS.length ? 'good' : undefined} />
          <Button onClick={() => setVs(3.3)}>3.3 V</Button>
          <Button onClick={() => setVs(5)}>5 V</Button>
        </>
      }
    >
      <SplitStage>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="LED forward voltages against a supply voltage" inSplit>
        {/* legend */}
        <g>
          <path d="M8,22 l6,-6 l6,6 l-6,6Z" fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
          <Label x={26} y={27} size={12.5}>photon energy</Label>
          <circle cx={160} cy={22} r={6} fill={ui.ink} />
          <Label x={172} y={27} size={12.5}>typical V<Sub>F</Sub></Label>
          <rect x={272} y={17} width={26} height={10} rx={5} fill={ui.ink2} opacity="0.45" />
          <Label x={304} y={27} size={12.5}>to maximum</Label>
        </g>

        {/* volt grid */}
        {[2, 3, 4, 5, 6].map((v) => (
          <g key={v}>
            <line x1={xs(v)} x2={xs(v)} y1={TOP - 14} y2={H - 34} stroke={ui.grid} />
            <Label x={xs(v)} y={H - 16} anchor="middle" size={12.5}>{`${v} V`}</Label>
          </g>
        ))}

        {/* the supply line sits under the row labels so their halo keeps them legible */}
        <line x1={xs(vs)} x2={xs(vs)} y1={TOP - 14} y2={H - 34} stroke={ui.accent} strokeWidth="2.5" />

        {verdicts.map(({ led, v }, i) => {
          const y = TOP + i * ROW + 14;
          const e = ledPhotonEv(led);
          const lit = v.status === 'all' ? 1 : v.status === 'some' ? 0.45 : 0;
          const cut = Math.min(Math.max(vs, led.vfTyp), led.vfMax);
          return (
            <g key={led.id}>
              {/* the LED as a lamp: glows when every part has room for a resistor */}
              <circle cx={16} cy={y} r={10} fill={led.color} opacity={0.15 + 0.85 * lit} stroke={led.color} strokeWidth="1.8" />
              {lit > 0 && <circle cx={16} cy={y} r={15} fill={led.color} opacity={0.18 * lit} />}
              <Label x={32} y={y + 5} size={14} weight={700} color={ui.ink}>{led.name}</Label>

              <line x1={X0} x2={X1} y1={y} y2={y} stroke={ui.grid} strokeWidth="1.5" />
              {/* range typical to maximum: the part past the supply line is drawn in red */}
              <rect x={xs(led.vfTyp)} y={y - 6} width={xs(led.vfMax) - xs(led.vfTyp)} height={12} rx={6} fill={led.color} opacity="0.4" />
              {vs < led.vfMax && (
                <rect x={xs(cut)} y={y - 6} width={xs(led.vfMax) - xs(cut)} height={12} rx={6} fill="none" stroke={ui.bad} strokeWidth="2" strokeDasharray="4 3" />
              )}
              <circle cx={xs(led.vfTyp)} cy={y} r={6.5} fill={led.color} stroke="#fff" strokeWidth="1.5" />
              {e != null && (Array.isArray(e) ? (
                <path d={`M${xs(e[0])},${y} l6,-6 h${xs(e[1]) - xs(e[0])} l6,6 l-6,6 h${-(xs(e[1]) - xs(e[0]))}Z`} transform="translate(-6 0)" fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
              ) : (
                <path d={`M${xs(e) - 6},${y} l6,-6 l6,6 l-6,6Z`} fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
              ))}
              <Label x={32} y={y + 27} size={12.5} color={v.status === 'all' ? ui.ok : v.status === 'some' ? ui.accent : ui.bad} weight={600}>
                {shortText(v)}
              </Label>
            </g>
          );
        })}

        {/* the supply line, dragged by its knob */}
        <Label x={xs(vs) + (vs > 4.3 ? -18 : 18)} y={TOP - 18} anchor={vs > 4.3 ? 'end' : 'start'} size={13} weight={800} color={ui.accent}>{`supply ${fmt(vs)}`}</Label>
        <DragHandle
          svgRef={svgRef}
          x={xs(vs)}
          y={TOP - 22}
          axis="x"
          label="Supply voltage"
          valueText={fmt(vs)}
          onDrag={({ x }) => setVs(clamp(xs.invert(x)))}
          onStep={(dir, big) => setVs((v) => clamp(v + dir * (big ? 1 : 0.1)))}
        />
      </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
