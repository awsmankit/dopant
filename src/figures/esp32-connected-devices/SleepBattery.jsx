import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import {
  AWAKE_MA,
  AWAKE_MAX_S,
  AWAKE_MIN_S,
  BATTERY_MAH,
  CURRENT,
  batteryHours,
  dutyCycle,
  formatCurrent,
  formatHours,
  formatInterval,
  fractionFromPeriod,
  periodFromFraction,
  stepPeriod,
} from './esp32Model.js';
import { HALO } from './clickable.js';

// Current against time over two wake-send-sleep cycles. Drag the second wake-up to change how often the
// sensor wakes, and the end of the first awake block to change how long it stays awake.

const DEFAULT = { awakeS: 2, periodS: 600 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snapHalf = (v) => Math.round(v * 2) / 2;

export default function SleepBattery() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [st, setSt] = useState(DEFAULT);
  const { awakeS, periodS } = st;
  const d = dutyCycle({ awakeS, periodS });
  const life = batteryHours(BATTERY_MAH, d.avgMa);
  const neverSleeps = batteryHours(BATTERY_MAH, AWAKE_MA);

  const W = narrow ? 360 : 680;
  const fs = narrow ? 11.5 : 12.5;
  const L = narrow ? 44 : 60;
  const R = W - 14;
  const top = 34;
  const base = narrow ? 196 : 210;
  const yOf = (ma) => base - (ma / 120) * (base - top);
  // not-to-scale time axis: awake blocks scale linearly, sleep scales with log(interval)
  const wOn = (s) => 18 + ((s - AWAKE_MIN_S) / (AWAKE_MAX_S - AWAKE_MIN_S)) * (narrow ? 34 : 60);
  const on = wOn(awakeS);
  const x0 = L + 12;
  const sleepMin = narrow ? 40 : 60;
  const sleepMax = R - x0 - 2 * wOn(AWAKE_MAX_S) - 20;
  const sleepW = sleepMin + fractionFromPeriod(periodS) * (sleepMax - sleepMin);
  const x2 = x0 + on + sleepW; // second wake-up
  const yAwake = yOf(AWAKE_MA);
  const ySleep = base - 1.5;

  const setAwake = (s) => setSt((p) => ({ ...p, awakeS: clamp(snapHalf(s), AWAKE_MIN_S, AWAKE_MAX_S) }));
  const setPeriodX = (x) => setSt((p) => ({ ...p, periodS: periodFromFraction((x - x0 - wOn(p.awakeS) - sleepMin) / (sleepMax - sleepMin)) }));

  const trace = [
    `M ${L} ${ySleep}`,
    `H ${x0}`,
    `V ${yAwake}`,
    `H ${x0 + on}`,
    `V ${ySleep}`,
    `H ${x2}`,
    `V ${yAwake}`,
    `H ${x2 + on}`,
    `V ${ySleep}`,
    `H ${R}`,
  ].join(' ');

  const charge = `(${AWAKE_MA} mA × ${awakeS} s + ${d.sleepMa} mA × ${d.sleepS} s)`;
  const result = `÷ ${periodS} s = ${formatCurrent(d.avgMa)}`;
  const awakePct = Math.round(d.awakeShare * 100);
  const barX = L;
  const barW = R - L;
  const barY = base + (narrow ? 100 : 88);
  const H = barY + 40;

  return (
    <FigureFrame
      title="Wake, send, sleep: where the battery goes"
      kind="interactive"
      hint="Drag the second wake-up left or right to change how often the sensor wakes; drag the end of the first block to change how long it stays awake."
      caption="Average current is the charge used in one cycle divided by the cycle time. Waking less often, or for less time, is what makes the battery last; with very long intervals the 10 µA of sleep current sets the limit."
      illustrative={`the time axis is not to scale (sleep is stretched on a log scale). The awake phase is assumed to average ${AWAKE_MA} mA, the ESP32's receive current; transmit bursts reach ${CURRENT.txMa} mA. The battery is ${BATTERY_MAH} mAh with no self-discharge or regulator losses.`}
      description={`Awake ${awakeS} s at ${AWAKE_MA} mA every ${formatInterval(periodS)}, asleep at ${CURRENT.deepSleepUa} µA. Average ${formatCurrent(d.avgMa)}; a ${BATTERY_MAH} mAh battery lasts about ${formatHours(life)} (${formatHours(neverSleeps)} if it never sleeps). ${awakePct} % of the charge is used awake.`}
      controls={
        <>
          <Readout label="Wakes every" value={formatInterval(periodS)} />
          <Readout label="Average current" value={formatCurrent(d.avgMa)} />
          <Readout label={`${BATTERY_MAH} mAh lasts`} value={formatHours(life)} tone={life > 24 * 90 ? 'good' : life < 24 * 7 ? 'bad' : undefined} />
          <Button onClick={() => setSt(DEFAULT)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Current against time for a sensor that wakes, sends and sleeps">
        {/* axes */}
        {[0, 50, 100].map((ma) => (
          <g key={ma}>
            <line x1={L} x2={R} y1={yOf(ma)} y2={yOf(ma)} stroke={ui.grid} />
            <text x={L - 6} y={yOf(ma) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{ma} mA</text>
          </g>
        ))}
        <line x1={L} x2={R} y1={base} y2={base} stroke={ui.ink2} />
        <text x={R} y={base + 18} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{narrow ? 'time →' : 'time (not to scale)'}</text>

        {/* awake fill and the trace */}
        <rect x={x0} y={yAwake} width={on} height={base - yAwake} fill={ui.accent} opacity="0.25" />
        <rect x={x2} y={yAwake} width={on} height={base - yAwake} fill={ui.accent} opacity="0.25" />
        <path d={trace} fill="none" stroke={ui.accent} strokeWidth="2.5" strokeLinejoin="round" />
        <text x={x0 + on / 2} y={yAwake - 8} textAnchor="middle" fontSize={fs - 1} fill={ui.ink} {...HALO}>awake {awakeS} s</text>
        <text x={L} y={base + 18} fontSize={fs - 1} fill={ui.blue}>
          {narrow ? `sleep: ${CURRENT.deepSleepUa} µA (looks like 0)` : `deep sleep: ${CURRENT.deepSleepUa} µA, which looks like zero at this scale`}
        </text>

        {/* the cycle */}
        <line x1={x0} x2={x2} y1={base + 47} y2={base + 47} stroke={ui.ink} />
        <line x1={x0} x2={x0} y1={base + 41} y2={base + 53} stroke={ui.ink} />
        <line x1={x2} x2={x2} y1={base + 41} y2={base + 53} stroke={ui.ink} />
        <text x={(x0 + x2) / 2} y={base + 43} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink} {...HALO}>
          one cycle: {formatInterval(periodS)}
        </text>

        {/* formula */}
        {narrow ? (
          <text x={8} y={base + 72} fontSize={fs - 0.5} fill={ui.ink}>
            <tspan fontWeight="700">average = </tspan>
            {charge}
            <tspan x={8} dy="16">{result}</tspan>
          </text>
        ) : (
          <text x={L} y={base + 72} fontSize={fs} fill={ui.ink}>
            <tspan fontWeight="700">average = </tspan>
            {charge} {result}
          </text>
        )}

        {/* where the charge goes */}
        <rect x={barX} y={barY} width={barW} height="16" rx="3" fill={ui.blue} opacity="0.75" />
        <rect x={barX} y={barY} width={barW * d.awakeShare} height="16" rx="3" fill={ui.accent} />
        <text x={barX} y={barY + 32} fontSize={fs - 1} fill={ui.ink}>
          <tspan fill={ui.accent} fontWeight="700">■ awake {awakePct} %</tspan>
          <tspan dx="12" fill={ui.blue} fontWeight="700">■ asleep {100 - awakePct} %</tspan>
          {!narrow && <tspan dx="12" fill={ui.ink2}>of the charge per cycle</tspan>}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={x0 + on}
          y={(yAwake + base) / 2}
          axis="x"
          label="Awake time"
          valueText={`${awakeS} s`}
          onDrag={({ x }) => setAwake(AWAKE_MIN_S + ((x - x0 - 18) / (narrow ? 34 : 60)) * (AWAKE_MAX_S - AWAKE_MIN_S))}
          onStep={(dir, big) => setAwake(awakeS + dir * (big ? 2 : 0.5))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-10" width="10" height="20" rx="3" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={x2}
          y={(yAwake + base) / 2}
          axis="x"
          label="Time of the next wake-up"
          valueText={`every ${formatInterval(periodS)}`}
          onDrag={({ x }) => setPeriodX(x)}
          onStep={(dir) => setSt((p) => ({ ...p, periodS: stepPeriod(p.periodS, dir) }))}
        />
      </svg>
    </FigureFrame>
  );
}
