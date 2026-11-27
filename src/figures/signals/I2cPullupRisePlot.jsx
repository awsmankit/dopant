import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp, perDiv } from './scopeModel.js';
import { VDD, MODES, voltage, crossTime, riseTime, rpMax, rpMin, sinkCurrent } from './pullupModel.js';

const REFS = [2200, 4700, 20000];
const RP_MIN = 500;
const RP_MAX = 50000;
const ohm = (r) => si(r, 'Ω', 3);
const nsec = (t) => `${Math.round(t * 1e9)} ns`;
const niceR = (r) => (r < 10000 ? Math.round(r / 100) * 100 : Math.round(r / 1000) * 1000);

export default function I2cPullupRisePlot() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [rp, setRp] = useState(10000);
  const [cbPf, setCbPf] = useState(100);
  const [modeKey, setModeKey] = useState('standard');
  const cb = cbPf * 1e-12;
  const mode = MODES[modeKey];

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout({ x: narrow ? 34 : 50, y: 18, w: narrow ? 372 : 700, h: narrow ? 220 : 270, divX: 10, divY: 6, tDiv: 200e-9, vDiv: 1, vMid: 2.5 });
  const sy = L.y + L.h + 64; // allowed-range strip
  const H = sy + 52;
  const rx = log10([RP_MIN, RP_MAX], [L.x, L.x + L.w]);

  const tr = riseTime(rp, cb);
  const t30 = crossTime(0.3, rp, cb);
  const t70 = crossTime(0.7, rp, cb);
  const hi = rpMax(mode.trMax, cb);
  const lo = rpMin();
  const ok = rp >= lo && rp <= hi;
  const none = hi < lo;

  const setFromT70 = (t) => setRp(niceR(clamp(t / (cb * Math.log(1 / 0.3)), RP_MIN, RP_MAX)));
  const userPts = sample((t) => voltage(t, rp, cb), L.t0, L.t1, 300);

  return (
    <FigureFrame
      title="The pull-up resistor sets how fast I²C lines rise"
      kind="interactive"
      hint="Drag the orange dot where your curve crosses 70 % to pick a pull-up, then try Fast-mode or more bus capacitance."
      caption="Nothing drives an I²C line high: the pull-up charges the bus capacitance, so the edge is an RC curve. Its rise time from 30 % to 70 % is 0.8473 × Rp × Cb. Too weak a pull-up misses the rise-time limit; too strong and a chip can no longer pull the line below 0.4 V with its 3 mA. At Fast-mode and 400 pF no resistor satisfies both."
      description={`SDA rising on a 5 V bus with Cb = ${cbPf} pF. Reference curves: 2.2 kΩ rises in ${nsec(riseTime(2200, cb))}, 4.7 kΩ in ${nsec(riseTime(4700, cb))}, 20 kΩ in ${nsec(riseTime(20000, cb))}. Chosen pull-up ${ohm(rp)}: rise time ${nsec(tr)} against the ${mode.name} limit of ${nsec(mode.trMax)}. Allowed range ${ohm(lo)} to ${ohm(hi)}${none ? ', which is empty' : ''}.`}
      controls={
        <>
          <Segmented label="Bus capacitance" value={cbPf} onChange={setCbPf} options={[50, 100, 200, 400].map((c) => ({ value: c, label: `${c} pF` }))} />
          <Segmented label="Speed" value={modeKey} onChange={setModeKey} options={[{ value: 'standard', label: '100 kHz, 1000 ns' }, { value: 'fast', label: '400 kHz, 300 ns' }]} />
          <Readout label="Pull-up" value={ohm(rp)} />
          <Readout label="Rise time" value={`${nsec(tr)} (max ${nsec(mode.trMax)})`} tone={tr <= mode.trMax ? 'good' : 'bad'} />
          <Readout label="Pulling low needs" value={`${(sinkCurrent(rp) * 1e3).toFixed(2)} mA (max 3)`} tone={rp >= lo ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="I2C rising edges for different pull-up resistors">
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]} settings={[perDiv(1, 'V'), perDiv(L.tDiv, 's'), `Cb = ${cbPf} pF`]}>
          {[0.3, 0.7].map((k) => (
            <line key={k} x1={L.x} x2={L.x + L.w} y1={L.vy(k * VDD)} y2={L.vy(k * VDD)} stroke={ui.ink2} strokeDasharray="6 4" />
          ))}
          {REFS.map((r) => (
            <Trace key={r} L={L} points={sample((t) => voltage(t, r, cb), L.t0, L.t1, 200)} color={ui.ink2} width={1.4} opacity={0.7} />
          ))}
          <Trace L={L} points={userPts} color={ui.accent} width={3} />
        </ScopeScreen>
        <Label x={L.x + 6} y={L.vy(3.5) - 5} fs={fs - 1} color={ui.ink2}>0.7 VDD = 3.5 V (reads high)</Label>
        <Label x={L.x + 30} y={L.vy(1.5) - 5} fs={fs - 1} color={ui.ink2}>0.3 VDD = 1.5 V</Label>
        {REFS.map((r) => {
          const t = Math.min(crossTime(0.86, r, cb), L.t1 * 0.72);
          const v = voltage(t, r, cb);
          return (
            <Label key={r} x={L.tx(t) + 4} y={L.vy(v) + (r === 20000 ? -8 : 14)} fs={fs - 1} color={ui.ink2}>{narrow ? ohm(r) : `${ohm(r)}: ${nsec(riseTime(r, cb))}`}</Label>
          );
        })}
        {/* the chosen curve's rise time, against the limit measured from its own 30 % point */}
        {t30 < L.t1 && (
          <>
            <Bracket x1={L.tx(t30)} x2={L.tx(Math.min(t30 + mode.trMax, L.t1))} y={L.vy(0.6)} color={tr <= mode.trMax ? ui.ok : ui.bad} fs={fs - 1} tick={4} />
            <Label x={Math.min(L.tx(t30) + 4, L.x + L.w - (narrow ? 150 : 180))} y={L.vy(0.6) + 16} fs={fs - 1} color={tr <= mode.trMax ? ui.ok : ui.bad}>{`limit: ${nsec(mode.trMax)} after 30 %`}</Label>
            <line x1={L.tx(t30)} x2={L.tx(t30)} y1={L.vy(1.5)} y2={L.vy(0.6)} stroke={ui.accent} strokeDasharray="2 2" />
            {t70 < L.t1 && <line x1={L.tx(t70)} x2={L.tx(t70)} y1={L.vy(3.5)} y2={L.vy(0.6)} stroke={ui.accent} strokeDasharray="2 2" />}
          </>
        )}
        {t70 < L.t1 ? (
          <DragHandle
            svgRef={svgRef}
            x={L.tx(t70)}
            y={L.vy(3.5)}
            axis="x"
            label="Pull-up resistance (drag the 70 % crossing)"
            valueText={`${ohm(rp)}, rise time ${nsec(tr)}`}
            onDrag={(p) => setFromT70(clamp(L.tx.invert(p.x), 1e-9, L.t1))}
            onStep={(dir, big) => setRp(niceR(clamp(rp * (dir > 0 ? (big ? 1.5 : 1.1) : big ? 1 / 1.5 : 1 / 1.1), RP_MIN, RP_MAX)))}
          />
        ) : (
          <Label x={L.x + L.w - 4} y={L.vy(4.6)} fs={fs} color={ui.bad} anchor="end">{`${ohm(rp)}: never reaches 3.5 V on screen`}</Label>
        )}
        {t70 < L.t1 && (
          <Label x={L.tx(t70) + (t70 > L.t1 * 0.7 ? -12 : 12)} y={L.vy(3.5) - 10} fs={fs} color={ui.accent} weight={800} anchor={t70 > L.t1 * 0.7 ? 'end' : 'start'}>{`${ohm(rp)}: ${nsec(tr)}`}</Label>
        )}

        {/* allowed pull-up range */}
        <text x={L.x} y={sy - 18} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Pull-ups that work {!narrow && <tspan fontWeight="400" fill={ui.ink2}>{`(${mode.name}, ${cbPf} pF, 5 V)`}</tspan>}
        </text>
        <line x1={L.x} x2={L.x + L.w} y1={sy} y2={sy} stroke={ui.ink2} strokeWidth="2" />
        {!none && <rect x={rx(clamp(lo, RP_MIN, RP_MAX))} y={sy - 8} width={Math.max(0, rx(clamp(hi, RP_MIN, RP_MAX)) - rx(clamp(lo, RP_MIN, RP_MAX)))} height="16" fill={ui.ok} opacity="0.35" />}
        <line x1={rx(lo)} x2={rx(lo)} y1={sy - 12} y2={sy + 12} stroke={ui.ink} strokeWidth="1.5" />
        <line x1={rx(clamp(hi, RP_MIN, RP_MAX))} x2={rx(clamp(hi, RP_MIN, RP_MAX))} y1={sy - 12} y2={sy + 12} stroke={ui.ink} strokeWidth="1.5" />
        <text x={rx(lo) + (none ? 4 : -4)} y={sy + 26} textAnchor={none ? 'start' : 'end'} fontSize={fs - 1} fill={ui.ink}>{`min ${ohm(lo)}`}</text>
        <text x={rx(clamp(hi, RP_MIN, RP_MAX)) + (none ? -4 : 4)} y={sy + 26} textAnchor={none ? 'end' : 'start'} fontSize={fs - 1} fill={ui.ink}>{`max ${ohm(hi)}`}</text>
        {none && <Label x={L.x + L.w} y={sy - 18} fs={fs} color={ui.bad} anchor="end" halo={ui.paper} weight={800}>max is below min: no pull-up works</Label>}
        {[1e3, 1e4].map((r) => (
          <text key={r} x={rx(r)} y={sy + 44} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{ohm(r)}</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={rx(rp)}
          y={sy}
          axis="x"
          label="Pull-up resistance"
          valueText={ohm(rp)}
          onDrag={(p) => setRp(niceR(clamp(rx.invert(p.x), RP_MIN, RP_MAX)))}
          onStep={(dir, big) => setRp(niceR(clamp(rp * (dir > 0 ? (big ? 1.5 : 1.1) : big ? 1 / 1.5 : 1 / 1.1), RP_MIN, RP_MAX)))}
        >
          <circle r="11" fill={ok ? ui.ok : ui.bad} opacity="0.25" className="fk-drag__halo" />
          <circle r="7" fill={ok ? ui.ok : ui.bad} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
