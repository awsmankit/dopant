import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { CHAIN, expectedHigh, isGood, suspects, halfwayPoint, worstCaseMeasurements } from './debugModel.js';

// A signal chain from a microcontroller pin to a sensor, with one hidden broken stage. The learner
// clicks test points; a small scope shows the signal there, and the stages that are cleared grey out.
// Measuring halfway each time finds the fault in at most three measurements.

const N = CHAIN.length;
const pickFault = (not) => {
  let f;
  do f = Math.floor(Math.random() * N);
  while (f === not);
  return f;
};

function MiniScope({ x, y, w, h, tp, fault, fs, narrow }) {
  if (tp === null) {
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.4" />
        <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{narrow ? 'Click a test point' : 'Click a test point to probe it'}</text>
      </g>
    );
  }
  const good = isGood(tp, fault);
  const hi = expectedHigh(tp);
  const vy = (v) => y + h - 22 - ((h - 44) * v) / 3.3;
  const periods = 4;
  const pw = (w - 20) / periods;
  let d = `M${x + 10},${vy(0)}`;
  if (good) {
    for (let i = 0; i < periods; i++) {
      const x0 = x + 10 + i * pw;
      d += ` L${x0 + pw * 0.15},${vy(0)} L${x0 + pw * 0.15},${vy(hi)} L${x0 + pw * 0.65},${vy(hi)} L${x0 + pw * 0.65},${vy(0)} L${x0 + pw},${vy(0)}`;
    }
  } else d += ` L${x + w - 10},${vy(0)}`;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.4" />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={x} x2={x + w} y1={y + 22 + ((h - 44) * i) / 3} y2={y + 22 + ((h - 44) * i) / 3} stroke={ui.grid} strokeDasharray="2 3" />
      ))}
      <line x1={x + 10} x2={x + w - 10} y1={vy(hi)} y2={vy(hi)} stroke={ui.ink2} strokeDasharray="5 4" opacity="0.6" />
      <text x={x + w - 12} y={vy(hi) - 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{narrow ? `0 to ${hi} V` : `expected 0 to ${hi} V`}</text>
      <path d={d} fill="none" stroke={good ? ui.ok : ui.bad} strokeWidth="2.6" strokeLinejoin="round" />
      <text x={x + 10} y={y + 16} fontSize={fs - 1} fontWeight="800" fill={good ? ui.ok : ui.bad}>
        {narrow ? `TP${tp + 1}: ${good ? 'right' : 'flat line'}` : `Test point ${tp + 1}: ${good ? 'right signal' : 'flat line, no edges'}`}
      </text>
    </g>
  );
}

export default function HalfSplit() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [fault, setFault] = useState(3);
  const [measured, setMeasured] = useState({});
  const [last, setLast] = useState(null);

  const s = suspects(N, { ...measured, [N - 1]: false });
  const used = Object.keys(measured).length;
  const found = s.count === 1;
  const half = halfwayPoint(s);
  const fs = narrow ? 16 : 13;

  const probe = (k) => {
    if (found || k === N - 1) return;
    setMeasured((m) => ({ ...m, [k]: isGood(k, fault) }));
    setLast(k);
  };
  const reset = () => {
    setFault((f) => pickFault(f));
    setMeasured({});
    setLast(null);
  };

  // Geometry: a row of blocks on wide screens, a column on phones.
  const bw = narrow ? 140 : 80;
  const bh = narrow ? 38 : 56;
  const gap = narrow ? 34 : 32;
  const W = narrow ? 400 : 780;
  const blocks = CHAIN.map((_, k) =>
    narrow ? { x: 14, y: 40 + k * (bh + gap) } : { x: 14 + k * (bw + gap), y: 40 },
  );
  const tps = blocks.map((b) => (narrow ? { x: b.x + bw / 2, y: b.y + bh + gap / 2 } : { x: b.x + bw + gap / 2, y: b.y + bh / 2 }));
  const sensor = narrow ? { x: 14, y: 40 + N * (bh + gap), w: bw, h: 34 } : { x: 14 + N * (bw + gap), y: 40 + 8, w: W - 20 - (14 + N * (bw + gap)), h: bh - 16 };
  const scope = narrow ? { x: 200, y: 120, w: 190, h: 170 } : { x: 170, y: 136, w: 440, h: 130 };
  const H = narrow ? sensor.y + sensor.h + 20 : 300;
  const status = (k) => (k < s.lo || k > s.hi ? 'clear' : found ? 'found' : 'suspect');

  return (
    <FigureFrame
      title="Find the broken stage in three measurements"
      kind="interactive"
      hint="One stage is broken. Click a test point to probe it; start halfway along."
      caption="Each measurement in the middle of the suspects clears half of them. Six stages need at most three measurements, and you only know a reading is wrong because you know what the right one looks like."
      illustrative="The chain, its levels (3.3 V logic, 1.8 V after the level shifter) and the faults are made up to show the method."
      description={`A chain of six stages from a microcontroller pin to a sensor: ${CHAIN.map((c) => c.name).join(', ')}. The sensor input is wrong. ${used} measurements so far; the fault is in stages ${s.lo + 1} to ${s.hi + 1}.${found ? ` Found: ${CHAIN[s.lo].name}. ${CHAIN[s.lo].fault}` : ''}`}
      controls={
        <>
          <Readout label="Measurements" value={`${used}`} tone={found ? (used <= worstCaseMeasurements(N) ? 'good' : 'bad') : undefined} />
          <Readout label="Stages still suspect" value={`${s.count} of ${N}`} />
          <Readout label="Halving needs at most" value={`${worstCaseMeasurements(N)}`} />
          <Button primary={found} onClick={reset}>New hidden fault</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Signal chain with clickable test points">
        <text x="14" y="22" fontSize={fs} fontWeight="800" fill={ui.ink}>Signal from the microcontroller to the sensor</text>
        {/* wires */}
        {blocks.map((b, k) => {
          const next = k < N - 1 ? blocks[k + 1] : sensor;
          return narrow ? (
            <line key={`w${k}`} x1={b.x + bw / 2} x2={b.x + bw / 2} y1={b.y + bh} y2={next.y} stroke={ui.ink} strokeWidth="2" />
          ) : (
            <line key={`w${k}`} x1={b.x + bw} x2={next.x} y1={b.y + bh / 2} y2={b.y + bh / 2} stroke={ui.ink} strokeWidth="2" />
          );
        })}
        {blocks.map((b, k) => {
          const st = status(k);
          const fill = st === 'clear' ? '#ece0c8' : st === 'found' ? ui.bad : '#ffe2c7';
          return (
            <g key={CHAIN[k].id} opacity={st === 'clear' ? 0.6 : 1} style={{ transition: 'opacity 300ms' }}>
              <rect x={b.x} y={b.y} width={bw} height={bh} rx="7" fill={fill} stroke={st === 'clear' ? ui.ink2 : st === 'found' ? ui.bad : ui.accent} strokeWidth={st === 'clear' ? 1.2 : 2} />
              {(() => {
                const [first, ...rest] = CHAIN[k].name.split(' ');
                const two = !narrow && rest.length > 0;
                const col = st === 'found' ? '#fff' : ui.ink;
                return (
                  <>
                    <text x={b.x + bw / 2} y={b.y + (two ? bh / 2 - 3 : bh / 2 + 5)} textAnchor="middle" fontSize={narrow ? fs : fs - 1} fontWeight="700" fill={col}>
                      {narrow ? CHAIN[k].name : first}
                    </text>
                    {two && (
                      <text x={b.x + bw / 2} y={b.y + bh / 2 + 13} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={col}>{rest.join(' ')}</text>
                    )}
                  </>
                );
              })()}
              {st === 'clear' && (
                <path d={`M${b.x + bw - 18},${b.y + 10} l4,5 l8,-9`} fill="none" stroke={ui.ok} strokeWidth="2.4" />
              )}
            </g>
          );
        })}
        <rect x={sensor.x} y={sensor.y} width={sensor.w} height={sensor.h} rx="7" fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
        <text x={sensor.x + sensor.w / 2} y={sensor.y + sensor.h / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>Sensor</text>

        {/* test points */}
        {tps.map((p, k) => {
          const known = k === N - 1;
          const m = known ? false : measured[k];
          const done = m !== undefined;
          const isHalf = !found && !done && k === half;
          const color = done ? (m ? ui.ok : ui.bad) : ui.accent;
          const lx = narrow ? p.x + 16 : p.x;
          const ly = narrow ? p.y + 5 : p.y + 46;
          return (
            <g
              key={`tp${k}`}
              role="button"
              tabIndex={known || found ? -1 : 0}
              aria-label={known ? 'Test point 6, the sensor input: known wrong' : `Test point ${k + 1}, after ${CHAIN[k].name}${done ? (m ? ': right signal' : ': wrong') : ''}`}
              aria-disabled={known || found}
              onClick={() => probe(k)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  probe(k);
                }
              }}
              style={{ cursor: known || found ? 'default' : 'pointer' }}
              className="fk-drag"
            >
              <circle cx={p.x} cy={p.y} r="20" fill="transparent" />
              {isHalf && <circle cx={p.x} cy={p.y} r="15" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />}
              <circle cx={p.x} cy={p.y} r="8" fill={done ? color : '#fff'} stroke={color} strokeWidth="3" />
              <circle cx={p.x} cy={p.y} r="13" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
              <text x={lx} y={ly} textAnchor={narrow ? 'start' : 'middle'} fontSize={fs - 2} fontWeight="700" fill={done ? color : ui.ink2}>
                {known ? 'TP6 wrong' : `TP${k + 1}${done ? (m ? ' ok' : ' wrong') : ''}`}
              </text>
              {last === k && (
                <g pointerEvents="none">
                  <line x1={p.x + (narrow ? -14 : 0)} y1={p.y - 8} x2={p.x + (narrow ? -34 : 0)} y2={p.y - (narrow ? 22 : 30)} stroke={ui.ink} strokeWidth="5" strokeLinecap="round" />
                  <line x1={p.x} y1={p.y - 6} x2={p.x + (narrow ? -14 : 0)} y2={p.y - (narrow ? 8 : 10)} stroke={ui.ink} strokeWidth="2" />
                </g>
              )}
            </g>
          );
        })}

        <MiniScope {...scope} tp={last} fault={fault} fs={fs} narrow={narrow} />
        {found && (
          <text x={narrow ? scope.x : scope.x + scope.w / 2} y={scope.y + scope.h + 22} textAnchor={narrow ? 'start' : 'middle'} fontSize={fs} fontWeight="800" fill={ui.bad}>
            {narrow ? `Found: stage ${s.lo + 1}` : `Found it: stage ${s.lo + 1}, the ${CHAIN[s.lo].name.toLowerCase()}`}
          </text>
        )}
      </svg>
      <div className={`fk-panel${found ? ' fk-panel--bad' : ''}`} aria-live="polite">
        {found ? (
          <>
            <p className="fk-panel__title">{`Stage ${s.lo + 1}: ${CHAIN[s.lo].name}, in ${used} measurement${used === 1 ? '' : 's'}`}</p>
            <p>{CHAIN[s.lo].fault} Right at its input, wrong at its output.</p>
          </>
        ) : (
          <>
            <p className="fk-panel__title">{`Suspects: stages ${s.lo + 1} to ${s.hi + 1}`}</p>
            <p>{`Probe in the middle of the suspects, at TP${half + 1}. Right there means the fault is after it; wrong means it is at or before it.`}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
