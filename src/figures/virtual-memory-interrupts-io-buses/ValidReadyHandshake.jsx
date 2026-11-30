import { useRef, useState } from 'react';
import { svgPoint } from '../kit/drag.jsx';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { simulate, summary, THREE_CASES } from './validReadyModel.js';

// VALID/READY waveform. The learner clicks any cycle of the VALID or READY trace to toggle it; the model
// marks each transfer (an edge where both are high), the wait cycles, and any rule violation. A small
// source/destination drawing above shows the cycle under the cursor.

const NC = THREE_CASES.valid.length;
const PRESETS = {
  cases: THREE_CASES,
  stream: { valid: [0, 1, 1, 1, 1, 1, 0, 0, 0, 0], ready: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  stall: { valid: [0, 1, 1, 1, 1, 1, 0, 0, 0, 0], ready: [0, 0, 0, 0, 1, 1, 0, 0, 0, 0] },
};
const ORDER_TEXT = {
  'valid-first': 'VALID first',
  'ready-first': 'READY first',
  together: 'together',
  'back-to-back': 'back-to-back',
};

export default function ValidReadyHandshake() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const W = narrow ? 360 : 720;
  const fs = narrow ? 12 : 13;
  const [sig, setSig] = useState(THREE_CASES);
  const [preset, setPreset] = useState('cases');
  const stepper = useStepper(NC, { intervalMs: 900 });
  const k = stepper.step;

  const cycles = simulate(sig.valid, sig.ready);
  const sum = summary(cycles);
  const cur = cycles[k];
  const sentBefore = cycles.slice(0, k).filter((c) => c.transfer).length;

  // geometry
  const labelW = narrow ? 58 : 84;
  const x0 = labelW;
  const colW = (W - x0 - (narrow ? 10 : 18)) / NC;
  const cx = (i) => x0 + i * colW;
  const blockH = narrow ? 92 : 96;
  const waveTop = blockH + 26;
  const sigH = narrow ? 34 : 36;
  const rowsY = { clk: waveTop, valid: waveTop + sigH + 10, ready: waveTop + 2 * (sigH + 10), data: waveTop + 3 * (sigH + 10) };
  const notesY = rowsY.data + sigH + 18;
  const H = notesY + (narrow ? 44 : 30);
  const d = 4; // signals change just after the edge

  const toggle = (name, i) => {
    setPreset(null);
    setSig((s) => ({ ...s, [name]: s[name].map((v, j) => (j === i ? 1 - v : v)) }));
    stepper.setStep(i);
  };
  // Press on a cycle to flip it, then keep dragging sideways to paint the same level across cycles.
  const svgRef = useRef(null);
  const paint = useRef(null);
  const setLevel = (name, i, level) => {
    setPreset(null);
    setSig((s) => (s[name][i] === level ? s : { ...s, [name]: s[name].map((v, j) => (j === i ? level : v)) }));
    stepper.setStep(i);
  };
  const cycleAt = (clientX) => {
    const p = svgPoint(svgRef.current, clientX, 0);
    return Math.max(0, Math.min(NC - 1, Math.floor((p.x - x0) / colW)));
  };

  const wave = (vals, y) => {
    let p = '';
    vals.forEach((v, i) => {
      const yy = v ? y + 4 : y + sigH - 4;
      const xs = i === 0 ? cx(0) : cx(i) + d;
      p += i === 0 ? `M${xs},${yy}` : `L${xs},${yy}`;
      p += ` L${cx(i + 1) + (i === NC - 1 ? 0 : d)},${yy}`;
    });
    return p;
  };
  const clk = () => {
    let p = `M${cx(0)},${rowsY.clk + sigH - 4}`;
    for (let i = 0; i < NC; i++) {
      const a = cx(i);
      p += ` L${a},${rowsY.clk + 4} L${a + colW / 2},${rowsY.clk + 4} L${a + colW / 2},${rowsY.clk + sigH - 4} L${a + colW},${rowsY.clk + sigH - 4}`;
    }
    return p;
  };

  const clickRow = (name, label) =>
    cycles.map((c, i) => (
      <rect
        key={`${name}${i}`}
        x={cx(i) + 1}
        y={rowsY[name]}
        width={colW - 2}
        height={sigH}
        rx="4"
        fill={ui.accent}
        opacity="0"
        className="vr-hit"
        role="button"
        tabIndex={0}
        aria-label={`${label} in cycle ${i + 1}: ${sig[name][i] ? 'high' : 'low'}. Press to toggle.`}
        style={{ cursor: 'pointer', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const level = 1 - sig[name][i];
          paint.current = { name, level };
          setLevel(name, i, level);
        }}
        onPointerMove={(e) => {
          if (paint.current?.name === name && svgRef.current) setLevel(name, cycleAt(e.clientX), paint.current.level);
        }}
        onPointerUp={() => {
          paint.current = null;
        }}
        onPointerCancel={() => {
          paint.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle(name, i);
          }
        }}
      />
    ));

  const caption = (() => {
    const c = cur;
    const head = `Cycle ${k + 1}, sampled at edge T${c.edge}: `;
    if (c.violation) return `${head}VALID went low although its data was never taken. The rules forbid this: once VALID is high it must stay high, with the data stable, until a transfer happens.`;
    if (c.transfer) return `${head}VALID and READY are both high, so D${c.item} is transferred at this edge (${ORDER_TEXT[c.order]}).`;
    if (c.wait) return `${head}the source offers D${c.item} but the destination is not ready. The source must keep VALID high and the data unchanged.`;
    if (c.ready) return `${head}the destination is ready but nothing is offered. No transfer: READY alone does nothing.`;
    return `${head}both low, the channel is idle.`;
  })();

  const arrow = (x1, x2, y, on, color, label, dir = 1) => (
    <g>
      <line x1={x1} x2={x2} y1={y} y2={y} stroke={on ? color : ui.ink2} strokeWidth={on ? 3 : 1.4} opacity={on ? 1 : 0.5} markerEnd={`url(#vr-ar-${on ? 'on' : 'off'})`} />
      <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={on ? color : ui.ink2}>
        {label}
        {dir === 1 ? '' : ''}
      </text>
    </g>
  );

  const srcX = 8;
  const boxW = narrow ? 96 : 170;
  const dstX = W - boxW - 8;
  const queue = Array.from({ length: 4 }, (_, j) => sentBefore + j);

  return (
    <FigureFrame
      title="A transfer is the edge where VALID and READY are both high"
      kind="interactive"
      hint="Click a cycle of VALID or READY to flip it, or drag along a row to paint it high or low, and watch where the transfers (green dots) land."
      caption="The source raises VALID when it has data; the destination raises READY when it can take it. Data moves only at a clock edge where both are high, whichever came first. VALID may not be withdrawn while it waits."
      description={`Waveform over ${NC} cycles with clock, VALID (${sig.valid.join('')}), READY (${sig.ready.join('')}) and the data bus. Transfers happen at edges ${cycles.filter((c) => c.transfer).map((c) => `T${c.edge} (D${c.item}, ${ORDER_TEXT[c.order]})`).join(', ') || 'none'}. ${sum.waits} cycles with VALID high and READY low; ${sum.violations} rule violations.`}
      controls={
        <>
          <Readout label="Transfers" value={`${sum.transfers}`} />
          <Readout label="Source waiting" value={`${sum.waits} cycle${sum.waits === 1 ? '' : 's'}`} />
          <Readout label="Rule violations" value={`${sum.violations}`} tone={sum.violations ? 'bad' : 'good'} />
          <Segmented
            label="Start from"
            value={preset}
            onChange={(p) => {
              setPreset(p);
              setSig(PRESETS[p]);
              stepper.reset();
            }}
            options={[
              { value: 'cases', label: 'Three cases' },
              { value: 'stream', label: 'Always ready' },
              { value: 'stall', label: 'Busy destination' },
            ]}
          />
          <StepControls stepper={stepper} count={NC} caption={caption} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="VALID and READY handshake waveform" style={{ userSelect: 'none' }}>
          <style>{`.vr-hit:hover{opacity:.12}.vr-hit:focus-visible{opacity:.25;outline:none}`}</style>
          <defs>
            {[
              ['on', ui.ink],
              ['off', ui.ink2],
            ].map(([id, c]) => (
              <marker key={id} id={`vr-ar-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={c} />
              </marker>
            ))}
          </defs>

          {/* source and destination at the cursor cycle */}
          <rect x={srcX} y={8} width={boxW} height={blockH - 12} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={srcX + 10} y={26} fontSize={fs} fontWeight="800" fill={ui.ink}>Source</text>
          {queue.map((q, j) => (
            <g key={q}>
              <rect x={srcX + 10 + j * (narrow ? 20 : 36)} y={36} width={narrow ? 18 : 32} height={22} rx="4" fill={j === 0 && cur.valid ? signal.high : ui.paper} stroke={ui.ink2} />
              <text x={srcX + 10 + j * (narrow ? 20 : 36) + (narrow ? 9 : 16)} y={51} textAnchor="middle" fontSize={narrow ? 9 : 11.5} fontWeight="700" fill={j === 0 && cur.valid ? '#fff' : ui.ink2}>D{q}</text>
            </g>
          ))}
          <text x={srcX + 10} y={76} fontSize={fs - 2} fill={ui.ink2}>{narrow ? 'to send' : 'items waiting to send'}</text>

          <rect x={dstX} y={8} width={boxW} height={blockH - 12} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={dstX + 10} y={26} fontSize={fs} fontWeight="800" fill={ui.ink}>Destination</text>
          <text x={dstX + 10} y={50} fontSize={fs - 1} fill={ui.ink} className="fk-num">
            {sentBefore + (cur.transfer ? 1 : 0) ? `got ${Array.from({ length: sentBefore + (cur.transfer ? 1 : 0) }, (_, j) => `D${j}`).join(' ')}` : 'got nothing yet'}
          </text>
          <text x={dstX + 10} y={76} fontSize={fs - 2} fill={ui.ink2}>{cur.ready ? 'READY: can accept' : 'busy'}</text>

          {arrow(srcX + boxW + 6, dstX - 6, 30, cur.valid, signal.high, 'VALID')}
          {arrow(dstX - 6, srcX + boxW + 6, 54, cur.ready, signal.low, 'READY')}
          {arrow(srcX + boxW + 6, dstX - 6, 78, cur.transfer, ui.ok, cur.transfer ? `D${cur.item} moves` : 'data')}

          {/* edges */}
          {Array.from({ length: NC + 1 }, (_, i) => (
            <g key={`e${i}`}>
              <line x1={cx(i)} x2={cx(i)} y1={rowsY.clk - 4} y2={rowsY.data + sigH + 4} stroke={ui.grid} strokeWidth="1.2" />
              {(!narrow || i % 1 === 0) && (
                <text x={cx(i)} y={rowsY.clk - 8} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2} className="fk-num">
                  {narrow ? i : `T${i}`}
                </text>
              )}
            </g>
          ))}
          {/* cursor */}
          <rect x={cx(k)} y={rowsY.clk - 2} width={colW} height={rowsY.data + sigH + 4 - rowsY.clk} fill={ui.accent} opacity="0.1" pointerEvents="none" />
          {/* wait and violation shading */}
          {cycles.map((c, i) =>
            c.violation ? (
              <rect key={`v${i}`} x={cx(i)} y={rowsY.valid} width={colW} height={sigH} fill={ui.bad} opacity="0.18" />
            ) : c.wait ? (
              <rect key={`w${i}`} x={cx(i)} y={rowsY.valid} width={colW} height={sigH * 2 + 10} fill={ui.accent} opacity="0.1" />
            ) : null,
          )}

          {/* labels */}
          {[
            ['clk', 'clock', ui.ink2],
            ['valid', narrow ? 'VALID' : 'VALID ▸', signal.high],
            ['ready', narrow ? 'READY' : 'READY ▸', signal.low],
            ['data', 'DATA', ui.ink],
          ].map(([r, t, c]) => (
            <text key={r} x={4} y={rowsY[r] + sigH / 2 + 4} fontSize={fs} fontWeight="800" fill={c}>{t}</text>
          ))}
          {!narrow && <text x={4} y={rowsY.ready + sigH + 2} fontSize={fs - 3} fill={ui.ink2}>click or drag</text>}

          <path d={clk()} fill="none" stroke={ui.ink2} strokeWidth="1.5" />
          <path d={wave(sig.valid, rowsY.valid)} fill="none" stroke={signal.high} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={wave(sig.ready, rowsY.ready)} fill="none" stroke={signal.low} strokeWidth="2.5" strokeLinejoin="round" />

          {/* data bus */}
          {cycles.map((c, i) => {
            const a = cx(i) + d;
            const b = cx(i + 1) + d - 1;
            const y = rowsY.data;
            if (c.item === null)
              return <line key={`d${i}`} x1={a} x2={b} y1={y + sigH / 2} y2={y + sigH / 2} stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="3 3" />;
            const sameAsPrev = i > 0 && cycles[i - 1].item === c.item;
            return (
              <g key={`d${i}`}>
                <path d={`M${a},${y + sigH / 2} L${a + 5},${y + 4} L${b - 5},${y + 4} L${b},${y + sigH / 2} L${b - 5},${y + sigH - 4} L${a + 5},${y + sigH - 4} Z`} fill={c.transfer ? '#e3f0e7' : '#fffaf0'} stroke={ui.ink} strokeWidth="1.4" />
                <text x={(a + b) / 2} y={y + sigH / 2 + 4.5} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>D{c.item}</text>
                {sameAsPrev && !narrow && <text x={a - 1} y={y - 2} textAnchor="start" fontSize={fs - 3.5} fill={ui.ink2}>held stable</text>}
              </g>
            );
          })}

          {/* transfers: dot on the edge where both are high */}
          {cycles.map((c, i) =>
            c.transfer ? (
              <g key={`t${i}`}>
                <line x1={cx(i + 1)} x2={cx(i + 1)} y1={rowsY.valid} y2={rowsY.data + sigH} stroke={ui.ok} strokeWidth="2" strokeDasharray="4 3" />
                <circle cx={cx(i + 1)} cy={rowsY.clk + 4} r={6} fill={ui.ok} stroke="#fff" strokeWidth="1.5" />
                <text x={cx(i + 1)} y={notesY - 2} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={ui.ok}>
                  {narrow ? `D${c.item}` : `D${c.item} at T${c.edge}`}
                </text>
                <text x={cx(i + 1)} y={notesY + fs} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2}>
                  {narrow ? ORDER_TEXT[c.order].replace('back-to-back', 'b2b').replace(' first', '') : ORDER_TEXT[c.order]}
                </text>
              </g>
            ) : null,
          )}
          {cycles.map((c, i) =>
            c.violation ? (
              <text key={`vt${i}`} x={cx(i) + colW / 2} y={notesY + (narrow ? 28 : 6)} textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill={ui.bad}>
                ✗ VALID dropped
              </text>
            ) : null,
          )}
          {clickRow('valid', 'VALID')}
          {clickRow('ready', 'READY')}
        </svg>
      </div>
    </FigureFrame>
  );
}
