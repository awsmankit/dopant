import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useStepper } from '../kit/hooks.js';
import { linear } from '../kit/scales.js';
import { ui, signal } from '../kit/theme.js';
import { Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { clamp } from './scopeModel.js';
import { VREF, BITS, sarSteps, idealCode, bin, lsb } from './sarModel.js';

const v4 = (v) => `${v.toFixed(4)} V`;
const COUNT = BITS + 1; // ten comparisons, then the result

export default function SarStepThrough() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [vin, setVin] = useState(2.93);
  const stepper = useStepper(COUNT, { intervalMs: 1300 });
  const s = stepper.step;
  const steps = sarSteps(vin);
  const done = s >= BITS;
  const cur = done ? null : steps[s];
  const code = done ? steps[BITS - 1].code : s > 0 ? steps[s - 1].code : 0;
  const range = done ? steps[BITS - 1].after : cur.before;

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const top = 34;
  const bot = narrow ? 300 : 340;
  const full = linear([0, VREF], [bot, top]);
  const ax1 = narrow ? 58 : 70; // full-scale axis x
  const ax2 = narrow ? 238 : 260; // zoom axis x
  const axW = narrow ? 56 : 70;
  // the zoom axis shows the range still in play, padded by a quarter on each side
  const span = range[1] - range[0];
  const zoom = linear([range[0] - span / 4, range[1] + span / 4], [bot, top]);
  const zy = (v) => clamp(zoom(v), top - 6, bot + 6);

  const panelX = narrow ? 50 : 446;
  const panelY = narrow ? bot + 40 : top - 4;
  const boxW = narrow ? 36 : 32;
  const rowH = narrow ? 21 : 20;
  const tableY = panelY + 144;
  const H = narrow ? tableY + 12 * rowH + 6 : Math.max(bot + 34, tableY + 12 * rowH);

  const caption = done
    ? `Done after ten comparisons: the code is ${steps[BITS - 1].code} (${bin(steps[BITS - 1].code)}), which stands for ${v4(steps[BITS - 1].after[0])} to ${v4(steps[BITS - 1].after[1])}, one LSB of ${(lsb() * 1e3).toFixed(3)} mV wide.`
    : `Bit ${cur.bit}: try code ${cur.trialCode}, so the DAC makes ${v4(cur.trialV)}. That is ${cur.keep ? 'at or below' : 'above'} the held input of ${vin.toFixed(3)} V, so ${cur.keep ? 'keep this bit at 1' : 'clear this bit to 0'}. The answer is now between ${v4(cur.after[0])} and ${v4(cur.after[1])}, half the range it had.`;

  const compOut = cur ? (cur.keep ? 1 : 0) : null;
  const trialV = cur ? cur.trialV : null;

  return (
    <FigureFrame
      title="Successive approximation is a binary search"
      kind="animation"
      hint="Press Next to make one comparison at a time, and drag the orange input level to convert another voltage."
      caption="A SAR converter guesses the most significant bit first, compares its DAC voltage with the held input, and keeps or clears that bit. Each comparison halves the range the answer can be in, so ten comparisons pin a 0 to 5 V input down to one 4.883 mV step."
      description={`A 10-bit successive-approximation conversion with a 5 V reference. Input ${vin.toFixed(3)} V, ideal code ${idealCode(vin)}. ${caption} Trial codes so far: ${steps.slice(0, Math.min(s + 1, BITS)).map((x) => `${x.trialCode} ${x.keep ? 'kept' : 'cleared'}`).join(', ')}.`}
      controls={
        <>
          <StepControls stepper={stepper} count={COUNT} caption={caption} />
          <Readout label="Held input" value={`${vin.toFixed(3)} V`} />
          <Readout label="Code so far" value={`${code}`} />
          <Readout label="Range left" value={span >= 0.1 ? `${(span).toFixed(3)} V` : `${(span * 1e3).toFixed(2)} mV`} />
          <Readout label="Expected code" value={`${vin.toFixed(3)} × 1024 / 5 → ${idealCode(vin)}`} tone={done ? 'good' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Successive approximation step-through">
        {/* full-scale axis */}
        <text x={ax1 + axW / 2} y={top - 14} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>0 to 5 V</text>
        <rect x={ax1} y={top} width={axW} height={bot - top} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.2" />
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={ax1 - 4} x2={ax1} y1={full(v)} y2={full(v)} stroke={ui.ink} />
            <text x={ax1 - 7} y={full(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v} V</text>
          </g>
        ))}
        <rect x={ax1} y={full(range[1])} width={axW} height={Math.max(1.5, full(range[0]) - full(range[1]))} fill={ui.accent} opacity="0.18" />
        {steps.slice(0, Math.min(s, BITS)).map((x) => (
          <line key={x.bit} x1={ax1} x2={ax1 + axW} y1={full(x.trialV)} y2={full(x.trialV)} stroke={ui.blue} opacity="0.35" />
        ))}
        {cur && <line x1={ax1} x2={ax1 + axW} y1={full(trialV)} y2={full(trialV)} stroke={ui.blue} strokeWidth="2.5" />}
        <line x1={ax1 - 2} x2={ax1 + axW + 2} y1={full(vin)} y2={full(vin)} stroke={ui.accent} strokeWidth="2.5" />
        <DragHandle
          svgRef={svgRef}
          x={ax1 + axW / 2}
          y={full(vin)}
          axis="y"
          label="Input voltage"
          valueText={`${vin.toFixed(3)} volts`}
          onDrag={(p) => setVin(Math.round(clamp(full.invert(p.y), 0, 4.999) * 1000) / 1000)}
          onStep={(dir, big) => setVin(clamp(Math.round((vin + dir * (big ? 0.1 : 0.01)) * 1000) / 1000, 0, 4.999))}
        />
        {/* magnifier lines from the range on the full axis to the zoom axis */}
        <path
          d={`M${ax1 + axW},${full(range[1])} L${ax2},${zoom(range[1])} M${ax1 + axW},${full(range[0])} L${ax2},${zoom(range[0])}`}
          stroke={ui.accent}
          strokeDasharray="3 3"
          opacity="0.6"
          fill="none"
        />
        {/* zoom axis */}
        <text x={ax2 + axW / 2} y={top - 14} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>zoomed in</text>
        <rect x={ax2} y={top} width={axW} height={bot - top} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.2" />
        <rect x={ax2} y={zoom(range[1])} width={axW} height={zoom(range[0]) - zoom(range[1])} fill={ui.accent} opacity="0.18" />
        {[range[0], range[1]].map((v, i) => (
          <text key={i} x={ax2 + axW + 6} y={zoom(v) + 4} fontSize={fs - 1} fill={ui.ink2} className="fk-num">{v.toFixed(4)}</text>
        ))}
        {cur && (
          <>
            <line x1={ax2} x2={ax2 + axW} y1={zy(trialV)} y2={zy(trialV)} stroke={ui.blue} strokeWidth="2.5" />
            <Label x={ax2 - 6} y={zy(trialV) + 4} fs={fs - 1} color={ui.blue} anchor="end" halo={ui.paper}>DAC</Label>
          </>
        )}
        <line x1={ax2} x2={ax2 + axW} y1={zy(vin)} y2={zy(vin)} stroke={ui.accent} strokeWidth="2.5" />
        <Label x={ax2 - 6} y={zy(vin) + (cur && Math.abs(zy(vin) - zy(trialV)) < 14 ? (zy(vin) > zy(trialV) ? 12 : -4) : 4)} fs={fs - 1} color={ui.accent} anchor="end" halo={ui.paper}>
          input
        </Label>
        {cur && (
          <text x={ax2 + axW / 2} y={bot + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
            {span >= 0.1 ? `${span.toFixed(3)} V tall` : `${(span * 1e3).toFixed(2)} mV tall`}
          </text>
        )}

        {/* comparator */}
        <g transform={`translate(${panelX} ${panelY})`}>
          <path d="M0,4 L0,64 L52,34 Z" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x="5" y="22" fontSize={fs} fontWeight="800" fill={ui.accent}>+</text>
          <text x="6" y="56" fontSize={fs} fontWeight="800" fill={ui.blue}>−</text>
          <text x="-4" y="20" textAnchor="end" fontSize={fs - 1} fill={ui.accent}>input</text>
          <text x="-4" y="56" textAnchor="end" fontSize={fs - 1} fill={ui.blue}>DAC</text>
          <line x1="52" x2="66" y1="34" y2="34" stroke={ui.ink} strokeWidth="1.5" />
          <rect x="66" y="21" width="26" height="26" rx="5" fill={compOut === null ? ui.grid : compOut ? signal.high : signal.low} />
          <text x="79" y="39" textAnchor="middle" fontSize={fs + 2} fontWeight="800" fill="#fff" className="fk-num">{compOut ?? '–'}</text>
          <text x="100" y="31" fontSize={fs - 1} fill={ui.ink2}>{compOut === null ? 'finished' : compOut ? 'DAC ≤ input:' : 'DAC > input:'}</text>
          <text x="100" y="46" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>{compOut === null ? '' : compOut ? 'keep the 1' : 'clear to 0'}</text>
        </g>
        {/* result register */}
        <g transform={`translate(${panelX} ${panelY + 76})`}>
          {Array.from({ length: BITS }, (_, i) => {
            const bit = BITS - 1 - i;
            const decided = i < s;
            const trying = i === s && !done;
            const val = decided ? (steps[i].keep ? 1 : 0) : trying ? 1 : null;
            return (
              <g
                key={bit}
                style={{ cursor: trying ? 'pointer' : 'default' }}
                onClick={trying ? stepper.next : undefined}
                aria-hidden="true"
              >
                <rect
                  x={i * boxW + 1}
                  y="0"
                  width={boxW - 2}
                  height="28"
                  rx="4"
                  fill={decided ? (val ? signal.high : '#fffaf0') : '#fffaf0'}
                  stroke={trying ? ui.blue : decided ? (val ? signal.high : signal.low) : ui.grid}
                  strokeWidth={trying ? 2.5 : 1.5}
                  strokeDasharray={trying ? '4 2' : undefined}
                />
                <text x={i * boxW + boxW / 2} y="19" textAnchor="middle" fontSize={fs + 2} fontWeight="800" fill={decided ? (val ? '#fff' : signal.low) : trying ? ui.blue : ui.grid} className="fk-num">
                  {val ?? '·'}
                </text>
                <text x={i * boxW + boxW / 2} y="42" textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>b{bit}</text>
              </g>
            );
          })}
        </g>
        {/* table of comparisons so far */}
        <g transform={`translate(${panelX} ${tableY})`} fontSize={fs - 1}>
          {['bit', 'trial code', 'DAC voltage', 'result'].map((h, i) => (
            <text key={h} x={[0, 40, 130, 240][i]} y="0" fontWeight="700" fill={ui.ink2}>{h}</text>
          ))}
          {steps.map((x, i) =>
            i <= s && i < BITS ? (
              <g key={x.bit} opacity={i === s ? 1 : 0.85}>
                <text x="0" y={(i + 1) * rowH} fill={ui.ink} className="fk-num">{x.bit}</text>
                <text x="40" y={(i + 1) * rowH} fill={ui.ink} className="fk-num">{x.trialCode}</text>
                <text x="130" y={(i + 1) * rowH} fill={ui.blue} className="fk-num">{x.trialV.toFixed(4)} V</text>
                <text x="240" y={(i + 1) * rowH} fill={x.keep ? signal.high : signal.low} fontWeight="700">
                  {x.keep ? 'keep 1' : 'clear'}
                </text>
              </g>
            ) : null,
          )}
          {done && (
            <text x="0" y={(BITS + 1) * rowH + 4} fontWeight="800" fill={ui.ink}>
              Code {steps[BITS - 1].code} = {bin(steps[BITS - 1].code)}
            </text>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
