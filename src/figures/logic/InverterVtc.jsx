import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { INV, operatingPoint, regionOf, switchingThreshold, unityGainPoints, vtcCurve } from './inverterModel.js';

// Voltage transfer curve of a CMOS inverter (square-law model, the chapter's MSU example values). The
// learner drags the operating point along the curve; the transistor states, the supply current and the
// logic reading of input and output update as it moves.

const W = 760;
const H = 492;
const P = { x0: 78, x1: 430, y0: 34, y1: 300 };
const C = { y0: 352, y1: 412 };
const BAND = 428;
const IMAX = 50e-6;
const RATIOS = { centred: 140 / 60, equal: 1 };
const REGION_LABEL = ['', 'NMOS off', 'NMOS saturated', 'both saturated', 'PMOS saturated', 'PMOS off'];

const x = linear([0, INV.vdd], [P.x0, P.x1]);
const y = linear([0, INV.vdd], [P.y1, P.y0]);
const yi = linear([0, IMAX], [C.y1, C.y0]);

function logicOf(v, vil, vih) {
  return v <= vil ? 0 : v >= vih ? 1 : 'X';
}

function regionColor(r) {
  return r === 'off' ? ui.ink2 : r === 'saturated' ? ui.accent : ui.ink;
}

export default function InverterVtc() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [vin, setVin] = useState(0.9);
  const [sizing, setSizing] = useState('centred');
  const ratio = RATIOS[sizing];
  const vm = switchingThreshold(ratio);
  const curve = useMemo(() => vtcCurve(ratio), [ratio]);
  const { vil, vih } = useMemo(() => unityGainPoints(ratio), [ratio]);
  const op = operatingPoint(vin, ratio);
  const region = regionOf(op);
  const nmh = INV.vdd - vih;
  const nml = vil;
  const path = curve.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join('');
  const ipath = curve
    .map(([a], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${yi(operatingPoint(a, ratio).current).toFixed(1)}`)
    .join('');
  const inLogic = logicOf(vin, vil, vih);
  const outLogic = logicOf(op.vout, vil, vih);
  const clamp = (v) => Math.max(0, Math.min(INV.vdd, Math.round(v * 100) / 100));
  const iuA = op.current * 1e6;

  // schematic on the right
  const SX = 600;
  const pmosOn = op.p !== 'off';
  const nmosOn = op.n !== 'off';

  const bands = [
    [0, INV.vtn, 1],
    [INV.vtn, vm, 2],
    [vm, INV.vdd - INV.vtp, 4],
    [INV.vdd - INV.vtp, INV.vdd, 5],
  ];

  return (
    <FigureFrame
      title="The inverter's transfer curve: a cliff in the middle"
      kind="interactive"
      hint="Drag the orange dot along the curve from 0 V to 3 V. Where does the output fall, and when does current flow?"
      caption={`The output sits at a rail for most inputs and drops steeply around the switching threshold VM, so any input outside the shaded middle is restored to a clean 0 or 1. Current flows from the supply only while both transistors conduct, peaking at VM. Making the PMOS ${(140 / 60).toFixed(2)} times wider than the NMOS centres VM at 1.5 V; equal widths pull it down to 1.33 V.`}
      illustrative="square-law transistors without channel-length modulation, so the drop at VM is vertical; real inverters have a steep but finite slope. Current is for an NMOS of W/L = 1."
      description={`CMOS inverter with VDD = 3 V, Vt = 0.7 V, k'n = 140 µA/V², k'p = 60 µA/V² and PMOS width ${sizing === 'centred' ? '2.33 times' : 'equal to'} the NMOS. VM = ${vm.toFixed(2)} V, VIL = ${vil.toFixed(2)} V, VIH = ${vih.toFixed(2)} V, so NML = ${nml.toFixed(2)} V and NMH = ${nmh.toFixed(2)} V. At Vin = ${vin.toFixed(2)} V the output is ${op.vout.toFixed(2)} V; the NMOS is ${op.n} and the PMOS is ${op.p}, and the supply current is ${iuA.toFixed(1)} µA.`}
      controls={
        <>
          <Segmented
            label="PMOS width"
            value={sizing}
            onChange={setSizing}
            options={[
              { value: 'centred', label: '2.33 × NMOS (VM 1.5 V)' },
              { value: 'equal', label: 'Same as NMOS (VM 1.33 V)' },
            ]}
          />
          <Readout label="Vin → Vout" value={`${vin.toFixed(2)} V → ${op.vout.toFixed(2)} V`} />
          <Readout label="Supply current" value={`${iuA.toFixed(1)} µA`} tone={iuA > 1 ? 'bad' : 'good'} />
          {narrow && <Readout label="Transistors" value={`NMOS ${op.n}, PMOS ${op.p}`} />}
          <Readout label="Noise margins" value={`NML ${nml.toFixed(2)} V, NMH ${nmh.toFixed(2)} V`} />
        </>
      }
    >
      <div ref={wrapRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={narrow ? `0 0 450 ${H}` : `0 0 ${W} ${H}`} role="group" aria-label="Inverter voltage transfer curve with a draggable operating point">
        {/* axes and grid */}
        {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={P.y0} y2={P.y1} stroke={ui.grid} />
            <line x1={P.x0} x2={P.x1} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={x(v)} y={P.y1 + 15} textAnchor="middle" fontSize="11" fill={ui.ink2}>
              {v}
            </text>
            <text x={P.x0 - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill={ui.ink2}>
              {v}
            </text>
          </g>
        ))}
        <text x={(P.x0 + P.x1) / 2} y={P.y1 + 30} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ink}>
          input voltage Vin (V)
        </text>
        <text x={18} y={(P.y0 + P.y1) / 2} fontSize="11.5" fontWeight="700" fill={ui.ink} transform={`rotate(-90 18 ${(P.y0 + P.y1) / 2})`} textAnchor="middle">
          output Vout (V)
        </text>

        {/* forbidden middle and thresholds */}
        <rect x={x(vil)} y={P.y0} width={x(vih) - x(vil)} height={P.y1 - P.y0} fill={signal.unknown} opacity="0.07" />
        {[
          [vil, 'VIL'],
          [vih, 'VIH'],
        ].map(([v, l]) => (
          <g key={l}>
            <line x1={x(v)} x2={x(v)} y1={P.y0} y2={P.y1} stroke={ui.ink2} strokeDasharray="3 3" />
            <text x={x(v) + (l === 'VIL' ? -4 : 4)} y={P.y0 - 6} textAnchor={l === 'VIL' ? 'end' : 'start'} fontSize="11" fontWeight="700" fill={ui.ink2}>
              {l} {v.toFixed(2)}
            </text>
          </g>
        ))}
        {/* noise margins on the output axis */}
        <rect x={P.x0 + 2} y={y(INV.vdd)} width="7" height={y(vih) - y(INV.vdd)} fill={signal.high} opacity="0.6" />
        <text x={P.x0 + 13} y={y(2.2)} fontSize="10.5" fontWeight="700" fill={signal.high}>
          NMH {nmh.toFixed(2)} V
        </text>
        <rect x={P.x0 + 2} y={y(nml)} width="7" height={y(0) - y(nml)} fill={signal.low} opacity="0.6" />
        <text x={P.x0 + 13} y={y(0.85)} fontSize="10.5" fontWeight="700" fill={signal.low}>
          NML {nml.toFixed(2)} V
        </text>
        {/* Vout = Vin and VM */}
        <line x1={x(0)} y1={y(0)} x2={x(INV.vdd)} y2={y(INV.vdd)} stroke={ui.ink2} strokeDasharray="6 5" />
        <text x={x(2.62)} y={y(2.75)} fontSize="10.5" fill={ui.ink2} textAnchor="end">
          Vout = Vin
        </text>
        <circle cx={x(vm)} cy={y(vm)} r="4" fill={ui.ink} />
        <text x={x(vm) + 7} y={y(vm) - 6} fontSize="11" fontWeight="800" fill={ui.ink}>
          VM = {vm.toFixed(2)} V
        </text>

        <path d={path} fill="none" stroke={ui.ink} strokeWidth="2.8" />

        {/* operating point guides */}
        <line x1={x(vin)} x2={x(vin)} y1={y(op.vout)} y2={C.y1} stroke={ui.accent} strokeWidth="1.3" strokeDasharray="4 3" />
        <line x1={P.x0} x2={x(vin)} y1={y(op.vout)} y2={y(op.vout)} stroke={ui.accent} strokeWidth="1.3" strokeDasharray="4 3" />

        {/* supply current */}
        <line x1={P.x0} x2={P.x1} y1={C.y1} y2={C.y1} stroke={ui.ink2} />
        <text x={P.x0 - 6} y={C.y0 + 4} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
          50 µA
        </text>
        <text x={P.x0 - 6} y={C.y1 + 4} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
          0
        </text>
        <text x={P.x1} y={C.y0 - 4} textAnchor="end" fontSize="11" fontWeight="700" fill={signal.current}>
          supply current
        </text>
        <path d={ipath} fill="none" stroke={signal.current} strokeWidth="2.4" />
        <circle cx={x(vin)} cy={yi(op.current)} r="4.5" fill={signal.current} stroke={ui.ink} strokeWidth="1" />

        {/* region band */}
        {bands.map(([a, b, r]) => (
          <g key={r}>
            <rect x={x(a) + 1} y={BAND} width={x(b) - x(a) - 2} height="22" rx="4" fill={region === r ? ui.accent : ui.paper} opacity={region === r ? 0.25 : 1} stroke={ui.grid} />
            <text x={(x(a) + x(b)) / 2} y={BAND + 15} textAnchor="middle" fontSize="10" fontWeight={region === r ? 800 : 500} fill={ui.ink}>
              {REGION_LABEL[r]}
            </text>
          </g>
        ))}
        <line x1={x(vm)} x2={x(vm)} y1={BAND - 4} y2={BAND + 26} stroke={region === 3 ? ui.accent : ui.ink} strokeWidth="2.5" />
        <text x={x(vm)} y={BAND + 40} textAnchor="middle" fontSize="10" fontWeight={region === 3 ? 800 : 500} fill={ui.ink}>
          both saturated (at VM)
        </text>

        <DragHandle
          svgRef={svgRef}
          x={x(vin)}
          y={y(op.vout)}
          axis="x"
          label="Input voltage"
          valueText={`Vin ${vin.toFixed(2)} volts, Vout ${op.vout.toFixed(2)} volts`}
          onDrag={(p) => setVin(clamp(x.invert(p.x)))}
          onStep={(dir, big) => setVin(clamp(vin + dir * (big ? 0.25 : 0.05)))}
        />

        {/* inverter schematic (left out on phones; the read-outs carry the transistor states) */}
        {!narrow && (
        <g>
          <text x={SX} y={30} textAnchor="middle" fontSize="12" fontWeight="800" fill={signal.high}>
            VDD = 3 V
          </text>
          <line x1={SX - 40} x2={SX + 40} y1={40} y2={40} stroke={signal.high} strokeWidth="3" />
          <Mos kind="p" x={SX} y={70} region={op.p} />
          <line x1={SX} x2={SX} y1={40} y2={70} stroke={pmosOn ? signal.current : ui.ink} strokeWidth={pmosOn ? 2.6 : 1.6} />
          <line x1={SX} x2={SX} y1={130} y2={190} stroke={levelColor(outLogic)} strokeWidth="3" />
          <circle cx={SX} cy={160} r="4.5" fill={levelColor(outLogic)} />
          <line x1={SX} x2={SX + 70} y1={160} y2={160} stroke={levelColor(outLogic)} strokeWidth="3" />
          <text x={SX + 74} y={156} fontSize="12" fontWeight="800" fill={ui.ink}>
            Vout
          </text>
          <text x={SX + 74} y={172} fontSize="12" fontWeight="800" fill={levelColor(outLogic)} className="fk-num">
            {op.vout.toFixed(2)} V
          </text>
          <Mos kind="n" x={SX} y={190} region={op.n} />
          <line x1={SX} x2={SX} y1={250} y2={276} stroke={nmosOn ? signal.current : ui.ink} strokeWidth={nmosOn ? 2.6 : 1.6} />
          <line x1={SX - 18} x2={SX + 18} y1={276} y2={276} stroke={signal.low} strokeWidth="3" />
          <line x1={SX - 11} x2={SX + 11} y1={282} y2={282} stroke={signal.low} strokeWidth="2.5" />
          <line x1={SX - 4} x2={SX + 4} y1={288} y2={288} stroke={signal.low} strokeWidth="2" />
          {/* input */}
          <path d={`M${SX - 108},160 H${SX - 52} M${SX - 52},100 V220 M${SX - 52},100 H${SX - 29} M${SX - 52},220 H${SX - 20}`} fill="none" stroke={levelColor(inLogic)} strokeWidth="2.6" />
          <circle cx={SX - 52} cy={160} r="4" fill={levelColor(inLogic)} />
          <text x={SX - 108} y={150} fontSize="12" fontWeight="800" fill={ui.ink}>
            Vin
          </text>
          <text x={SX - 108} y={180} fontSize="12" fontWeight="800" fill={levelColor(inLogic)} className="fk-num">
            {vin.toFixed(2)} V
          </text>
          <text x={SX - 108} y={196} fontSize="10.5" fill={ui.ink2}>
            reads as {inLogic === 'X' ? 'neither' : inLogic}
          </text>
          {iuA > 0.05 && (
            <text x={SX} y={310} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={signal.current}>
              {iuA.toFixed(1)} µA flows VDD → ground
            </text>
          )}
          <text x={SX - 120} y={340} fontSize="10.5" fill={ui.ink2}>
            <tspan x={SX - 120}>wire colours: blue reads as 0, orange as 1,</tspan>
            <tspan x={SX - 120} dy="14">red is the forbidden middle (between VIL and VIH)</tspan>
          </text>
        </g>
        )}
      </svg>
      </div>
    </FigureFrame>
  );
}

// A MOSFET drawn vertically between (x, y) and (x, y + 60), its state written beside it.
function Mos({ kind, x, y, region }) {
  const on = region !== 'off';
  const c = regionColor(region);
  return (
    <g opacity={on ? 1 : 0.45}>
      <path d={`M${x},${y} V${y + 14} H${x - 12} M${x},${y + 60} V${y + 46} H${x - 12}`} fill="none" stroke={on ? signal.current : ui.ink} strokeWidth="2.4" />
      <line x1={x - 12} x2={x - 12} y1={y + 9} y2={y + 51} stroke={c} strokeWidth="3.5" strokeDasharray={on ? undefined : '6 4'} />
      <line x1={x - 20} x2={x - 20} y1={y + 14} y2={y + 46} stroke={ui.ink} strokeWidth="2.4" />
      {kind === 'p' && <circle cx={x - 25} cy={y + 30} r="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />}
      <text x={x + 10} y={y + 26} fontSize="11.5" fontWeight="800" fill={ui.ink}>
        {kind === 'p' ? 'PMOS' : 'NMOS'}
      </text>
      <text x={x + 10} y={y + 41} fontSize="11.5" fontWeight="700" fill={c}>
        {region}
      </text>
    </g>
  );
}
