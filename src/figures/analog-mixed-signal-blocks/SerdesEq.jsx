import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { SERDES, pulseResponse, eyeOpening, bestPhase, ctleBoost, db20 } from './amsModel.js';
import { Box, Arrow } from './amsParts.jsx';
import { useParentWidth, clickable } from './amsUtil.js';

// Aha: the wire smears one bit into its neighbours (ISI). Each equaliser removes some of the smear:
// the CTLE also lifts the noise, the DFE does not, and the CDR's job is to sample at the best moment.

const T0 = -1;
const T1 = 8;
const pct = (v) => `${Math.round(v * 100)} %`;

function chain(narrow) {
  if (narrow) {
    return {
      W: 420, fs: 13.5, h: 40,
      blocks: [
        { id: 'ser', x: 4, y: 10, w: 74, lines: ['Serialiser'] },
        { id: 'ffe', x: 90, y: 10, w: 64, lines: ['TX FFE'] },
        { id: 'drv', x: 166, y: 10, w: 56, lines: ['Driver'] },
        { id: 'ctle', x: 22, y: 84, w: 62, lines: ['CTLE'] },
        { id: 'dfe', x: 98, y: 84, w: 116, lines: ['DFE + sampler'] },
        { id: 'des', x: 228, y: 84, w: 98, lines: ['Deserialiser'] },
      ],
      channel: { x: 234, y: 10, w: 180 },
      links: [[[78, 30], [90, 30]], [[154, 30], [166, 30]], [[222, 30], [234, 30]], [[84, 104], [98, 104]], [[214, 104], [228, 104]]],
      wrap: [[414, 30], [414, 66], [10, 66], [10, 104], [22, 104]],
      cdr: { x: 98, y: 140, w: 116 },
      plotTop: 210,
    };
  }
  return {
    W: 760, fs: 13, h: 44,
    blocks: [
      { id: 'ser', x: 6, y: 14, w: 84, lines: ['Serialiser'] },
      { id: 'ffe', x: 104, y: 14, w: 72, lines: ['TX FFE'] },
      { id: 'drv', x: 190, y: 14, w: 62, lines: ['Driver'] },
      { id: 'ctle', x: 400, y: 14, w: 66, lines: ['CTLE'] },
      { id: 'dfe', x: 480, y: 14, w: 120, lines: ['DFE + sampler'] },
      { id: 'des', x: 614, y: 14, w: 104, lines: ['Deserialiser'] },
    ],
    channel: { x: 266, y: 14, w: 120 },
    links: [[[90, 36], [104, 36]], [[176, 36], [190, 36]], [[252, 36], [266, 36]], [[386, 36], [400, 36]], [[466, 36], [480, 36]], [[600, 36], [614, 36]]],
    wrap: null,
    cdr: { x: 480, y: 76, w: 120 },
    plotTop: 150,
  };
}

export default function SerdesEq() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [eq, setEq] = useState({ ffe: false, ctle: false, dfe: false });
  const [t0, setT0] = useState(() => bestPhase({}).t);

  const C = chain(narrow);
  const W = C.W;
  const fs = C.fs;
  const P = narrow ? { l: 40, r: 330, t: C.plotTop + 20, b: C.plotTop + 210 } : { l: 56, r: 600, t: C.plotTop + 20, b: C.plotTop + 250 };
  const H = P.b + 44;
  const bar = narrow ? { x: 356, w: 34 } : { x: 650, w: 44 };
  const xs = linear([T0, T1], [P.l, P.r]);
  const ys = linear([-0.25, 1.05], [P.b, P.t]);

  const r = eyeOpening(t0, eq);
  const best = bestPhase(eq);
  const toggle = (k) => setEq((e) => ({ ...e, [k]: !e[k] }));

  let d = '';
  for (let t = T0; t <= T1 + 1e-9; t += 0.02) d += `${d ? 'L' : 'M'}${xs(t).toFixed(1)},${ys(pulseResponse(t, eq)).toFixed(1)}`;
  const [pre, main, post] = SERDES.ffe;
  const tx = eq.ffe
    ? [[-1, pre], [0, main], [1, post]]
    : [[0, 1]];
  let txd = `M${xs(T0)},${ys(0)}`;
  for (const [s, v] of tx) txd += ` L${xs(s)},${ys(0)} L${xs(s)},${ys(v)} L${xs(s + 1)},${ys(v)} L${xs(s + 1)},${ys(0)}`;
  txd += ` L${xs(T1)},${ys(0)}`;

  const eqBlock = { ffe: 'ffe', ctle: 'ctle', dfe: 'dfe' };
  const open = r.open;
  const yb = (v) => ys(v);
  const segs = [];
  if (open > 0) segs.push({ from: 0, to: open, color: ui.ok, label: 'eye' });
  const isiFrom = Math.max(0, open);
  segs.push({ from: isiFrom, to: isiFrom + r.isi, color: ui.bad, label: 'ISI' });
  segs.push({ from: isiFrom + r.isi, to: isiFrom + r.isi + r.noise, color: ui.ink2, label: 'noise' });

  return (
    <FigureFrame
      title="Equalisers undo the smear; the CDR picks the moment"
      kind="interactive"
      hint="Click TX FFE, CTLE or DFE in the link to switch each equaliser on, then drag the sampling line, or let the CDR find the centre."
      caption="One bit sent alone arrives as a low, smeared hump that leaks into the next bits (red stems): inter-symbol interference. The bar on the right is the budget at the sampling moment: the main cursor minus the leaks minus noise is what is left of the eye. The CTLE also boosts the noise; the DFE cancels the next three leaks without adding any. Too much equalisation can hurt, which is why real links tune their settings during training."
      illustrative="the channel is two equal poles of 0.8 bit-times; the CTLE cancels one and adds a pole at 0.25 bit-times (3.2 times the gain at high frequency); noise is 3 % of the swing before the CTLE; the FFE taps are the DesignCon example (−0.075, 0.75, −0.175); the DFE has three taps and assumes correct decisions."
      description={`Equalisers: FFE ${eq.ffe ? 'on' : 'off'}, CTLE ${eq.ctle ? 'on' : 'off'}, DFE ${eq.dfe ? 'on' : 'off'}. Sampling ${t0.toFixed(2)} bit-times after the bit starts. Main cursor ${pct(r.main)}, leftover ISI ${pct(r.isi)}, noise ${pct(r.noise)}, so the worst-case eye opening is ${open > 0 ? pct(open) : 'closed'} of the swing. The best sampling point for these settings is ${best.t.toFixed(2)} with ${best.open > 0 ? pct(best.open) : 'no opening'}.`}
      controls={
        <>
          <Readout label="Eye opening" value={open > 0 ? pct(open) : 'closed'} tone={open > 0 ? 'good' : 'bad'} />
          <Readout label="Leftover ISI" value={pct(r.isi)} />
          <Readout label="Noise" value={`${pct(r.noise)}${eq.ctle ? ` (×${ctleBoost().toFixed(1)}, +${db20(ctleBoost()).toFixed(1)} dB)` : ''}`} />
          <Button onClick={() => setT0(best.t)}>CDR: find the centre</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A SerDes link and the response to one bit" style={{ userSelect: 'none' }}>
        {/* the link */}
        {C.links.map((pts, i) => <Arrow key={i} pts={pts} width={1.8} head={6} />)}
        {C.wrap && <Arrow pts={C.wrap} width={1.8} head={6} />}
        {C.blocks.map((b) => {
          const k = eqBlock[b.id];
          const on = k && eq[k];
          const box = (
            <Box
              x={b.x}
              y={b.y}
              w={b.w}
              h={C.h}
              lines={b.lines}
              fs={fs}
              fill={k ? (on ? '#f6c9a6' : ui.paper) : '#eee3cf'}
              stroke={k ? ui.accent : ui.ink2}
              dash={k && !on ? '5 4' : undefined}
              strokeWidth={k ? 2.4 : 1.4}
            />
          );
          if (!k) return <g key={b.id}>{box}</g>;
          return (
            <g key={b.id} {...clickable(() => toggle(k), `${b.lines[0]} equaliser`, on)}>
              {box}
              <text x={b.x + b.w - 5} y={b.y + C.h - 5} textAnchor="end" fontSize={fs - 3} fontWeight="800" fill={on ? ui.ok : ui.ink2}>{on ? 'ON' : 'off'}</text>
            </g>
          );
        })}
        {/* the channel: a long wavy trace */}
        <g>
          <path
            d={`M${C.channel.x},${C.channel.y + C.h / 2} ${Array.from({ length: 6 }, (_, i) => `q${C.channel.w / 12},${i % 2 ? 10 : -10} ${C.channel.w / 6},0`).join(' ')}`}
            fill="none"
            stroke="#c47a45"
            strokeWidth="4"
          />
          <text x={C.channel.x + C.channel.w / 2} y={C.channel.y + C.h + 12} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
            package, board, connector
          </text>
        </g>
        {/* CDR loop under the sampler */}
        <Box x={C.cdr.x} y={C.cdr.y} w={C.cdr.w} h={30} lines={['CDR (clock recovery)']} fs={fs - 2} fill="#c9d7ee" stroke={ui.blue} />
        <Arrow pts={[[C.cdr.x + 24, C.blocks[4].y + C.h], [C.cdr.x + 24, C.cdr.y]]} color={ui.blue} width={1.6} head={5} />
        <Arrow pts={[[C.cdr.x + C.cdr.w - 24, C.cdr.y], [C.cdr.x + C.cdr.w - 24, C.blocks[4].y + C.h]]} color={ui.blue} width={1.6} head={5} />

        {/* pulse response */}
        <text x={P.l} y={P.t - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>One 1 sent alone, as the receiver sees it</text>
        {Array.from({ length: T1 - T0 + 1 }, (_, i) => T0 + i).map((t) => (
          <g key={t}>
            <line x1={xs(t)} x2={xs(t)} y1={P.t} y2={P.b} stroke={ui.grid} />
            {t < T1 && <text x={xs(t + 0.5)} y={P.b + 16} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>{t === 0 ? 'bit' : t > 0 ? `+${t}` : t}</text>}
          </g>
        ))}
        <text x={(P.l + P.r) / 2} y={P.b + 34} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>time, in bit slots</text>
        <line x1={P.l} x2={P.r} y1={ys(0)} y2={ys(0)} stroke={ui.ink2} />
        {[0, 0.5, 1].map((v) => (
          <text key={v} x={P.l - 5} y={ys(v) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{v}</text>
        ))}
        <path d={txd} fill="none" stroke={ui.ink2} strokeWidth="1.4" strokeDasharray="4 3" />
        <path d={d} fill="none" stroke={ui.accent} strokeWidth="2.8" />

        {r.cursors.filter((c) => t0 + c.k >= T0 && t0 + c.k <= T1).map((c) => (
          <g key={c.k}>
            <line x1={xs(t0 + c.k)} x2={xs(t0 + c.k)} y1={ys(0)} y2={ys(c.c)} stroke={c.cancelled ? ui.ink2 : ui.bad} strokeWidth="2.4" opacity={c.cancelled ? 0.5 : 1} />
            <circle cx={xs(t0 + c.k)} cy={ys(c.c)} r="4" fill={c.cancelled ? ui.paper : ui.bad} stroke={c.cancelled ? ui.ink2 : ui.bad} strokeWidth="1.5" />
          </g>
        ))}
        {eq.dfe && (
          <text x={xs(t0 + 2)} y={ys(0) - 46} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>cancelled by DFE</text>
        )}
        <line x1={xs(t0)} x2={xs(t0)} y1={P.t} y2={P.b} stroke={ui.ok} strokeWidth="1.6" strokeDasharray="5 3" />
        <circle cx={xs(t0)} cy={ys(r.main)} r="5.5" fill={ui.ok} />
        <DragHandle
          svgRef={svgRef}
          x={xs(t0)}
          y={P.t + 6}
          axis="x"
          label="Sampling moment"
          valueText={`${t0.toFixed(2)} bit-times, eye ${open > 0 ? pct(open) : 'closed'}`}
          onDrag={({ x }) => setT0(Math.round(Math.min(3, Math.max(0, xs.invert(x))) * 50) / 50)}
          onStep={(dir, big) => setT0(Math.round(Math.min(3, Math.max(0, t0 + dir * (big ? 0.2 : 0.02))) * 50) / 50)}
        />

        {/* budget bar */}
        <text x={bar.x + bar.w / 2} y={P.t - 8} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={ui.ink}>budget</text>
        <rect x={bar.x} y={yb(r.main)} width={bar.w} height={yb(0) - yb(r.main)} fill="none" stroke={ui.ok} strokeWidth="2" />
        {segs.map((s) => (
          <rect key={s.label} x={bar.x + 3} y={yb(Math.min(1.05, s.to))} width={bar.w - 6} height={Math.max(0, yb(s.from) - yb(Math.min(1.05, s.to)))} fill={s.color} opacity="0.8" />
        ))}
        {segs.map((s) => {
          const mid = (s.from + Math.min(1.05, s.to)) / 2;
          return s.to - s.from > 0.04 ? (
            <text key={`${s.label}-t`} x={bar.x - 4} y={yb(mid) + 4} textAnchor="end" fontSize={fs - 3} fontWeight="700" fill={s.color}>{s.label}</text>
          ) : null;
        })}
        <text x={bar.x + bar.w / 2} y={P.b + 16} textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill={open > 0 ? ui.ok : ui.bad}>{open > 0 ? 'open' : 'closed'}</text>
      </svg>
    </FigureFrame>
  );
}
