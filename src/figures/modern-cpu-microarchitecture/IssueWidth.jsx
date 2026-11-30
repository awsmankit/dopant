import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { issueInOrder, LETTERS, DEFAULT_LINKS } from './microModel.js';

// Eight instructions in program order above an issue grid (rows = clock cycles, columns = issue slots).
// The learner drags the right edge of the grid to change the issue width (1 to 4) and clicks the links
// between instructions to say "this one needs the previous one's result". The grid shows which
// instructions start in each cycle and how many slots go unused.

const MAXW = 4;
const N = LETTERS.length;

export default function IssueWidth() {
  const svgRef = useRef(null);
  const [wrapRef, px] = useWidth();
  const narrow = px < 560;
  const W = narrow ? 360 : 640;
  const fs = narrow ? 12 : 13;
  const [width, setWidth] = useState(2);
  const [links, setLinks] = useState(DEFAULT_LINKS);
  const r = issueInOrder(links, width);

  // program strip
  const tile = narrow ? 30 : 50;
  const gap = narrow ? 14 : 24;
  const x0 = (W - (N * tile + (N - 1) * gap)) / 2;
  const tx = (i) => x0 + i * (tile + gap);
  const stripY = 34;

  // issue grid
  const gy0 = stripY + tile + 90;
  const labW = narrow ? 64 : 92;
  const slotW = narrow ? 62 : 100;
  const gx0 = labW + (narrow ? 4 : 30);
  const rowH = narrow ? 27 : 30;
  const H = gy0 + N * rowH + 14;
  const sx = (s) => gx0 + s * slotW;

  const toggle = (i) => setLinks((l) => l.map((v, j) => (j === i ? !v : v)));
  const setW = (w) => setWidth(Math.max(1, Math.min(MAXW, w)));
  const used = N;
  const slots = r.cycles * width;

  return (
    <FigureFrame
      title="A wider core only helps when there is independent work"
      kind="interactive"
      hint="Drag the orange handle to make the core wider, and click the links between instructions to make one need the result of the one before."
      caption="Each cycle the core starts, in program order, up to its width of instructions. An instruction that needs the previous result must wait a cycle, so with these pairs a 4-wide core is no faster than a 2-wide one."
      illustrative="every instruction takes one cycle, and the core starts instructions in program order, stopping at the first one whose input is not ready."
      description={`Eight instructions A to H. ${links.map((l, i) => (l && i > 0 ? `${LETTERS[i]} needs ${LETTERS[i - 1]}` : null)).filter(Boolean).join(', ') || 'None depends on another'}. On a ${width}-wide core they take ${r.cycles} cycles: ${r.rows.map((row, k) => `cycle ${k + 1}: ${row.map((i) => LETTERS[i]).join(' ')}`).join('; ')}. That is ${r.ipc.toFixed(2)} instructions per cycle.`}
      controls={
        <>
          <Readout label="Issue width" value={`${width} per cycle`} />
          <Readout label="Cycles for 8 instructions" value={r.cycles} />
          <Readout label="Instructions per cycle (IPC)" value={r.ipc.toFixed(2)} tone={r.ipc >= width - 0.01 ? 'good' : undefined} />
          <Readout label="Issue slots used" value={`${used} of ${slots}`} />
          <Button onClick={() => setLinks(Array(N).fill(false))}>No links</Button>
          <Button onClick={() => setLinks(DEFAULT_LINKS)}>Pairs</Button>
          <Button onClick={() => setLinks([false, ...Array(N - 1).fill(true)])}>One chain</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instructions and the cycles they start in" style={{ userSelect: 'none' }}>
          <defs>
            <marker id="iw-ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.accent} />
            </marker>
          </defs>
          <text x={x0} y={stripY - 12} fontSize={fs} fontWeight="700" fill={ui.ink2}>program order →</text>
          {LETTERS.map((L, i) => (
            <g key={L}>
              <rect x={tx(i)} y={stripY} width={tile} height={tile} rx="7" fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
              <text x={tx(i) + tile / 2} y={stripY + tile / 2 + 6} textAnchor="middle" fontSize={fs + 4} fontWeight="800" fill={ui.ink}>{L}</text>
            </g>
          ))}
          {LETTERS.map((L, i) => {
            if (i === 0) return null;
            const cx = tx(i) - gap / 2;
            const cy = stripY + tile + 20;
            const on = links[i];
            return (
              <g
                key={`l${L}`}
                role="switch"
                aria-checked={on}
                tabIndex={0}
                aria-label={`${L} needs the result of ${LETTERS[i - 1]}`}
                style={{ cursor: 'pointer' }}
                onClick={() => toggle(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle(i);
                  }
                }}
              >
                <rect x={cx - gap / 2 - 6} y={stripY} width={gap + 12} height={tile + 34} fill="transparent" />
                {on && <path d={`M${tx(i - 1) + tile - 4},${stripY + tile / 2} L${tx(i) + 2},${stripY + tile / 2}`} stroke={ui.accent} strokeWidth="3" markerEnd="url(#iw-ar)" />}
                <circle cx={cx} cy={cy} r={narrow ? 8 : 10} fill={on ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="1.5" strokeDasharray={on ? undefined : '3 2'} />
                <text x={cx} y={cy + 4} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={on ? '#fff' : ui.accent}>{on ? '✓' : '+'}</text>
              </g>
            );
          })}
          <text x={W / 2} y={stripY + tile + 50} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
            {narrow ? 'click a circle: needs the one before' : 'orange arrow = needs the result of the instruction before (click a circle to toggle)'}
          </text>

          {/* grid */}
          {Array.from({ length: MAXW }, (_, s) => (
            <text key={`h${s}`} x={sx(s) + slotW / 2} y={gy0 - 8} textAnchor="middle" fontSize={fs - 1} fill={s < width ? ui.ink2 : ui.grid}>
              {narrow ? `slot ${s + 1}` : `issue slot ${s + 1}`}
            </text>
          ))}
          {Array.from({ length: N }, (_, k) => {
            const y = gy0 + k * rowH;
            const row = r.rows[k];
            return (
              <g key={`r${k}`}>
                <text x={labW} y={y + rowH / 2 + 4} textAnchor="end" fontSize={fs - 1} fill={row ? ui.ink : ui.grid}>cycle {k + 1}</text>
                {Array.from({ length: MAXW }, (_, s) => {
                  const inCore = s < width;
                  const i = row?.[s];
                  const wasted = row && inCore && i === undefined;
                  return (
                    <rect
                      key={s}
                      x={sx(s) + 3}
                      y={y + 2}
                      width={slotW - 6}
                      height={rowH - 4}
                      rx="5"
                      fill={i !== undefined ? '#fde3cc' : wasted ? '#f5e1df' : inCore && row ? '#fffaf0' : 'transparent'}
                      stroke={i !== undefined ? ui.accent : wasted ? ui.bad : ui.grid}
                      strokeDasharray={inCore && row ? undefined : '2 4'}
                      opacity={inCore ? 1 : 0.6}
                    />
                  );
                })}
                {row?.map((i, s) => (
                  <text key={i} x={sx(s) + slotW / 2} y={y + rowH / 2 + 5} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{LETTERS[i]}</text>
                ))}
                {row && row.length < width && !narrow && (
                  <text x={sx(row.length) + slotW / 2} y={y + rowH / 2 + 4} textAnchor="middle" fontSize={fs - 2} fill={ui.bad}>unused</text>
                )}
              </g>
            );
          })}
          <line x1={sx(width)} x2={sx(width)} y1={gy0 - 4} y2={gy0 + Math.max(r.cycles, 1) * rowH} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          <DragHandle
            svgRef={svgRef}
            x={sx(width)}
            y={gy0 + (r.cycles * rowH) / 2}
            axis="x"
            label="Issue width"
            valueText={`${width} instructions per cycle`}
            onDrag={({ x }) => setW(Math.round((x - gx0) / slotW))}
            onStep={(dir) => setW(width + dir)}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
