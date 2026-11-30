import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { Label, SchematicSvg, ValueKnob } from '../electronics/schematic.jsx';
import { Clickable } from './parts.jsx';
import { fmt } from './format.js';
import { budget, BUDGET } from './powerProjectsModel.js';

// Aha: a sensor that wakes for a few seconds and sleeps the rest lasts weeks instead of a day, and
// once it sleeps, an "always on" part such as the regulator's own current can be the biggest cost.
const W = 640;
const H = 380;
const AW = 10; // seconds shown in the zoomed awake window
const xa = linear([0, AW], [176, 440]); // awake window, to scale
const XS0 = 462; // sleep section (not to scale)
const XS1 = 606;
const ROW = { rx: 70, tx: 116, sleep: 162, reg: 208 };
const BAR = 26;
const PERIODS = [10, 20, 30, 60, 120, 300, 600, 900, 1800, 3600];
const COLORS = { rx: series[2], tx: series[1], sleep: series[3], reg: series[4] };
const round = (v, s) => Math.round(v / s) * s;

export default function PowerBudget() {
  const svgRef = useRef(null);
  const [period, setPeriod] = useState(300);
  const [tRx, setTRx] = useState(3);
  const [tTx, setTTx] = useState(0.5);
  const [reg, setReg] = useState('ap2112');
  const b = budget({ period, tRx, tTx, reg });
  const part = Object.fromEntries(b.parts.map((p) => [p.id, p]));
  const awakeEnd = tRx + tTx;

  const setRx = (v) => {
    const r = Math.min(8, Math.max(0.5, round(v, 0.1)));
    setTRx(Number(r.toFixed(1)));
    if (r + tTx > Math.min(AW, period)) setTTx(Number(Math.max(0.1, Math.min(AW, period) - r).toFixed(1)));
  };
  const setTx = (v) => setTTx(Number(Math.min(2, Math.max(0.1, round(v, 0.1)), Math.min(AW, period) - tRx).toFixed(1)));
  const setP = (p) => {
    setPeriod(p);
    if (tRx + tTx > p) {
      setTRx(Math.min(tRx, p - 0.5));
      setTTx(0.5);
    }
  };

  const rowLabel = (id, name, current) => (
    <g>
      <Label x={14} y={ROW[id] + 11} size={12} color={ui.ink} weight={700}>{name}</Label>
      <Label x={14} y={ROW[id] + 27} size={12} color={COLORS[id]} weight={700}>{current}</Label>
    </g>
  );
  const sleepFrom = xa(Math.min(AW, awakeEnd));

  // charge per cycle, as a stacked bar
  const stackW = 430;
  const starts = b.parts.reduce((a, p) => [...a, a[a.length - 1] + p.share * stackW], [176]);

  return (
    <FigureFrame
      title="A power budget for a Wi-Fi sensor"
      hint="Drag the ends of the blue and orange bars, drag the wake-up knob, and click the regulator bar to swap it."
      caption="Average current = Σ(current × time) ÷ the whole cycle. Short wake-ups and a long, deep sleep give weeks of battery; then a part that is always on, such as the regulator's own current, starts to matter most."
      illustrative="the ESP32 chip's datasheet currents (100 mA listening, 240 mA sending at full power, 10 µA in deep sleep) and a 2,000 mAh LiPo; a real development board adds its USB chip, LEDs and sensor."
      description={`One wake-up cycle of ${fmt.secs(period)}: ${tRx} s listening at 100 mA, ${tTx} s sending at 240 mA, ${fmt.secs(b.tSleep)} in deep sleep at 10 µA, and the ${BUDGET.regulators[reg].name} drawing ${fmt.mA(BUDGET.regulators[reg].iq)} all the time. Average ${fmt.mA(b.avg)}, so a 2,000 mAh battery lasts about ${fmt.hours(b.hours)}.`}
      controls={
        <>
          <Readout label="Average current" value={fmt.mA(b.avg)} />
          <Readout label="2,000 mAh LiPo lasts" value={fmt.hours(b.hours)} tone={b.days > 30 ? 'good' : b.days < 3 ? 'bad' : undefined} />
          <Readout label="Asleep" value={`${((b.tSleep / period) * 100).toFixed(1)} % of the time`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Timeline of one wake-up cycle with draggable on-times">
        <Label x={xa(0)} y={26} size={12} color={ui.ink} weight={700}>awake (first 10 s, to scale)</Label>
        <Label x={XS0} y={26} size={12} color={ui.ink} weight={700}>asleep (not to scale)</Label>
        {[0, 2, 4, 6, 8, 10].map((t) => (
          <g key={t}>
            <line x1={xa(t)} x2={xa(t)} y1={40} y2={244} stroke={ui.grid} />
            <Label x={xa(t)} y={258} anchor="middle" size={11}>{t} s</Label>
          </g>
        ))}
        {/* the break between the two sections */}
        <path d={`M446,40 L452,140 L446,244 M454,40 L460,140 L454,244`} fill="none" stroke={ui.ink2} strokeWidth="1.2" />
        <Label x={XS1} y={258} anchor="end" size={11}>{fmt.secs(period)}</Label>

        {rowLabel('rx', 'Wi-Fi listening', '100 mA')}
        {rowLabel('tx', 'Wi-Fi sending', '240 mA')}
        {rowLabel('sleep', 'Deep sleep', '10 µA')}
        {rowLabel('reg', BUDGET.regulators[reg].name, fmt.mA(BUDGET.regulators[reg].iq))}

        <rect x={xa(0)} y={ROW.rx} width={xa(tRx) - xa(0)} height={BAR} rx="4" fill={COLORS.rx} />
        <rect x={xa(tRx)} y={ROW.tx} width={Math.max(2, xa(awakeEnd) - xa(tRx))} height={BAR} rx="4" fill={COLORS.tx} />
        {awakeEnd < AW && <rect x={sleepFrom} y={ROW.sleep} width={xa(AW) - sleepFrom} height={BAR} rx="4" fill={COLORS.sleep} opacity="0.85" />}
        {b.tSleep > 0 && (
          <>
            <rect x={XS0} y={ROW.sleep} width={XS1 - XS0} height={BAR} rx="4" fill={COLORS.sleep} opacity="0.85" />
            <Label x={(XS0 + XS1) / 2} y={ROW.sleep + 18} anchor="middle" size={12} color="#fff" weight={700} stroke={COLORS.sleep}>
              {fmt.secs(b.tSleep)}
            </Label>
          </>
        )}

        <Clickable onClick={() => setReg(reg === 'ap2112' ? 'lm1117' : 'ap2112')} label={`Regulator: ${BUDGET.regulators[reg].name}. Click to swap.`}>
          <rect x={xa(0)} y={ROW.reg} width={XS1 - xa(0)} height={BAR} rx="4" fill={COLORS.reg} opacity={reg === 'lm1117' ? 0.95 : 0.5} />
          <Label x={(xa(0) + XS1) / 2} y={ROW.reg + 18} anchor="middle" size={12} color="#fff" weight={700} stroke={COLORS.reg}>
            always on: click to swap regulator
          </Label>
        </Clickable>

        <DragHandle
          svgRef={svgRef}
          x={xa(tRx)}
          y={ROW.rx + BAR / 2}
          axis="x"
          label="Time listening on Wi-Fi"
          valueText={`${tRx} s`}
          onDrag={(p) => setRx(xa.invert(p.x))}
          onStep={(d, big) => setRx(tRx + d * (big ? 1 : 0.1))}
        />
        <DragHandle
          svgRef={svgRef}
          x={xa(Math.min(AW, awakeEnd))}
          y={ROW.tx + BAR / 2}
          axis="x"
          label="Time sending"
          valueText={`${tTx} s`}
          onDrag={(p) => setTx(xa.invert(p.x) - tRx)}
          onStep={(d, big) => setTx(tTx + d * (big ? 0.5 : 0.1))}
        />

        {/* wake-up period */}
        <Label x={14} y={300} size={12} color={ui.ink} weight={700}>Wake every</Label>
        <Label x={14} y={316} size={12} color={ui.accent} weight={700}>{fmt.secs(period)}</Label>
        <ValueKnob
          svgRef={svgRef}
          x={(xa(0) + XS1) / 2}
          y={300}
          axis="x"
          length={XS1 - xa(0) - 20}
          value={period}
          options={PERIODS}
          onChange={setP}
          label="Wake-up period"
          valueText={fmt.secs(period)}
        />
        {[10, 60, 300, 900, 3600].map((p) => (
          <Label key={p} x={xa(0) + 10 + (PERIODS.indexOf(p) / (PERIODS.length - 1)) * (XS1 - xa(0) - 20)} y={326} anchor="middle" size={10}>
            {fmt.secs(p)}
          </Label>
        ))}

        {/* where the charge goes */}
        <Label x={14} y={356} size={12} color={ui.ink} weight={700}>Where the</Label>
        <Label x={14} y={371} size={12} color={ui.ink} weight={700}>charge goes</Label>
        {b.parts.map((p, k) => {
          const w = p.share * stackW;
          const x0 = starts[k];
          return (
            <g key={p.id}>
              <rect x={x0} y={344} width={w} height={26} fill={COLORS[p.id]} />
              {w > 46 && (
                <Label x={x0 + w / 2} y={362} anchor="middle" size={12} color="#fff" weight={700} stroke={COLORS[p.id]}>
                  {Math.round(p.share * 100)} %
                </Label>
              )}
            </g>
          );
        })}
        <rect x={176} y={344} width={stackW} height={26} fill="none" stroke={ui.ink2} />
        {part.reg.share > 0.3 && (
          <Label x={606} y={340} anchor="end" size={11} color={COLORS.reg} weight={700}>the regulator wastes the most</Label>
        )}
      </SchematicSvg>
    </FigureFrame>
  );
}
