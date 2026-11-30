import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle, LevelLegend, WaveTrace, XHatch } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { FlopBox } from './parts.jsx';
import { SYNC, syncRun } from './seqModel.js';

// A two-flip-flop synchroniser. An outside signal (a button) steps from 0 to 1 at a moment the learner
// drags. If the step lands in FF1's setup-hold window, FF1 hangs (metastable) and then falls to 0 or 1;
// FF2, one clock later, only ever sees a settled value.

const START = 14;

export default function TwoFlopSync() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 520;
  const fs = narrow ? 1.3 : 1;
  const W = narrow ? 420 : 600;
  const LABEL_W = narrow ? 62 : 84;
  const XL = 8 + LABEL_W;
  const XR = W - 14;
  const x = (t) => XL + (t / SYNC.end) * (XR - XL);
  const tOf = (px) => ((px - XL) / (XR - XL)) * SYNC.end;

  const [inEdge, setInEdge] = useState(START);
  const [outcome, setOutcome] = useState(1);
  const r = syncRun(inEdge, outcome);
  const meta = r.metaEdge !== null;
  const hatch = 'syncXHatch';

  // schematic geometry
  const SY = 30; // top of the flip-flop boxes
  const FW = narrow ? 70 : 72;
  const FH = 58;
  const srcW = narrow ? 92 : 112;
  const ff1x = narrow ? 128 : 182;
  const ff2x = narrow ? 252 : 330;
  const dY = SY + 20;
  const clkPinY = SY + FH - 14;
  const busY = SY + FH + 22;

  const TOP = busY + 66;
  const ROW = narrow ? 58 : 52;
  const TH = 20;
  const rows = [
    { key: 'clk', label: 'CLK', wave: r.clk },
    { key: 'in', label: 'Button', wave: r.input },
    { key: 'ff1', label: 'FF1 Q', wave: r.ff1 },
    { key: 'ff2', label: 'FF2 Q', wave: r.ff2 },
  ];
  const yOf = (i) => TOP + i * ROW;
  const H = TOP + rows.length * ROW + 24;

  const setT = (t) => setInEdge(Math.max(1, Math.min(SYNC.end - 12, Math.round(t))));
  const late = r.cyclesLate;
  const metaLabel = meta ? (narrow ? 'hangs' : 'FF1 hangs between 0 and 1') : null;

  return (
    <FigureFrame
      title="Two flip-flops in a row: a synchroniser"
      kind="interactive"
      hint="Drag the button's edge (orange handle) into a shaded window just before a clock edge. FF1 hangs; watch whether FF2 ever does."
      caption="The button can change at any moment, so sometimes it lands in FF1's setup-hold window and FF1 hangs for a while. The second flip-flop samples FF1 a whole clock period later, by when FF1 has almost always settled. The rest of the chip sees a clean 1, one or two cycles after the button changed."
      illustrative="time units, the window and the hang time are chosen for the drawing. A real hang has no fixed length: very rarely it lasts longer than a clock period, and then FF2 can fail too (the previous figure shows how rare)."
      description={`Synchroniser: the button feeds FF1, FF1 feeds FF2, both on one clock with rising edges at ${r.edges.join(', ')}. Each edge has a window from ${SYNC.tsu} units before to ${SYNC.th} unit after it. The button rises at ${inEdge}. ${meta ? `That is inside the window of the edge at ${r.metaEdge}, so FF1 hangs (metastable) from ${r.metaEdge + SYNC.tcq} to ${r.metaEdge + SYNC.tcq + SYNC.settle} and then settles to ${outcome}.` : 'That is outside every window, so FF1 captures it cleanly.'} FF2 rises at ${r.ff2High}, ${late} clock ${late === 1 ? 'cycle' : 'cycles'} after the edge the change met, and is never unknown.`}
      controls={
        <>
          <Segmented
            label="When FF1 hangs, it settles to"
            value={outcome}
            onChange={setOutcome}
            options={[
              { value: 1, label: '1' },
              { value: 0, label: '0' },
            ]}
          />
          <Readout label="FF1 hung" value={meta ? 'yes (metastable)' : 'no'} tone={meta ? 'bad' : 'good'} />
          <Readout label="FF2 output" value={`clean 1, ${late} ${late === 1 ? 'cycle' : 'cycles'} late`} tone="good" />
          <Button onClick={() => setInEdge(START)}>Clear of the edge</Button>
          <Button onClick={() => setInEdge(19)}>Hit the window</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two-flip-flop synchroniser with its waveforms and a draggable button edge">
          <KitStyle />
          <defs>
            <XHatch id={hatch} />
          </defs>

          {/* schematic */}
          <rect x={8} y={dY - 18} width={srcW} height={36} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
          <text x={8 + srcW / 2} y={dY - 2} textAnchor="middle" fontSize={12 * fs} fontWeight="800" fill={ui.ink}>Button</text>
          <text x={8 + srcW / 2} y={dY + 12} textAnchor="middle" fontSize={9.5 * fs} fill={ui.ink2}>no clock</text>
          <line x1={8 + srcW} x2={ff1x} y1={dY} y2={dY} stroke={ui.ink} strokeWidth="2.2" />
          <line x1={ff1x + FW} x2={ff2x} y1={dY} y2={dY} stroke={meta ? signal.unknown : ui.ink} strokeWidth="2.2" strokeDasharray={meta ? '5 3' : undefined} />
          <line x1={ff2x + FW} x2={W - 14} y1={dY} y2={dY} stroke={ui.ok} strokeWidth="2.4" />
          <path d={`M${W - 22},${dY - 6} L${W - 14},${dY} L${W - 22},${dY + 6}`} fill="none" stroke={ui.ok} strokeWidth="2.2" />
          <text x={W - 14} y={dY - 10} textAnchor="end" fontSize={11 * fs} fontWeight="700" fill={ui.ok}>{narrow ? 'chip' : 'rest of the chip'}</text>
          <FlopBox x={ff1x} y={SY} w={FW} h={FH} label="FF1" fs={fs} stroke={meta ? signal.unknown : ui.ink} />
          <FlopBox x={ff2x} y={SY} w={FW} h={FH} label="FF2" fs={fs} />
          {/* one clock wire to both */}
          <path d={`M${ff1x - 40},${busY} H${ff2x - 14} M${ff1x - 14},${busY} V${clkPinY} H${ff1x} M${ff2x - 14},${busY} V${clkPinY} H${ff2x}`} fill="none" stroke={ui.ink2} strokeWidth="2" />
          <circle cx={ff1x - 14} cy={busY} r="3.4" fill={ui.ink2} />
          <text x={ff1x - 46} y={busY + 4} textAnchor="end" fontSize={12 * fs} fontWeight="800" fill={ui.ink2}>CLK</text>
          {metaLabel && (
            <text x={ff1x + FW / 2} y={SY - 8} textAnchor="middle" fontSize={11 * fs} fontWeight="800" fill={signal.unknown}>
              {metaLabel}
            </text>
          )}

          {!narrow && <LevelLegend x={W - 360} y={TOP - 34} items={[1, 0, 'X']} labels={{ 1: '1 (high)', 0: '0 (low)', X: 'X (hanging)' }} />}

          {/* windows and edges */}
          {r.edges.map((e, k) => {
            const hit = e === r.metaEdge;
            return (
              <g key={e}>
                <rect x={x(e - SYNC.tsu)} y={yOf(1) - 8} width={x(e + SYNC.th) - x(e - SYNC.tsu)} height={TH + 16} fill={hit ? signal.unknown : ui.accent} opacity={hit ? 0.22 : 0.14} />
                <line x1={x(e)} x2={x(e)} y1={yOf(0) - 6} y2={H - 22} stroke={ui.ink2} strokeWidth="1" strokeDasharray="3 3" />
                <text x={x(e)} y={yOf(0) - 10} textAnchor="middle" fontSize={10.5 * fs} fontWeight="700" fill={ui.ink2}>
                  {k + 1}
                </text>
              </g>
            );
          })}

          {rows.map((row, i) => (
            <g key={row.key}>
              <text x={XL - 10} y={yOf(i) + 15} textAnchor="end" fontSize={13 * fs} fontWeight="800" fill={row.key === 'ff2' ? ui.ok : ui.ink}>
                {row.label}
              </text>
              <WaveTrace wave={row.wave} t0={0} t1={SYNC.end} x={x} y={yOf(i)} h={TH} hatch={`url(#${hatch})`} width={2.6} />
            </g>
          ))}

          <DragHandle
            svgRef={svgRef}
            x={x(inEdge)}
            y={yOf(1) + TH / 2}
            axis="x"
            label="Moment the button changes"
            valueText={`time ${inEdge}${meta ? ', inside a window' : ', outside the windows'}`}
            onDrag={(p) => setT(tOf(p.x))}
            onStep={(dir, big) => setT(inEdge + dir * (big ? 5 : 1))}
          />
          <text x={XL} y={H - 6} fontSize={10.5 * fs} fill={ui.ink2}>
            {narrow ? 'shaded: window around each clock edge' : 'shaded = the window around each rising edge where the input must not change'}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
