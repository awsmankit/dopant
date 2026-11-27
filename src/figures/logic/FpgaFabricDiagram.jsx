import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle } from './circuitKit.jsx';
import { useWidth } from './circuitHooks.js';
import { COLUMNS, IO_BANK_PINS, ROUTING_SHARE, ROWS, XC7A100T, deviceCounts, floorplan } from './fabricModel.js';

// An illustrative FPGA floorplan: columns of logic (CLB), block RAM and DSP tiles in a mesh of routing
// channels and switch boxes, an I/O ring, and clock tiles feeding a clock tree. Clicking any part
// highlights every part of that kind and explains it with the chapter's XC7A100T numbers; the CLB view
// zooms into its two slices.

const P = 34; // pitch, x
const PH = 40; // pitch, y
const OX = 12;
const OY = 30;
const N = COLUMNS.length;
const gx = (col) => OX + (col + 1) * P;
const gy = (row) => OY + (row + 1) * PH;
const PLAN_W = (N + 2) * P + OX;
const PLAN_H = OY + (ROWS + 2) * PH;

const FILL = { CLB: '#efe2c8', BRAM: '#d9e4f5', DSP: '#dcefe0', IO: '#f6d9c8', CMT: '#f3df9a', SPINE: '#fbf3e4' };
const LABEL = { CLB: 'CLB', BRAM: 'BRAM', DSP: 'DSP', IO: 'IO', CMT: 'CMT', SPINE: '' };
const KIND_OF = { SPINE: 'CMT' };
const C = deviceCounts();
const fmt = (n) => n.toLocaleString('en-US');

const PARTS = {
  CLB: {
    title: 'Logic: the CLB (configurable logic block)',
    text: [
      'Two slices. Each slice has four 6-input LUTs, eight flip-flops and carry logic, so one CLB is 8 LUTs and 16 flip-flops.',
      `The XC7A100T has ${fmt(XC7A100T.slices)} slices: ${fmt(C.luts)} LUTs and ${fmt(C.ffs)} flip-flops.`,
      `Its "${fmt(XC7A100T.logicCells)} logic cells" is a vendor equivalence (${C.cellsPerLut} per LUT): compare devices by LUTs and flip-flops.`,
    ],
  },
  BRAM: {
    title: 'Block RAM',
    text: [
      'A 36 Kb dual-port memory that can be split into two 18 Kb blocks, with a clocked (registered) read.',
      `The XC7A100T has ${XC7A100T.bram36} of them: ${XC7A100T.bram36} × 36 = ${fmt(C.bramKb)} Kb.`,
      'Each block is as tall as several CLBs, so they sit in columns of their own.',
    ],
  },
  DSP: {
    title: 'DSP slice: a hard multiply-accumulate',
    text: [
      'A pre-adder, a 25 × 18 multiplier, an adder and a 48-bit accumulator, built as fixed silicon.',
      `The XC7A100T has ${XC7A100T.dsp}. These are the FPGA's tools for AI arithmetic, and their count is its limit.`,
    ],
  },
  IO: {
    title: 'I/O blocks around the edge',
    text: [
      'They connect the package pins to the fabric.',
      `Pins come in banks of ${IO_BANK_PINS}. Each bank has one supply voltage, which must suit the I/O standard of every pin in it (3.3 V LVCMOS, for instance).`,
      'Drawn here with a few tiles per bank.',
    ],
  },
  CMT: {
    title: 'Clock management and the clock tree',
    text: [
      'Each clock management tile has one MMCM and one PLL, which multiply, divide and phase-shift an input clock.',
      'They drive dedicated global clock lines (gold) that reach every column with low skew.',
      'Clock your design from these, never from a clock made in logic.',
    ],
  },
  ROUTING: {
    title: 'Programmable routing: most of the chip',
    text: [
      'Wires of several lengths run in channels between the blocks and meet at switch boxes, multiplexers set by configuration bits.',
      `In the chapter's real timing path ${ROUTING_SHARE.routing} % of the delay is routing and only ${ROUTING_SHARE.logic} % logic.`,
      'Every switch and LUT bit is SRAM (17 to 450 Mb in the 7 series), reloaded from the bitstream at each power-up.',
    ],
  },
};
const ORDER = ['CLB', 'BRAM', 'DSP', 'IO', 'CMT', 'ROUTING'];
const SHORT = { CLB: 'Logic (CLB)', BRAM: 'Block RAM', DSP: 'DSP', IO: 'I/O', CMT: 'Clocks', ROUTING: 'Routing' };

function wrap(text, max) {
  const out = [];
  let line = '';
  for (const w of text.split(' ')) {
    if ((line + ' ' + w).trim().length > max) {
      out.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}

function activate(e, fn) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
}

// Zoomed CLB: two slices, each 4 LUTs + 8 flip-flops, with the carry chain running up the column.
function ClbZoom({ x, y, fs }) {
  const sw = 118;
  return (
    <g>
      <rect x={x} y={y} width={2 * sw + 30} height={186} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
      <text x={x + 8} y={y + 14} fontSize={10 * fs} fontWeight="800" fill={ui.ink}>
        one CLB
      </text>
      {[0, 1].map((s) => {
        const sx = x + 10 + s * (sw + 10);
        return (
          <g key={s}>
            <rect x={sx} y={y + 22} width={sw} height={156} rx="6" fill={FILL.CLB} stroke={ui.ink2} />
            <text x={sx + 6} y={y + 34} fontSize={9 * fs} fontWeight="700" fill={ui.ink2}>
              slice {s}
            </text>
            {[0, 1, 2, 3].map((k) => {
              const ry = y + 42 + (3 - k) * 33;
              return (
                <g key={k}>
                  <rect x={sx + 6} y={ry} width={40} height={26} rx="3" fill="#fffaf0" stroke={ui.ink} />
                  <text x={sx + 26} y={ry + 17} textAnchor="middle" fontSize={9 * fs} fontWeight="700" fill={ui.ink}>
                    LUT6
                  </text>
                  <line x1={sx + 46} x2={sx + 58} y1={ry + 13} y2={ry + 13} stroke={ui.ink2} />
                  <line x1={sx + 52} x2={sx + 52} y1={ry + 6} y2={ry + 20} stroke={ui.ink2} />
                  <line x1={sx + 52} x2={sx + 58} y1={ry + 6} y2={ry + 6} stroke={ui.ink2} />
                  <line x1={sx + 52} x2={sx + 58} y1={ry + 20} y2={ry + 20} stroke={ui.ink2} />
                  {[0, 1].map((f) => (
                    <g key={f}>
                      <rect x={sx + 58} y={ry + f * 14} width={24} height={12} rx="2" fill="#fff" stroke={ui.ink} />
                      <text x={sx + 70} y={ry + f * 14 + 9} textAnchor="middle" fontSize={7 * fs} fill={ui.ink}>
                        FF
                      </text>
                    </g>
                  ))}
                  <rect x={sx + 90} y={ry + 7} width={14} height={12} rx="2" fill={signal.current} opacity="0.5" />
                </g>
              );
            })}
            {/* carry chain */}
            <line x1={sx + 97} x2={sx + 97} y1={y + 186 + 10} y2={y + 6} stroke={signal.high} strokeWidth="2" />
            <path d={`M${sx + 92},${y + 14} L${sx + 97},${y + 4} L${sx + 102},${y + 14}`} fill="none" stroke={signal.high} strokeWidth="2" />
          </g>
        );
      })}
      <text x={x + 2 * sw + 26} y={y + 200} textAnchor="end" fontSize={9 * fs} fontWeight="700" fill={signal.high}>
        carry chain runs up the column
      </text>
    </g>
  );
}

export default function FpgaFabricDiagram() {
  const [sel, setSel] = useState('CLB');
  const [hover, setHover] = useState(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const tiles = floorplan();
  const fs = narrow ? 1.3 : 1;

  // panel to the right on wide screens, below on phones
  const PX = narrow ? OX : PLAN_W + 18;
  const PY = narrow ? PLAN_H + 18 : 22;
  const PW = narrow ? PLAN_W - OX : 300;
  const W = narrow ? PLAN_W + 6 : PX + PW + 8;
  const maxChars = narrow ? 44 : 46;
  const part = PARTS[sel];
  // lay the paragraphs out line by line, with a small gap between paragraphs
  const lines = [];
  let ty = PY + 40 * fs;
  part.text.forEach((t, i) => {
    if (i) ty += 7 * fs;
    for (const l of wrap(t, maxChars)) {
      lines.push({ l, y: ty });
      ty += 15 * fs;
    }
  });
  const zoomY = ty + 6;
  const H = sel === 'CLB' ? Math.max(PLAN_H + 12, zoomY + 214 * fs) : Math.max(PLAN_H + 12, zoomY + 70 * fs);
  const lit = (k) => sel === k || hover === k;
  const routingOn = lit('ROUTING');
  const clockOn = lit('CMT');
  // a CLB singled out for the zoom
  const zc = { col: 3, row: 2 };

  const sb = [];
  for (let col = 0; col <= N; col++) for (let row = 0; row <= ROWS; row++) sb.push([gx(col), gy(row)]);
  const spineX = gx(5) + P / 2;

  return (
    <FigureFrame
      title="Inside an FPGA: columns of blocks in a sea of wiring"
      kind="diagram"
      hint="Click any block in the floorplan (logic, RAM, DSP, I/O, clock tile or a small switch box) to see what it is and how many a real chip has."
      caption="An FPGA is a grid of columns: mostly logic blocks (CLBs), with columns of block RAM and DSP multipliers mixed in, I/O blocks around the edge and clock tiles feeding a clock tree. Programmable routing runs between them all, and it dominates both the area and the delay."
      illustrative="a simplified column layout with far fewer tiles than any real device (an XC7A100T has 7,925 CLBs); proportions and positions are not those of a real floorplan."
      description={`Floorplan of a small FPGA: ${COLUMNS.length} columns (${COLUMNS.filter((c) => c === 'CLB').length} of CLBs, ${COLUMNS.filter((c) => c === 'BRAM').length} of block RAM, ${COLUMNS.filter((c) => c === 'DSP').length} of DSP slices and a central clock column), routing channels with switch boxes between all tiles, a ring of I/O tiles grouped into banks, and three clock management tiles (two top corners and the centre) feeding a clock tree. Selected: ${part.title}. ${part.text.join(' ')}`}
      controls={<Segmented label="Show" value={sel} onChange={setSel} options={ORDER.map((k) => ({ value: k, label: SHORT[k] }))} />}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Clickable FPGA floorplan">
          <KitStyle />
          <text x={OX} y={18} fontSize={11 * fs} fontWeight="800" fill={ui.ink}>
            floorplan (illustrative)
          </text>

          {/* routing channels */}
          <g
            className="lg-click"
            role="button"
            tabIndex={0}
            aria-label="Routing channels and switch boxes"
            onClick={() => setSel('ROUTING')}
            onKeyDown={(e) => activate(e, () => setSel('ROUTING'))}
            onPointerEnter={() => setHover('ROUTING')}
            onPointerLeave={() => setHover(null)}
          >
            {Array.from({ length: ROWS + 1 }, (_, r) => (
              <line key={`h${r}`} x1={gx(0) - 4} x2={gx(N) + 4} y1={gy(r)} y2={gy(r)} stroke={routingOn ? ui.accent : '#c9b48f'} strokeWidth={routingOn ? 3 : 2.2} />
            ))}
            {Array.from({ length: N + 1 }, (_, c) => (
              <line key={`v${c}`} x1={gx(c)} x2={gx(c)} y1={gy(0) - 4} y2={gy(ROWS) + 4} stroke={routingOn ? ui.accent : '#c9b48f'} strokeWidth={routingOn ? 3 : 2.2} />
            ))}
            {sb.map(([x, y]) => (
              <rect key={`${x},${y}`} x={x - 4} y={y - 4} width="8" height="8" fill={routingOn ? ui.accent : ui.ink2} />
            ))}
            <rect className="lg-click__focus" x={gx(0) - 8} y={gy(0) - 8} width={gx(N) - gx(0) + 16} height={gy(ROWS) - gy(0) + 16} fill="none" stroke={ui.accent} strokeWidth="2" rx="6" />
          </g>

          {/* tiles */}
          {tiles.map((t, i) => {
            const k = KIND_OF[t.kind] ?? t.kind;
            const on = lit(k);
            const x = gx(t.col) + 5;
            const y = gy(t.row) + 5;
            const w = t.w * P - 10;
            const h = t.h * PH - 10;
            const isZoom = sel === 'CLB' && t.kind === 'CLB' && t.col === zc.col && t.row === zc.row;
            return (
              <g
                key={i}
                className="lg-click"
                role="button"
                tabIndex={t.kind === 'SPINE' ? -1 : 0}
                aria-label={`${SHORT[k]} tile`}
                aria-pressed={sel === k}
                onClick={() => setSel(k)}
                onKeyDown={(e) => activate(e, () => setSel(k))}
                onPointerEnter={() => setHover(k)}
                onPointerLeave={() => setHover(null)}
              >
                <rect x={x} y={y} width={w} height={h} rx="3" fill={FILL[t.kind]} stroke={on ? ui.accent : ui.ink2} strokeWidth={isZoom ? 3 : on ? 2 : 1} />
                {LABEL[t.kind] && (
                  <text x={x + w / 2} y={y + h / 2 + 3} textAnchor="middle" fontSize={t.kind === 'BRAM' ? 7.2 : 7.8} fontWeight={on ? 800 : 600} fill={on ? ui.ink : ui.ink2} style={{ pointerEvents: 'none' }}>
                    {LABEL[t.kind]}
                  </text>
                )}
                <rect className="lg-click__focus" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="4" fill="none" stroke={ui.accent} strokeWidth="2" />
              </g>
            );
          })}

          {/* I/O banks */}
          {[
            [-1, 0, 1, 4],
            [-1, 4, 1, 4],
            [N, 0, 1, 4],
            [N, 4, 1, 4],
          ].map(([c, r, w, h], i) => (
            <rect key={i} x={gx(c) + 2} y={gy(r) + 2} width={w * P - 4} height={h * PH - 4} rx="5" fill="none" stroke={lit('IO') ? ui.accent : ui.ink2} strokeDasharray="4 3" style={{ pointerEvents: 'none' }} />
          ))}
          {lit('IO') && (
            <text x={gx(-1) + P / 2} y={gy(ROWS) + PH + 14} textAnchor="middle" fontSize={9 * fs} fontWeight="700" fill={ui.accent}>
              banks
            </text>
          )}

          {/* clock tree */}
          <g style={{ pointerEvents: 'none' }} opacity={clockOn ? 1 : 0.35}>
            <line x1={spineX} x2={spineX} y1={gy(-1) + 8} y2={gy(ROWS + 1) - 8} stroke={signal.current} strokeWidth={clockOn ? 3.5 : 2.5} />
            {[1, 3, 5, 7].map((r) => (
              <g key={r}>
                <line x1={gx(0) + P / 2} x2={gx(N - 1) + P / 2} y1={gy(r) + PH / 2} y2={gy(r) + PH / 2} stroke={signal.current} strokeWidth={clockOn ? 2.5 : 1.6} />
                {clockOn &&
                  COLUMNS.map((_, c) => (c === 5 ? null : <circle key={c} cx={gx(c) + P / 2} cy={gy(r) + PH / 2} r="2.6" fill={signal.current} />))}
              </g>
            ))}
            {clockOn && (
              <path
                d={`M${gx(-1) + P / 2},${gy(-1) + PH - 6} V${gy(-1) + PH + 2} H${gx(N) + P / 2} V${gy(-1) + PH - 6}`}
                fill="none"
                stroke={signal.current}
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            )}
          </g>

          {/* detail panel */}
          <g>
            <rect x={PX - 6} y={PY - 6} width={PW + 10} height={H - PY - 4} rx="10" fill="#fffaf0" stroke={ui.grid} strokeWidth="1.5" />
            <text x={PX + 4} y={PY + 16 * fs} fontSize={13 * fs} fontWeight="800" fill={ui.ink}>
              {part.title}
            </text>
            {lines.map((q, i) => (
              <text key={i} x={PX + 4} y={q.y} fontSize={11 * fs} fill={ui.ink}>
                {q.l}
              </text>
            ))}
            {sel === 'ROUTING' && (
              <g transform={`translate(${PX + 4} ${zoomY + 10})`}>
                <text x={0} y={0} fontSize={10.5 * fs} fontWeight="700" fill={ui.ink2}>
                  delay of one real register-to-register path
                </text>
                <rect x={0} y={8} width={(PW - 20) * (ROUTING_SHARE.routing / 100)} height={22 * fs} fill={ui.accent} opacity="0.8" />
                <rect x={(PW - 20) * (ROUTING_SHARE.routing / 100)} y={8} width={(PW - 20) * (ROUTING_SHARE.logic / 100)} height={22 * fs} fill={ui.ink2} />
                <text x={6} y={8 + 15 * fs} fontSize={11 * fs} fontWeight="800" fill="#fff">
                  routing {ROUTING_SHARE.routing} %
                </text>
                <text x={PW - 24} y={8 + 36 * fs} textAnchor="end" fontSize={10.5 * fs} fontWeight="700" fill={ui.ink2}>
                  logic {ROUTING_SHARE.logic} %
                </text>
              </g>
            )}
            {sel === 'CLB' && (
              <g transform={`translate(${PX + 4} ${zoomY}) scale(${fs})`}>
                <ClbZoom x={0} y={0} fs={1} />
              </g>
            )}
          </g>
          {sel === 'CLB' && !narrow && (
            <line x1={gx(zc.col) + P - 5} y1={gy(zc.row) + PH / 2} x2={PX - 6} y2={zoomY + 90} stroke={ui.accent} strokeWidth="1.4" strokeDasharray="4 3" style={{ pointerEvents: 'none' }} />
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
