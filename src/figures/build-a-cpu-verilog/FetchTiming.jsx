import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { PROGRAM, run, hex, explain, firstDifference } from './cpuModel.js';
import { MONO, useWidth, pressable } from './cpuStyle.js';

// The first 12 cycles of the sum program with the chapter's instruction ROM (read at once) and with a
// ROM that registers its address at the clock edge, as FPGA block RAM does. Both runs come from
// cpuModel.run; the clocked one was checked against Icarus with the ROM changed the same way.

const CYCLES = 12;
const addrOf = new Map(PROGRAM.map((p) => [p.word, p.addr]));

export default function FetchTiming() {
  const [wrapRef, width] = useWidth(760);
  const narrow = width < 600;
  const [mode, setMode] = useState('clocked');
  const [curRaw, setCur] = useState(7);
  const good = useMemo(() => run({ cycles: CYCLES }), []);
  const late = useMemo(() => run({ cycles: CYCLES, fetch: 'clocked' }), []);
  const N = narrow ? 9 : CYCLES; // cycles drawn: fewer on a phone
  const t = (mode === 'clocked' ? late : good).slice(0, N);
  const first = firstDifference(good, late).cycle;
  const cur = Math.min(curRaw, N);
  const r = t[cur - 1];
  const fromAddr = addrOf.get(r.inst);
  const wrongWord = fromAddr !== r.pc;
  const toggle = () => setMode((m) => (m === 'comb' ? 'clocked' : 'comb'));

  const W = narrow ? 360 : 760;
  const labelW = narrow ? 64 : 120;
  const padR = 8;
  const top = narrow ? 92 : 78;
  const cw = (W - labelW - padR) / N;
  const x = (k) => labelW + (k - 1) * cw; // left edge of cycle k
  const fs = narrow ? 11.5 : 12;
  const rows = [
    { key: 'clk', label: 'clk' },
    { key: 'pc', label: 'pc' },
    { key: 'inst', label: narrow ? 'ROM out' : 'ROM output' },
    { key: 'x1', label: 'x1' },
    { key: 'x2', label: 'x2' },
    { key: 'ram0', label: narrow ? 'RAM[0]' : 'RAM word 0' },
  ];
  const rowH = narrow ? 26 : 30;
  const H = top + rows.length * rowH + 12;

  const cellText = (rec, key) => {
    if (key === 'pc') return hex(rec.pc);
    if (key === 'inst') return rec.asm.split(' ')[0];
    return String(rec.during[key]);
  };
  const bad = (k, key) => {
    const a = t[k - 1];
    const g = good[k - 1];
    if (key === 'inst') return addrOf.get(a.inst) !== a.pc;
    return cellText(a, key) !== cellText(g, key);
  };

  const romX = narrow ? 6 : 10;
  const romY = 8;
  const romW = narrow ? 156 : 200;
  const romH = narrow ? 52 : 52;

  return (
    <FigureFrame
      title="A memory that answers one clock late"
      kind="interactive"
      hint="Click the ROM to switch between a ROM read at once and one read on the clock edge, then click a cycle to read it."
      caption="With a clocked-read ROM, the word for the PC arrives after the next edge, so every instruction runs one cycle late with the wrong PC beside it. The bne then jumps to 0x10, the add never runs again, and RAM word 0 gets 1. A single-cycle CPU needs memories that answer at once, or a redesign."
      description={`Cycles 1 to ${N} of the sum program. ROM ${mode === 'comb' ? 'read at once (the chapter design)' : 'read on the clock edge, like FPGA block RAM'}. pc: ${t.map((q) => hex(q.pc)).join(', ')}. Instruction executed: ${t.map((q) => q.asm.split(' ')[0]).join(', ')}. With the clocked ROM the run first differs in cycle ${first}. Cycle ${cur}: pc 0x${hex(r.pc)}, the ROM shows ${r.asm}, the word at 0x${hex(fromAddr)}. ${explain(r)}`}
      controls={
        <>
          <Segmented
            label="Instruction ROM"
            value={mode}
            options={[
              { value: 'comb', label: 'Read at once (chapter)' },
              { value: 'clocked', label: 'Read on the clock (block RAM)' },
            ]}
            onChange={setMode}
          />
          <Readout label="Cycle" value={String(cur)} />
          <Readout label="pc" value={`0x${hex(r.pc)}`} />
          <Readout label="ROM shows the word at" value={`0x${hex(fromAddr)}`} tone={wrongWord ? 'bad' : undefined} />
          <p className="fk-steps__caption" aria-live="polite" style={{ flexBasis: '100%' }}>
            Cycle {cur}: pc = 0x{hex(r.pc)}, the ROM shows <strong>{r.asm}</strong>
            {wrongWord ? `, which is the word at 0x${hex(fromAddr)}, not at the PC. ` : ', the word at the PC. '}
            {explain(r)}
          </p>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg
          className="fk-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="slider"
          tabIndex={0}
          aria-label="Selected cycle"
          aria-valuemin={1}
          aria-valuemax={N}
          aria-valuenow={cur}
          aria-valuetext={`cycle ${cur}, pc 0x${hex(r.pc)}, ${r.asm}`}
          onKeyDown={(e) => {
            const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (d) {
              e.preventDefault();
              setCur((c) => Math.max(1, Math.min(N, Math.min(c, N) + d)));
            }
          }}
        >
          {/* the ROM symbol: click it to change how it reads */}
          <g {...pressable(toggle)} aria-label={`Instruction ROM, ${mode === 'comb' ? 'read at once' : 'read on the clock edge'}. Press to switch.`}>
            <rect x={romX} y={romY} width={romW} height={romH} rx="8" fill={mode === 'clocked' ? '#fbe7e2' : '#fffaf0'} stroke={mode === 'clocked' ? ui.bad : ui.accent} strokeWidth="2" />
            <text x={romX + 10} y={romY + 19} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
              Instruction ROM ↻
            </text>
            <text x={romX + 10} y={romY + 38} fontSize={fs - 0.5} fill={mode === 'clocked' ? ui.bad : ui.ink2}>
              {mode === 'clocked' ? 'read on the clock edge' : 'read at once'}
            </text>
            {mode === 'clocked' && <path d={`M${romX + romW - 2},${romY + romH - 22} l-12,8 l12,8`} fill="none" stroke={ui.bad} strokeWidth="1.8" />}
          </g>
          <text x={romX + romW + 12} y={romY + 20} fontSize={fs - 0.5} fill={ui.ink2}>
            <tspan fontFamily={MONO}>pc</tspan> → address
          </text>
          <text x={romX + romW + 12} y={romY + 38} fontSize={fs - 0.5} fill={ui.ink2}>
            {narrow ? 'word → CPU, ' : 'word → the CPU, '}{mode === 'clocked' ? (narrow ? 'a cycle late' : 'one cycle later') : 'same cycle'}
          </text>

          {/* cycle numbers, click to select */}
          {Array.from({ length: N }, (_, i) => i + 1).map((k) => (
            <g key={k} onClick={() => setCur(k)} style={{ cursor: 'pointer' }}>
              <rect x={x(k)} y={top - 18} width={cw} height={H - top + 12} fill={k === cur ? ui.accent : 'transparent'} opacity={k === cur ? 0.12 : 1} />
              {mode === 'clocked' && k === first && <rect x={x(k) + 1} y={top - 16} width={cw - 2} height={H - top + 8} fill="none" stroke={ui.bad} strokeDasharray="4 3" strokeWidth="1.5" />}
              <line x1={x(k)} x2={x(k)} y1={top - 6} y2={H - 6} stroke={ui.grid} />
              <text x={x(k) + cw / 2} y={top - 6} textAnchor="middle" fontSize={fs - 1.5} fill={k === cur ? ui.accent : ui.ink2} fontWeight={k === cur ? 800 : 400} fontFamily={MONO}>
                {k}
              </text>
            </g>
          ))}

          {rows.map((row, ri) => {
            const y = top + ri * rowH;
            const hi = y + 4;
            const lo = y + rowH - 6;
            return (
              <g key={row.key} pointerEvents="none">
                <text x={labelW - 6} y={(hi + lo) / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fontFamily={MONO} fill={ui.ink}>
                  {row.label}
                </text>
                {row.key === 'clk' ? (
                  <path
                    d={Array.from({ length: N }, (_, i) => `${i ? 'L' : 'M'}${x(i + 1)},${lo} L${x(i + 1)},${hi} L${x(i + 1) + cw / 2},${hi} L${x(i + 1) + cw / 2},${lo} L${x(i + 2)},${lo}`).join(' ')}
                    fill="none"
                    stroke={ui.ink}
                    strokeWidth="1.3"
                  />
                ) : (
                  t.map((rec, i) => {
                    const k = i + 1;
                    const wrong = bad(k, row.key);
                    const x0 = x(k) + 1;
                    const x1 = x(k + 1) - 1;
                    const e = 3;
                    return (
                      <g key={k}>
                        <path d={`M${x0},${(hi + lo) / 2} L${x0 + e},${hi} L${x1 - e},${hi} L${x1},${(hi + lo) / 2} L${x1 - e},${lo} L${x0 + e},${lo} Z`} fill={wrong ? '#f6d2d2' : '#fffaf0'} stroke={wrong ? ui.bad : ui.ink2} strokeWidth={wrong ? 1.5 : 1} />
                        <text x={(x0 + x1) / 2} y={(hi + lo) / 2 + 4} textAnchor="middle" fontSize={row.key === 'inst' ? fs - 1.5 : fs - 0.5} fontFamily={MONO} fill={wrong ? signal.unknown : ui.ink}>
                          {cellText(rec, row.key)}
                        </text>
                      </g>
                    );
                  })
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
