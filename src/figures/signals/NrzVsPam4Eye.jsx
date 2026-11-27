import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, clamp } from './scopeModel.js';
import { FORMATS, PAM4_LEVELS, GRAY, unitInterval, nyquist, traces, eyeHeights, db } from './pamModel.js';

const LOSS_MAX = 8;
const GRAY_OF = Object.fromEntries(Object.entries(GRAY).map(([k, v]) => [v, k]));
const frac = (v) => ({ '-1': '−1', 1: '+1' })[v] ?? (v < 0 ? '−1/3' : '+1/3');

function Eye({ L, fmt, tr, heights, fs, color }) {
  let d = '';
  for (const t of tr) t.pts.forEach(([u, v], i) => { d += `${i ? 'L' : 'M'}${L.tx(u).toFixed(1)},${L.vy(v).toFixed(1)}`; });
  const levels = FORMATS[fmt].levels;
  const mid = tr[0].pts.length >> 1;
  return (
    <>
      <ScopeScreen L={L} fs={fs} showCentre={false}>
        <path d={d} fill="none" stroke={color} strokeWidth="1" opacity="0.45" />
        {heights.map((h, e) => {
          if (h <= 0.01) return null;
          const top = Math.min(...tr.filter((t) => t.sym > e).map((t) => t.pts[mid][1]));
          const bot = top - h;
          return (
            <g key={e}>
              <line x1={L.tx(0)} x2={L.tx(0)} y1={L.vy(top)} y2={L.vy(bot)} stroke={ui.accent} strokeWidth="2.2" />
              <line x1={L.tx(0) - 6} x2={L.tx(0) + 6} y1={L.vy(top)} y2={L.vy(top)} stroke={ui.accent} strokeWidth="2.2" />
              <line x1={L.tx(0) - 6} x2={L.tx(0) + 6} y1={L.vy(bot)} y2={L.vy(bot)} stroke={ui.accent} strokeWidth="2.2" />
            </g>
          );
        })}
      </ScopeScreen>
      {levels.map((v) => (
        <text key={v} x={L.x - 6} y={L.vy(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
          {fmt === 'pam4' ? `${frac(v)} (${GRAY_OF[v]})` : frac(v)}
        </text>
      ))}
      {[-1, 0, 1].map((u) => (
        <text key={u} x={L.tx(u)} y={L.y + L.h + 15} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
          {u === 0 ? '0' : `${u > 0 ? '+' : '−'}${(unitInterval(fmt) * 1e12).toFixed(1)} ps`}
        </text>
      ))}
    </>
  );
}

export default function NrzVsPam4Eye() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [loss, setLoss] = useState(0);

  const trN = traces('nrz', loss);
  const trP = traces('pam4', loss);
  const hN = eyeHeights('nrz', trN);
  const hP = eyeHeights('pam4', trP);
  const nrzH = hN[0];
  const pamH = Math.min(...hP);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const track = { x0: narrow ? 60 : 180, x1: narrow ? 380 : 600, y: 46 };
  const lx = linear([0, LOSS_MAX], [track.x0, track.x1]);
  const common = { divX: 8, divY: 6, tDiv: 0.25, tLeft: -1, vDiv: 0.4, vMid: 0 };
  const A = narrow
    ? scopeLayout({ ...common, x: 96, y: 128, w: 300, h: 200 })
    : scopeLayout({ ...common, x: 70, y: 128, w: 290, h: 260 });
  const B = narrow
    ? scopeLayout({ ...common, x: 96, y: A.y + A.h + 86, w: 300, h: 200 })
    : scopeLayout({ ...common, x: 470, y: 128, w: 290, h: 260 });
  const H = B.y + B.h + 42;
  const titles = [
    [A, 'nrz', `NRZ: 56 GBd, 1 bit per symbol, Nyquist 28 GHz`],
    [B, 'pam4', `PAM4: 28 GBd, 2 bits per symbol, Nyquist 14 GHz`],
  ];

  return (
    <FigureFrame
      title="NRZ against PAM4 at 56 Gb/s"
      kind="interactive"
      hint="Drag the channel loss up and compare how each eye closes."
      caption="PAM4 sends two bits per symbol, so the same 56 Gb/s needs only 28 GBd and the channel has to pass 14 GHz rather than 28 GHz. The price: four levels in the same swing make three eyes, each a third as tall, a loss of 9.5 dB. With only a third of the height to lose, PAM4's eyes close about as soon as NRZ's, which is why PAM4 links lean on strong equalisation and FEC."
      illustrative="loss grows linearly with frequency and is applied with zero phase; the transmitter edge is 6 ps; no equalisation or noise."
      description={`Two eyes for 56 Gb/s with the same ±1 swing. NRZ: unit interval 17.9 ps, one eye, height ${nrzH.toFixed(2)}. PAM4 (levels −1, −1/3, +1/3, +1, Gray coded 00, 01, 11, 10): unit interval 35.7 ps, three eyes, smallest height ${pamH.toFixed(2)}. Channel loss ${loss} dB at 14 GHz, ${2 * loss} dB at 28 GHz. ${nrzH > 0 && pamH > 0 ? `PAM4 eye is ${db(pamH / nrzH).toFixed(1)} dB relative to NRZ.` : 'At least one eye is closed.'}`}
      controls={
        <>
          <Button onClick={() => setLoss(0)}>No loss</Button>
          <Readout label="NRZ eye" value={nrzH > 0 ? `${(nrzH / 2 * 100).toFixed(0)} % of swing` : 'closed'} tone={nrzH > 0 ? undefined : 'bad'} />
          <Readout label="PAM4 smallest eye" value={pamH > 0 ? `${(pamH / 2 * 100).toFixed(0)} % of swing` : 'closed'} tone={pamH > 0 ? undefined : 'bad'} />
          <Readout label="PAM4 against NRZ" value={nrzH > 0 && pamH > 0 ? `${db(pamH / nrzH).toFixed(1)} dB` : '—'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="NRZ and PAM4 eye diagrams">
        <text x={track.x0} y={track.y - 22} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Channel loss <tspan fontWeight="400" fill={ui.ink2}>{`${loss} dB at 14 GHz, ${2 * loss} dB at 28 GHz`}</tspan>
        </text>
        <line x1={track.x0} x2={track.x1} y1={track.y} y2={track.y} stroke="#c47a45" strokeWidth="5" strokeLinecap="round" />
        {[0, 2, 4, 6, 8].map((l) => (
          <text key={l} x={lx(l)} y={track.y + 22} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{l} dB</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={lx(loss)}
          y={track.y}
          axis="x"
          label="Channel loss at 14 gigahertz"
          valueText={`${loss} decibels`}
          onDrag={(p) => setLoss(Math.round(clamp(lx.invert(p.x), 0, LOSS_MAX) * 2) / 2)}
          onStep={(dir, big) => setLoss(clamp(loss + dir * (big ? 2 : 0.5), 0, LOSS_MAX))}
        />
        {titles.map(([L, fmt, t]) => (
          <text key={fmt} x={L.x} y={L.y - 12} fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? t.replace(', 1 bit per symbol', '').replace(', 2 bits per symbol', '') : t}</text>
        ))}
        <Eye L={A} fmt="nrz" tr={trN} heights={hN} fs={fs} color={ui.blue} />
        <Eye L={B} fmt="pam4" tr={trP} heights={hP} fs={fs} color={ui.ink} />
        {nrzH > 0.01 && <Label x={A.tx(0) + 8} y={A.vy(0) + 4} fs={fs} color={ui.accent} weight={800}>{`${(nrzH / 2 * 100).toFixed(0)} %`}</Label>}
        {hP.map((h, e) =>
          h > 0.01 ? (
            <Label key={e} x={B.tx(0) + 8} y={B.vy((PAM4_LEVELS[e] + PAM4_LEVELS[e + 1]) / 2) + 4} fs={fs - 1} color={ui.accent} weight={800}>
              {`${(h / 2 * 100).toFixed(0)} %`}
            </Label>
          ) : null,
        )}
        {!narrow && nrzH > 0 && pamH > 0 && (
          <g>
            <path d={`M${A.x + A.w + 14},${A.vy(0)} L${B.x - 70},${B.vy(0)}`} stroke={ui.accent} strokeWidth="2" markerEnd="" />
            <path d={`M${B.x - 70},${B.vy(0)} l-8,-5 l0,10 Z`} fill={ui.accent} />
            <text x={(A.x + A.w + B.x - 56) / 2} y={A.vy(0) - 8} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.accent}>{`${db(pamH / nrzH).toFixed(1)} dB`}</text>
            <text x={(A.x + A.w + B.x - 56) / 2} y={A.vy(0) + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>eye height</text>
          </g>
        )}
        <text x={A.x} y={A.y + A.h + 32} fontSize={fs - 1} fill={ui.ink2}>{`UI ${(unitInterval('nrz') * 1e12).toFixed(1)} ps, Nyquist ${nyquist('nrz') / 1e9} GHz`}</text>
        <text x={B.x} y={B.y + B.h + 32} fontSize={fs - 1} fill={ui.ink2}>{`UI ${(unitInterval('pam4') * 1e12).toFixed(1)} ps, Nyquist ${nyquist('pam4') / 1e9} GHz`}</text>
      </svg>
    </FigureFrame>
  );
}
