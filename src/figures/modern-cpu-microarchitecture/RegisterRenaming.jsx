import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui, series } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { REUSE_PROGRAM, dependences, renameNames, scheduleEdges } from './oooModel.js';

// Four instructions that reuse x1. Arcs on the left show what each instruction must wait for: solid
// green arcs carry a value (true dependences), dashed red arcs only share a register name (false
// dependences). Clicking the rename table gives every result its own physical register: the red arcs
// vanish and the timeline below shrinks from 10 cycles to 5.

const P = REUSE_PROGRAM;
const RN = renameNames(P);
const COLOR = { load: series[2], add: series[3] };
const KIND = {
  RAW: { color: ui.ok, dash: undefined, label: 'needs the value' },
  WAR: { color: ui.bad, dash: '5 4', label: 'must not overwrite x1 before it is read' },
  WAW: { color: ui.bad, dash: '5 4', label: 'must write x1 after it' },
};

function Code({ i, renamed, x, y, fs }) {
  const ins = P[i];
  const op = ins.op === 'load' ? 'lw' : 'add';
  const dest = renamed ? RN[i].dest : ins.dest;
  const srcs = renamed ? RN[i].srcs : ins.srcs;
  const reg = (r, key) => (
    <tspan key={key} fill={r === 'x1' ? ui.bad : /^p/.test(r) ? ui.blue : ui.ink} fontWeight={r === 'x1' || /^p/.test(r) ? 800 : 400}>
      {r}
    </tspan>
  );
  return (
    <text x={x} y={y} fontSize={fs} className="fk-num" fill={ui.ink}>
      {op} {reg(dest, 'd')}
      {ins.op === 'load' ? (
        <>
          {', 0('}
          {reg(srcs[0], 's0')}
          {')'}
        </>
      ) : (
        <>
          {', '}
          {reg(srcs[0], 's0')}
          {', '}
          {reg(srcs[1], 's1')}
        </>
      )}
    </text>
  );
}

export default function RegisterRenaming() {
  const [wrapRef, px] = useWidth();
  const narrow = px < 560;
  const W = narrow ? 360 : 640;
  const fs = narrow ? 12.5 : 14;
  const [renamed, setRenamed] = useState(false);
  const edges = dependences(P, renamed);
  const s = scheduleEdges(P, edges);
  const falseCount = edges.filter((e) => e.kind !== 'RAW').length;

  const top = 30;
  const rowH = narrow ? 36 : 40;
  const gut = narrow ? 82 : 150;
  const codeX = gut + 8;
  const rowY = (i) => top + i * rowH + rowH / 2;
  const codeBottom = top + P.length * rowH;

  // the rename table: right on desktop, below the code on phones
  const tb = narrow ? { x: 8, y: codeBottom + 10, w: W - 16, h: 70 } : { x: 420, y: top - 4, w: W - 428, h: P.length * rowH + 8 };
  const toggle = () => setRenamed((v) => !v);

  // mini timeline
  const tlTop = (narrow ? tb.y + tb.h : codeBottom) + 54;
  const ncol = 10;
  const lab = narrow ? 70 : 150;
  const cw = (W - 8 - lab) / ncol;
  const tRow = 22;
  const H = tlTop + P.length * tRow + 12;

  const order = { RAW: 0, WAW: 1, WAR: 2 };
  const arc = (e, k) => {
    const y1 = rowY(e.from);
    const y2 = rowY(e.to);
    const reach = (narrow ? 18 : 28) + (e.to - e.from) * (narrow ? 14 : 24) + k * 6;
    const x = gut - 4;
    return `M${x},${y1} C${x - reach},${y1} ${x - reach},${y2} ${x},${y2}`;
  };

  return (
    <FigureFrame
      title="Renaming removes waits that only share a name"
      kind="interactive"
      hint="Click the rename table to switch renaming on and off, and watch the red arcs and the timeline."
      caption="The second load reuses the name x1, so without renaming it must wait until the first add has read the old x1. Renaming gives each result its own physical register (p32 to p35): only the green arcs, which carry real values, remain, and both loads start in cycle 1."
      illustrative="a 2-wide out-of-order core, load 4 cycles, add 1. Here an instruction held back by a shared name waits until the earlier instruction finishes; the physical register numbers are made up."
      description={`Program: ${P.map((p) => p.text).join('; ')}. Renaming is ${renamed ? 'on' : 'off'}. Dependences: ${edges.map((e) => `${e.from + 1} to ${e.to + 1} (${e.kind === 'RAW' ? 'true' : 'false, shared name'})`).join(', ')}. Start cycles ${s.issue.join(', ')}; the last result is ready in cycle ${s.lastResult}.`}
      controls={
        <>
          <Readout label="Renaming" value={renamed ? 'on' : 'off'} tone={renamed ? 'good' : undefined} />
          <Readout label="Waits that only share a name" value={falseCount} tone={falseCount ? 'bad' : 'good'} />
          <Readout label="Last result ready" value={`cycle ${s.lastResult}`} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Dependences with and without register renaming" style={{ userSelect: 'none' }}>
          <defs>
            {[
              ['rr-g', ui.ok],
              ['rr-r', ui.bad],
            ].map(([id, col]) => (
              <marker key={id} id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={col} />
              </marker>
            ))}
          </defs>
          <text x={4} y={14} fontSize={fs - 2} fill={ui.ink2}>waits for</text>
          {edges.map((e) => (
            <path key={`${e.from}${e.to}${e.kind}`} d={arc(e, order[e.kind])} fill="none" stroke={KIND[e.kind].color} strokeWidth="2.2" strokeDasharray={KIND[e.kind].dash} markerEnd={`url(#${e.kind === 'RAW' ? 'rr-g' : 'rr-r'})`} />
          ))}
          {P.map((_, i) => (
            <g key={i}>
              <rect x={gut} y={top + i * rowH + 3} width={(narrow ? W - 8 : 400) - gut} height={rowH - 6} rx="6" fill="#fffaf0" stroke={ui.grid} />
              <text x={gut + 8} y={rowY(i) + 5} fontSize={fs - 2} fill={ui.ink2}>{i + 1}</text>
              <Code i={i} renamed={renamed} x={codeX + (narrow ? 16 : 22)} y={rowY(i) + 5} fs={fs} />
            </g>
          ))}

          {/* rename table: the thing to click */}
          <g
            role="switch"
            aria-checked={renamed}
            tabIndex={0}
            aria-label="Register renaming"
            style={{ cursor: 'pointer' }}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
              }
            }}
          >
            <rect x={tb.x} y={tb.y} width={tb.w} height={tb.h} rx="8" fill={renamed ? '#e6eefb' : '#fffaf0'} stroke={ui.accent} strokeWidth="2" strokeDasharray={renamed ? undefined : '6 4'} />
            <text x={tb.x + 10} y={tb.y + 20} fontSize={fs - 0.5} fontWeight="800" fill={ui.ink}>Rename table</text>
            <text x={tb.x + tb.w - 10} y={tb.y + 20} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={renamed ? ui.blue : ui.accent}>{renamed ? 'ON' : 'OFF: click'}</text>
            {(renamed ? RN : P.map((p) => ({ dest: p.dest }))).map((r, i) => {
              const col = narrow ? i : 0;
              const row = narrow ? 0 : i;
              const x = tb.x + 10 + col * ((tb.w - 20) / 4);
              const y = tb.y + (narrow ? 46 : 50) + row * 27;
              return (
                <text key={i} x={x} y={y} fontSize={fs - 1.5} className="fk-num" fill={renamed ? ui.blue : ui.ink2}>
                  {narrow ? `${i + 1}: ` : `write ${i + 1}: `}
                  {P[i].dest} → {renamed ? r.dest : P[i].dest}
                </text>
              );
            })}
            {!narrow && (
              <text x={tb.x + 10} y={tb.y + tb.h - 10} fontSize={fs - 3} fill={ui.ink2}>{renamed ? 'each write gets a fresh register' : 'names used as written'}</text>
            )}
          </g>

          {/* legend */}
          <g transform={`translate(${narrow ? 8 : gut} ${tlTop - 32})`}>
            <line x1={0} x2={22} y1={-4} y2={-4} stroke={ui.ok} strokeWidth="2.2" />
            <text x={28} y={0} fontSize={fs - 2.5} fill={ui.ok} fontWeight="700">needs the value</text>
            <line x1={narrow ? 140 : 160} x2={(narrow ? 140 : 160) + 22} y1={-4} y2={-4} stroke={ui.bad} strokeWidth="2.2" strokeDasharray="5 4" />
            <text x={(narrow ? 140 : 160) + 28} y={0} fontSize={fs - 2.5} fill={ui.bad} fontWeight="700">only shares a name</text>
          </g>

          {/* timeline */}
          {Array.from({ length: ncol }, (_, k) => (
            <text key={k} x={lab + k * cw + cw / 2} y={tlTop - 6} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2} className="fk-num">{k + 1}</text>
          ))}
          <text x={4} y={tlTop - 6} fontSize={fs - 2.5} fill={ui.ink2}>cycle</text>
          {P.map((ins, i) => {
            const y = tlTop + i * tRow;
            return (
              <g key={i}>
                <text x={4} y={y + tRow / 2 + 4} fontSize={fs - 2.5} className="fk-num" fill={ui.ink}>{narrow ? `${i + 1} ${ins.op === 'load' ? 'lw' : 'add'}` : ins.text}</text>
                <line x1={lab} x2={W - 8} y1={y + tRow} y2={y + tRow} stroke={ui.grid} />
                <rect x={lab + (s.issue[i] - 1) * cw + 1} y={y + 4} width={s.lat[i] * cw - 2} height={tRow - 8} rx="3" fill={COLOR[ins.op]} opacity="0.9" style={{ transition: 'x 300ms' }} />
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
