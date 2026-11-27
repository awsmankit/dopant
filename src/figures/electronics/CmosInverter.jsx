import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, signal } from '../kit/theme.js';
import { Wire, Mosfet, Capacitor, Ground, Dot, ValueKnob, Label, Sub, SchematicSvg, SplitStage } from './schematic.jsx';
import { CMOS, solveInverter, transferCurve } from './cmosInverter.js';

// Aha: at either end of the input range one transistor is off, so no current flows from VDD to
// ground; only in the steep middle are both on at once (the current spike). Widening the PMOS makes the
// pull-up stronger and slides the switching point VM to the right.
const WC = 270;
const WP = 370;
const H = 480;
const VDD = CMOS.vdd;
const A = { l: 58, r: 346, t: 34, b: 290 }; // transfer curve
const B = { t: 340, b: 432 }; // supply current
const x = linear([0, VDD], [A.l, A.r]);
const yv = linear([0, VDD], [A.b, A.t]);

const REGIONS = [
  { key: 'off/triode', text: 'NMOS off, PMOS on: output high' },
  { key: 'saturated/triode', text: 'NMOS saturated, PMOS triode' },
  { key: 'saturated/saturated', text: 'both saturated: the steep middle (VM)' },
  { key: 'triode/saturated', text: 'NMOS triode, PMOS saturated' },
  { key: 'triode/off', text: 'PMOS off, NMOS on: output low' },
];
const regionIndex = (s) => REGIONS.findIndex((r) => r.key === `${s.nmos}/${s.pmos}`);
const PLAIN = { off: 'off', triode: 'fully on (triode)', saturated: 'partly on (saturated)' };
const strength = (mode) => (mode === 'off' ? 0 : mode === 'triode' ? 1 : 0.6);

export default function CmosInverter() {
  const circuitRef = useRef(null);
  const plotRef = useRef(null);
  const [vin, setVin] = useState(0.3);
  const [wRatio, setWRatio] = useState(CMOS.mobilityRatio);
  const vtc = useMemo(() => transferCurve(wRatio), [wRatio]);
  const s = solveInverter(vin, wRatio);
  const ri = regionIndex(s);
  const iMax = 60e-6;
  const yi = linear([0, iMax], [B.b, B.t]);

  const vtcPath = vtc.pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.vin).toFixed(1)},${yv(p.vout).toFixed(1)}`).join('');
  const iPath = vtc.pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.vin).toFixed(1)},${yi(p.current).toFixed(1)}`).join('');
  const bands = useMemo(() => {
    const out = [];
    for (const p of vtc.pts) {
      const k = regionIndex(p);
      if (out.length && out[out.length - 1].k === k) out[out.length - 1].to = p.vin;
      else out.push({ k, from: p.vin, to: p.vin });
    }
    return out;
  }, [vtc]);
  const clampVin = (v) => Math.min(VDD, Math.max(0, Math.round(v * 200) / 200));
  const outHigh = s.vout > VDD / 2;

  return (
    <FigureFrame
      title="The CMOS inverter: transfer curve and supply current"
      kind="interactive"
      hint="Drag the orange dot along the transfer curve, then drag the PMOS width knob and watch VM move."
      caption="At either end of the input range one transistor is off, so no current flows from VDD to ground and the output sits at a rail. Only in the steep middle are both on, which is where the supply current peaks. A wider PMOS pulls up harder, moving the switching threshold VM to the right; about 2.5 times the NMOS width centres it."
      illustrative="Square-law long-channel model with made-up process numbers (VDD 1.8 V, thresholds 0.45 V, mobility ratio 2.5, W/L = 1); real inverters are similar in shape, not in values."
      description={`Inverter with PMOS width ${wRatio.toFixed(1)} times the NMOS width. Switching threshold VM = ${vtc.vm.toFixed(2)} V, VIL = ${vtc.vil.toFixed(2)} V, VIH = ${vtc.vih.toFixed(2)} V, noise margins low ${vtc.nml.toFixed(2)} V and high ${vtc.nmh.toFixed(2)} V. At Vin = ${vin.toFixed(2)} V the output is ${s.vout.toFixed(2)} V, the NMOS is ${s.nmos} and the PMOS ${s.pmos}, and the supply current is ${(s.current * 1e6).toFixed(1)} µA.`}
      controls={
        <>
          <Readout label="Vin → Vout" value={`${vin.toFixed(2)} → ${s.vout.toFixed(2)} V`} />
          <Readout label="Supply current" value={`${(s.current * 1e6).toFixed(1)} µA`} tone={s.current > 5e-6 ? 'bad' : 'good'} />
          <Readout label="VM" value={`${vtc.vm.toFixed(2)} V`} />
          <Readout label="Noise margins (low / high)" value={`${vtc.nml.toFixed(2)} / ${vtc.nmh.toFixed(2)} V`} />
          <Button onClick={() => setWRatio(CMOS.mobilityRatio)}>Balanced PMOS (×2.5)</Button>
          <Button onClick={() => setWRatio(1)}>Equal widths</Button>
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={circuitRef} width={WC} height={H} inSplit label="CMOS inverter schematic">
          <Label x={150} y={36} anchor="middle" size={13} color={ui.ink} weight={700}>V<Sub>DD</Sub> {VDD} V</Label>
          <Wire pts={[[100, 48], [200, 48]]} />
          <Wire pts={[[150, 48], [150, 110]]} amps={s.current} />
          <Mosfet x={130} y={144} type="p" on={strength(s.pmos)} />
          <Wire pts={[[150, 178], [150, 250]]} amps={s.current} />
          <Mosfet x={130} y={284} type="n" on={strength(s.nmos)} />
          <Wire pts={[[150, 318], [150, 380]]} amps={s.current} />
          <Ground x={150} y={380} />
          <Label x={172} y={124} size={12} color={ui.ink} weight={700}>PMOS pull-up</Label>
          <Label x={172} y={139} size={11} color={ui.ink2}>{PLAIN[s.pmos]}</Label>
          <Label x={172} y={308} size={12} color={ui.ink} weight={700}>NMOS pull-down</Label>
          <Label x={172} y={323} size={11} color={ui.ink2}>{PLAIN[s.nmos]}</Label>
          {/* gates tied together to the input */}
          <Wire pts={[[100, 144], [70, 144], [70, 284], [100, 284]]} />
          <Wire pts={[[28, 214], [70, 214]]} />
          <Dot x={70} y={214} />
          <circle cx={24} cy={214} r="5" fill={vin > VDD / 2 ? signal.high : signal.low} stroke={ui.ink} strokeWidth="1.6" />
          <Label x={22} y={196} size={13} color={ui.ink} weight={700}>V<Sub>in</Sub></Label>
          <Label x={22} y={238} size={12} color={ui.accent} weight={700}>{vin.toFixed(2)} V</Label>
          {/* output node with its load capacitance */}
          <Dot x={150} y={214} />
          <Wire pts={[[150, 214], [240, 214], [240, 236]]} />
          <Capacitor x1={240} y1={236} x2={240} y2={262} plate={24} />
          <Wire pts={[[240, 262], [240, 272]]} />
          <Ground x={240} y={272} />
          <Label x={222} y={254} anchor="end" size={11}>C<Sub>L</Sub></Label>
          <circle cx={240} cy={214} r="5" fill={outHigh ? signal.high : signal.low} stroke={ui.ink} strokeWidth="1.6" />
          <Label x={262} y={200} anchor="end" size={13} color={ui.ink} weight={700}>V<Sub>out</Sub> {s.vout.toFixed(2)} V</Label>
          {/* PMOS width knob */}
          <Label x={WC / 2} y={428} anchor="middle" size={12} color={ui.ink} weight={700}>
            PMOS width = {wRatio.toFixed(1)} × NMOS width
          </Label>
          <ValueKnob
            svgRef={circuitRef}
            x={WC / 2}
            y={452}
            axis="x"
            length={190}
            value={wRatio}
            min={1}
            max={5}
            scale="linear"
            step={0.1}
            onChange={setWRatio}
            label="PMOS width relative to NMOS"
            valueText={`${wRatio.toFixed(1)} times, VM ${vtc.vm.toFixed(2)} volts`}
          />
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WP} height={H} inSplit label="Transfer curve and supply current against input voltage">
          {bands.map((b, k) => (
            <g key={`${b.k}-${b.from}`}>
              <rect x={x(b.from)} y={A.t} width={Math.max(2, x(b.to) - x(b.from))} height={A.b - A.t} fill={k % 2 ? ui.blue : ui.accent} opacity={b.k === ri ? 0.16 : 0.05} />
              <Label x={(x(b.from) + x(b.to)) / 2} y={A.t - 8} anchor="middle" size={11} color={b.k === ri ? ui.accent : ui.ink2} weight={700}>
                {b.k + 1}
              </Label>
            </g>
          ))}
          {[0, 0.6, 1.2, 1.8].map((v) => (
            <g key={v}>
              <line x1={A.l} x2={A.r} y1={yv(v)} y2={yv(v)} stroke={ui.grid} />
              <Label x={A.l - 6} y={yv(v) + 4} anchor="end" size={10.5}>{v} V</Label>
              <line x1={x(v)} x2={x(v)} y1={A.t} y2={B.b} stroke={ui.grid} />
              <Label x={x(v)} y={B.b + 16} anchor="middle" size={10.5}>{v} V</Label>
            </g>
          ))}
          <Label x={(A.l + A.r) / 2} y={B.b + 36} anchor="middle" size={12}>input voltage V<Sub>in</Sub></Label>
          <Label x={A.l + 4} y={A.t + 14} size={11} color={ui.ink2}>V<Sub>out</Sub></Label>
          <line x1={x(0)} y1={yv(0)} x2={x(VDD)} y2={yv(VDD)} stroke={ui.ink2} strokeDasharray="3 4" />
          {/* VIL / VIH (slope = -1) and VM */}
          {[
            [vtc.vil, 'VIL'],
            [vtc.vih, 'VIH'],
          ].map(([v, t]) => (
            <g key={t}>
              <line x1={x(v)} x2={x(v)} y1={A.t} y2={A.b} stroke={ui.ink2} strokeDasharray="2 3" />
              <Label x={x(v) + (t === 'VIL' ? -4 : 5)} y={A.b - 6} anchor={t === 'VIL' ? 'end' : 'start'} size={10.5}>{t}</Label>
            </g>
          ))}
          <circle cx={x(vtc.vm)} cy={yv(vtc.vm)} r="4" fill="none" stroke={ui.blue} strokeWidth="2" />
          <Label x={x(vtc.vm) + 8} y={yv(vtc.vm) - 6} size={11.5} color={ui.blue} weight={700}>V<Sub>M</Sub> {vtc.vm.toFixed(2)} V</Label>
          <path d={vtcPath} fill="none" stroke={ui.ink} strokeWidth="2.6" />

          {/* supply current */}
          <line x1={A.l} x2={A.r} y1={B.b} y2={B.b} stroke={ui.ink2} />
          <Label x={A.l + 4} y={B.t - 4} size={11} color={ui.ink2}>supply current (peak {(vtc.peakCurrent * 1e6).toFixed(0)} µA)</Label>
          <path d={iPath} fill="none" stroke={ui.bad} strokeWidth="2.2" />
          <circle cx={x(vin)} cy={yi(s.current)} r="4" fill={ui.bad} />

          <line x1={x(vin)} x2={x(vin)} y1={yv(s.vout)} y2={B.b} stroke={ui.accent} strokeDasharray="3 3" />
          <DragHandle
            svgRef={plotRef}
            x={x(vin)}
            y={yv(s.vout)}
            axis="x"
            label="Input voltage"
            valueText={`Vin ${vin.toFixed(2)} volts, Vout ${s.vout.toFixed(2)} volts`}
            onDrag={(p) => setVin(clampVin(x.invert(p.x)))}
            onStep={(dir, big) => setVin(clampVin(vin + dir * (big ? 0.2 : 0.02)))}
          />
        </SchematicSvg>
      </SplitStage>
      <ol style={{ margin: 0, padding: '2px 16px 12px 36px', fontSize: '0.88rem', columns: '2 260px' }} aria-live="polite">
        {REGIONS.map((r, k) => (
          <li key={r.key} style={{ fontWeight: k === ri ? 700 : 400, color: k === ri ? ui.link : ui.ink2 }}>{r.text}</li>
        ))}
      </ol>
    </FigureFrame>
  );
}
