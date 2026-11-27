import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Toggle, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, clamp } from './scopeModel.js';
import { deBruijn, receivedWave, eyeTraces, measureEye, bestDeemphasis, maskHits, lossDb, MASK, UI } from './eyeModel.js';

const BITS = deBruijn(7);
const LEN_MAX = 30;
const ps = (t) => `${Math.round(t * 1e12)} ps`;
const mv = (v) => `${Math.round(v * 1e3)} mV`;

export default function EyeDiagramAnnotated() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [inches, setInches] = useState(0);
  const [eq, setEq] = useState(false);

  const c = eq ? bestDeemphasis(BITS, inches) : 0;
  const traces = eyeTraces(receivedWave(BITS, inches, c), BITS);
  const m = measureEye(traces);
  const hits = maskHits(traces);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const ch = { y: 34, x0: narrow ? 70 : 110, x1: narrow ? 380 : 700 };
  const lx = (len) => ch.x0 + 40 + (len / LEN_MAX) * (ch.x1 - ch.x0 - 40);
  const L = scopeLayout({ x: narrow ? 40 : 70, y: 104, w: narrow ? 340 : 640, h: narrow ? 260 : 320, divX: 10, divY: 8, tDiv: 20e-12, tLeft: -100e-12, vDiv: 0.05 });
  const H = L.y + L.h + 34;

  // one path with a subpath per trace
  let d = '';
  for (const tr of traces) {
    tr.pts.forEach(([t, v], i) => {
      d += `${i ? 'L' : 'M'}${L.tx(t).toFixed(1)},${L.vy(v).toFixed(1)}`;
    });
  }
  const maskPath = `${MASK.map(([t, v], i) => `${i ? 'L' : 'M'}${L.tx(t)},${L.vy(v)}`).join('')}Z`;
  const nyLoss = lossDb(inches, 5e9);

  return (
    <FigureFrame
      title="Reading an eye diagram, and watching loss close it"
      kind="interactive"
      hint="Drag the receiver further away to lengthen the trace, then switch on equalisation at the transmitter."
      caption="Every bit of a 10 Gb/s stream is drawn on top of the others, two bits wide. The opening is the margin: its height is the voltage margin at the sampling point, its width the timing margin at 0 V, and the smear at the crossings is jitter. A lossy trace spreads each bit into its neighbours and the eye shrinks; de-emphasis at the transmitter trades a little amplitude for cleaner edges."
      illustrative="loss is the chapter's 1.14 dB per inch at 10 GHz (dielectric only, zero phase); jitter is a fixed 20 ps of deterministic spread; the mask is an example, not a standard's."
      description={`Eye diagram of a 10 Gb/s NRZ signal (UI 100 ps, ±100 mV) after ${inches} inches of trace (${nyLoss.toFixed(1)} dB at the 5 GHz Nyquist frequency)${eq ? ` with ${Math.round(c * 100)} % de-emphasis` : ''}. Eye height ${mv(m.height)}, eye width ${ps(m.width)}, crossing spread ${ps(m.spread)}. ${hits ? 'The eye fails the mask.' : 'The eye passes the mask.'}`}
      controls={
        <>
          <Toggle label="Equalisation (transmitter de-emphasis)" checked={eq} onChange={setEq} />
          <Button onClick={() => setInches(10)}>10 inches</Button>
          <Readout label="Trace" value={inches ? `${inches} in, −${nyLoss.toFixed(1)} dB at 5 GHz` : "0 in, no loss"} />
          <Readout label="Eye height" value={mv(m.height)} tone={m.height < 0.08 ? 'bad' : undefined} />
          <Readout label="Eye width" value={ps(m.width)} />
          <Readout label="Mask" value={hits ? 'fail' : 'pass'} tone={hits ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Eye diagram with a draggable channel length">
        {/* the channel: transmitter, trace, receiver */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={eq}
          aria-label="Toggle transmitter equalisation"
          className="fk-drag"
          style={{ cursor: 'pointer' }}
          onClick={() => setEq((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setEq((v) => !v);
            }
          }}
        >
          <rect x={ch.x0 - (narrow ? 60 : 90)} y={ch.y - 18} width={narrow ? 56 : 84} height="36" rx="6" fill={eq ? ui.accent : '#fffaf0'} stroke={ui.ink} strokeWidth="1.5" />
          <text x={ch.x0 - (narrow ? 32 : 48)} y={ch.y - 2} textAnchor="middle" fontSize={fs} fontWeight="800" fill={eq ? '#fff' : ui.ink}>TX</text>
          <text x={ch.x0 - (narrow ? 32 : 48)} y={ch.y + 12} textAnchor="middle" fontSize={fs - 2} fill={eq ? '#fff' : ui.ink2}>{eq ? `EQ ${Math.round(c * 100)} %` : 'EQ off'}</text>
          <rect x={ch.x0 - (narrow ? 60 : 90)} y={ch.y - 18} width={narrow ? 56 : 84} height="36" rx="6" fill="none" stroke={ui.accent} strokeWidth="3" className="fk-drag__focus" />
        </g>
        <line x1={ch.x0 - 4} x2={lx(inches)} y1={ch.y} y2={ch.y} stroke="#c47a45" strokeWidth="5" strokeLinecap="round" />
        {[0, 10, 20, 30].map((n) => (
          <g key={n}>
            <line x1={lx(n)} x2={lx(n)} y1={ch.y + 20} y2={ch.y + 25} stroke={ui.ink2} />
            <text x={lx(n)} y={ch.y + 38} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{n} in</text>
          </g>
        ))}
        <text x={inches > 15 ? ch.x0 + 4 : ch.x1 + 30} y={ch.y - 14} textAnchor={inches > 15 ? 'start' : 'end'} fontSize={fs - 1} fill={ui.ink2}>copper trace on FR-4: drag RX to lengthen</text>
        <DragHandle
          svgRef={svgRef}
          x={lx(inches)}
          y={ch.y}
          axis="x"
          label="Trace length"
          valueText={`${inches} inches`}
          onDrag={(p) => setInches(Math.round(clamp(((p.x - ch.x0 - 40) / (ch.x1 - ch.x0 - 40)) * LEN_MAX, 0, LEN_MAX)))}
          onStep={(dir, big) => setInches(clamp(inches + dir * (big ? 5 : 1), 0, LEN_MAX))}
        >
          <circle r="18" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
          <rect x="-4" y="-16" width="40" height="32" rx="6" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
          <text x="16" y="5" textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">RX</text>
        </DragHandle>

        {/* the eye */}
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]}>
          <path d={d} fill="none" stroke={ui.blue} strokeWidth="1.1" opacity="0.55" />
          <path d={maskPath} fill={hits ? ui.bad : ui.ok} opacity={hits ? 0.4 : 0.18} stroke={hits ? ui.bad : ui.ok} strokeWidth="1.5" />
          {m.height > 0.004 && (
            <g>
              <line x1={L.tx(0)} x2={L.tx(0)} y1={L.vy(m.top)} y2={L.vy(m.bottom)} stroke={ui.accent} strokeWidth="2" />
              <line x1={L.tx(0) - 6} x2={L.tx(0) + 6} y1={L.vy(m.top)} y2={L.vy(m.top)} stroke={ui.accent} strokeWidth="2" />
              <line x1={L.tx(0) - 6} x2={L.tx(0) + 6} y1={L.vy(m.bottom)} y2={L.vy(m.bottom)} stroke={ui.accent} strokeWidth="2" />
            </g>
          )}
          {m.width > 1e-12 && (
            <g>
              <line x1={L.tx(m.left)} x2={L.tx(m.right)} y1={L.vy(0)} y2={L.vy(0)} stroke={ui.ink} strokeWidth="2" />
              <line x1={L.tx(m.left)} x2={L.tx(m.left)} y1={L.vy(0) - 6} y2={L.vy(0) + 6} stroke={ui.ink} strokeWidth="2" />
              <line x1={L.tx(m.right)} x2={L.tx(m.right)} y1={L.vy(0) - 6} y2={L.vy(0) + 6} stroke={ui.ink} strokeWidth="2" />
            </g>
          )}
          <rect x={L.tx(m.rMin)} y={L.y + 4} width={Math.max(2, L.tx(m.spread) - L.tx(0))} height={L.h - 8} fill={ui.accent} opacity="0.08" />
        </ScopeScreen>
        <Label x={L.tx(0) + 10} y={L.vy((m.top + m.bottom) / 2 + m.height * 0.25) + 4} fs={fs} color={ui.accent} weight={800}>{`height ${mv(m.height)}`}</Label>
        <Label x={L.tx(0) + 10} y={L.vy(0) + 18} fs={fs} color={ui.ink} weight={800}>{`width ${ps(m.width)}`}</Label>
        <Label x={L.tx(UI / 2) - 6} y={L.y + 16} fs={fs - 1} color={ui.accent} anchor="end">{`crossing spread ${ps(m.spread)}`}</Label>
        <Label x={L.tx(0)} y={L.vy(-0.04) + 16} fs={fs - 1} color={hits ? ui.bad : ui.ok} anchor="middle">{hits ? 'mask hit' : 'mask'}</Label>
        {[-100, -50, 0, 50, 100].map((t) => (
          <text key={t} x={L.tx(t * 1e-12)} y={L.y + L.h + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{t} ps</text>
        ))}
        {[-0.2, -0.1, 0.1, 0.2].map((v) => (
          <text key={v} x={L.x + L.w + 4} y={L.vy(v) + 4} fontSize={fs - 2} fill={ui.ink2}>{v * 1000}</text>
        ))}
        <text x={L.x + L.w + 4} y={L.y - 6} fontSize={fs - 2} fill={ui.ink2}>mV</text>
      </svg>
    </FigureFrame>
  );
}
