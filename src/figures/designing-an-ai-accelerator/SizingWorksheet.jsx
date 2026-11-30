import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { DEFAULT_DESIGN, evaluate, maxChunk, TARGETS, THERMAL } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// The whole sizing exercise on one sheet. The learner drags the parts of the block diagram itself: the
// memory bus gets wider, the SRAM block taller, the MAC array bigger, the clock period shorter. Every
// read-out comes from evaluate() in sizingModel.js and turns red when a target is missed.

const BUS = [16, 32, 64, 128];
const SRAM = [0.5, 1, 2, 4, 8];
const SIDES = [8, 16, 32, 64];
const CLOCKS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2]; // GHz

const nearestLog = (list, v) => list.reduce((b, c) => (Math.abs(Math.log(c / Math.max(1e-6, v))) < Math.abs(Math.log(b / Math.max(1e-6, v))) ? c : b), list[0]);
const stepIn = (list, v, d) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(v) + d))];
const mib = (v) => (v < 1 ? `${v * 1024} KiB` : `${v} MiB`);

function layout(narrow) {
  if (narrow) {
    return {
      W: 380,
      H: 482,
      fs: 13,
      dram: { x: 20, y: 14, w: 150, h: 56 },
      bus: { vertical: true, cx: 95, y0: 70, y1: 150, max: 90 },
      chip: { x: 8, y: 150, w: 364, h: 324 },
      sram: { x: 22, w: 130, bottom: 456, min: 28, max: 236 },
      array: { x: 182, y: 292, size: 170 },
      clock: { x: 182, y: 180, w: 178, h: 82 },
    };
  }
  return {
    W: 760,
    H: 330,
    fs: 13,
    dram: { x: 14, y: 120, w: 110, h: 96 },
    bus: { vertical: false, cy: 168, x0: 124, x1: 212, max: 90 },
    chip: { x: 212, y: 14, w: 534, h: 304 },
    sram: { x: 232, w: 130, bottom: 296, min: 28, max: 236 },
    array: { x: 388, y: 70, size: 210 },
    clock: { x: 618, y: 70, w: 116, h: 110 },
  };
}

export default function SizingWorksheet() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 600;
  const svgRef = useRef(null);
  const [d, setD] = useState(DEFAULT_DESIGN);
  const set = (patch) => setD((cur) => ({ ...cur, ...patch }));
  const r = evaluate(d);
  const g = layout(narrow);
  const { fs } = g;
  const ghz = d.clock / 1e9;

  // --- bus: band thickness grows with width ---
  const busT = (bits) => 8 + (bits / 128) * (g.bus.max - 8);
  const tBus = busT(d.busBits);
  const busFromPx = (px) => nearestLog(BUS, ((px - 8) / (g.bus.max - 8)) * 128);
  const lanes = d.busBits / 16;

  // --- SRAM: block height grows with log2 of size ---
  const sramH = (m) => g.sram.min + (Math.log2(m / 0.5) / 4) * (g.sram.max - g.sram.min);
  const hS = sramH(d.sramMiB);
  const sramTop = g.sram.bottom - hS;
  const sramFromPx = (h) => nearestLog(SRAM, 0.5 * 2 ** (((h - g.sram.min) / (g.sram.max - g.sram.min)) * 4));

  // --- array: corner handle ---
  const cell = g.array.size / 64;
  const sideFromPx = (px) => nearestLog(SIDES, px / cell);

  // --- clock: drag the end of one period; shorter period = faster clock ---
  const K = narrow ? 44 : 40; // pixels for one period at 1 GHz
  const pxPerPeriod = (f) => K / f; // f in GHz
  const period = pxPerPeriod(ghz);
  const cw = g.clock;
  const wx0 = cw.x + 8;
  const wy = cw.y + cw.h - 18;
  const wave = [];
  for (let x = wx0, hi = true; x < cw.x + cw.w - 8; x += period / 2, hi = !hi) {
    const x2 = Math.min(x + period / 2, cw.x + cw.w - 8);
    const y = hi ? wy - 22 : wy;
    wave.push(`${x},${y} ${x2},${y}`);
    if (x2 < cw.x + cw.w - 8) wave.push(`${x2},${hi ? wy : wy - 22}`);
  }
  const clockFromPx = (px) => nearestLog(CLOCKS, K / Math.max(10, px));

  const tone = (ok) => (ok ? 'good' : 'bad');
  const chunk = maxChunk(d.sramMiB * 1024 * 1024);
  const textOf = `${d.busBits}-bit bus (${(r.bandwidth / 1e9).toFixed(1)} GB/s usable), ${mib(d.sramMiB)} SRAM, ${d.rows} × ${d.cols} MACs at ${ghz.toFixed(1)} GHz, ${d.bound} DRAM energy.`;

  return (
    <FigureFrame
      title="The sizing worksheet"
      kind="interactive"
      hint="Drag the orange handles: widen the memory bus, grow the SRAM block, drag the array's corner, and drag the clock's first edge to shorten its period."
      caption="Each block moves a different target. The bus sets decode speed, the array and clock set prefill, the SRAM decides how many tokens share a weight fetch, and the DRAM energy decides power and heat. Red read-outs are missed targets."
      illustrative="design-exercise numbers throughout: 70 % usable bandwidth, 60 % array use in prefill, 45 nm energies, area upper bounds from the 28 nm first TPU, and 35 °C air, 10 K/W and a 95 °C limit for heat are all assumptions. Power is the worse of decode at up to 20 tokens/s and prefill flat out; I/O, PHY and control area and power are not counted."
      description={`${textOf} Decode at most ${r.decodeMax.toFixed(1)} tokens/s (target 20); prefill ${Number.isFinite(r.prefillSeconds) ? r.prefillSeconds.toFixed(2) : 'impossible'} s (target 2); array busy in decode ${(r.decodeBusy * 100).toFixed(1)} %; power ${r.power.total.toFixed(2)} W in ${r.power.phase} (budget 5); MACs and SRAM at most ${r.area.total.toFixed(1)} mm² (budget 100); junction ${r.tj.toFixed(0)} °C (limit 95).`}
      controls={
        <>
          <Segmented
            label="DRAM energy per bit"
            value={d.bound}
            options={[
              { value: 'low', label: '3.97 pJ (HBM2 figure)' },
              { value: 'high', label: '14.0 pJ (GDDR5 figure)' },
            ]}
            onChange={(v) => set({ bound: v })}
          />
          <Readout label="Decode (≥ 20)" value={`${r.decodeMax.toFixed(1)} tokens/s`} tone={tone(r.checks.decode)} />
          <Readout label="Prefill (≤ 2 s)" value={Number.isFinite(r.prefillSeconds) ? `${r.prefillSeconds.toFixed(2)} s` : 'no room'} tone={tone(r.checks.prefill)} />
          <Readout label="Array busy in decode" value={`${(r.decodeBusy * 100).toFixed(1)} %`} />
          <Readout label={`Power (≤ ${TARGETS.powerW} W)`} value={`${r.power.total.toFixed(2)} W, ${r.power.phase}`} tone={tone(r.checks.power)} />
          <Readout label="MACs + SRAM area" value={`≤ ${r.area.total.toFixed(1)} mm²`} tone={tone(r.checks.area)} />
          <Readout label={`Junction (≤ ${THERMAL.limit} °C)`} value={`${r.tj.toFixed(0)} °C`} tone={tone(r.checks.heat)} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${g.W} ${g.H}`} role="group" aria-label="Block diagram of the accelerator design">
          {/* DRAM */}
          <rect x={g.dram.x} y={g.dram.y} width={g.dram.w} height={g.dram.h} rx="6" fill={ui.blue} opacity="0.85" />
          <text x={g.dram.x + g.dram.w / 2} y={g.dram.y + g.dram.h / 2 - 3} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">LPDDR5X</text>
          <text x={g.dram.x + g.dram.w / 2} y={g.dram.y + g.dram.h / 2 + 15} textAnchor="middle" fontSize={fs - 1} fill="#fff">DRAM</text>

          {/* chip outline */}
          <rect x={g.chip.x} y={g.chip.y} width={g.chip.w} height={g.chip.h} rx="10" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
          <text x={g.chip.x + g.chip.w - 10} y={g.chip.y + 20} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>accelerator die (not to scale)</text>

          {/* bus */}
          {g.bus.vertical ? (
            <g>
              <rect x={g.bus.cx - tBus / 2} y={g.bus.y0} width={tBus} height={g.bus.y1 - g.bus.y0} fill={ui.blue} opacity="0.25" />
              {Array.from({ length: lanes }, (_, i) => (
                <line key={i} x1={g.bus.cx - tBus / 2 + ((i + 0.5) * tBus) / lanes} x2={g.bus.cx - tBus / 2 + ((i + 0.5) * tBus) / lanes} y1={g.bus.y0} y2={g.bus.y1} stroke={ui.blue} strokeWidth="2" />
              ))}
              <text x={g.bus.cx + g.bus.max / 2 + 18} y={(g.bus.y0 + g.bus.y1) / 2 - 4} fontSize={fs} fontWeight="800" fill={ui.ink}>{d.busBits}-bit bus</text>
              <text x={g.bus.cx + g.bus.max / 2 + 18} y={(g.bus.y0 + g.bus.y1) / 2 + 14} fontSize={fs - 1} fill={ui.ink2}>{(r.bandwidth / 1e9).toFixed(1)} GB/s usable</text>
              <DragHandle
                svgRef={svgRef}
                x={g.bus.cx + tBus / 2}
                y={(g.bus.y0 + g.bus.y1) / 2}
                axis="x"
                label="Memory bus width"
                valueText={`${d.busBits} bits, ${(r.bandwidth / 1e9).toFixed(1)} GB/s usable`}
                onDrag={({ x }) => set({ busBits: busFromPx(2 * (x - g.bus.cx)) })}
                onStep={(s) => set({ busBits: stepIn(BUS, d.busBits, s) })}
              />
            </g>
          ) : (
            <g>
              <rect x={g.bus.x0} y={g.bus.cy - tBus / 2} width={g.bus.x1 - g.bus.x0} height={tBus} fill={ui.blue} opacity="0.25" />
              {Array.from({ length: lanes }, (_, i) => (
                <line key={i} x1={g.bus.x0} x2={g.bus.x1} y1={g.bus.cy - tBus / 2 + ((i + 0.5) * tBus) / lanes} y2={g.bus.cy - tBus / 2 + ((i + 0.5) * tBus) / lanes} stroke={ui.blue} strokeWidth="2" />
              ))}
              <text x={(g.bus.x0 + g.bus.x1) / 2} y={g.bus.cy + g.bus.max / 2 + 22} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{d.busBits}-bit</text>
              <text x={(g.bus.x0 + g.bus.x1) / 2} y={g.bus.cy + g.bus.max / 2 + 39} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{(r.bandwidth / 1e9).toFixed(1)} GB/s</text>
              <DragHandle
                svgRef={svgRef}
                x={(g.bus.x0 + g.bus.x1) / 2}
                y={g.bus.cy - tBus / 2}
                axis="y"
                label="Memory bus width"
                valueText={`${d.busBits} bits, ${(r.bandwidth / 1e9).toFixed(1)} GB/s usable`}
                onDrag={({ y }) => set({ busBits: busFromPx(2 * (g.bus.cy - y)) })}
                onStep={(s) => set({ busBits: stepIn(BUS, d.busBits, s) })}
              />
            </g>
          )}

          {/* SRAM */}
          <rect x={g.sram.x} y={sramTop} width={g.sram.w} height={hS} rx="4" fill={ui.ok} opacity="0.85" />
          <text x={g.sram.x + g.sram.w / 2} y={sramTop + Math.min(22, hS / 2 + 5)} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">SRAM {mib(d.sramMiB)}</text>
          {hS > 60 && (
            <text x={g.sram.x + g.sram.w / 2} y={sramTop + 42} textAnchor="middle" fontSize={fs - 1} fill="#fff">
              {chunk}-token chunks
            </text>
          )}
          <text x={g.sram.x + g.sram.w / 2} y={sramTop - 10} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
            {hS > 60 ? 'on-chip buffers' : `${chunk}-token chunks`}
          </text>
          <DragHandle
            svgRef={svgRef}
            x={g.sram.x + g.sram.w - 14}
            y={sramTop}
            axis="y"
            label="SRAM size"
            valueText={`${mib(d.sramMiB)} of SRAM, ${chunk} tokens per weight fetch`}
            onDrag={({ y }) => set({ sramMiB: sramFromPx(g.sram.bottom - y) })}
            onStep={(s) => set({ sramMiB: stepIn(SRAM, d.sramMiB, s) })}
          />

          {/* array */}
          <rect x={g.array.x} y={g.array.y} width={g.array.size} height={g.array.size} fill="none" stroke={ui.ink2} strokeDasharray="4 4" opacity="0.5" />
          <rect x={g.array.x} y={g.array.y} width={d.cols * cell} height={d.rows * cell} fill={ui.accentSoft} opacity="0.35" stroke={ui.accent} strokeWidth="2" />
          <g stroke={ui.accent} strokeWidth="0.5" opacity="0.7">
            {Array.from({ length: d.cols - 1 }, (_, i) => (
              <line key={`c${i}`} x1={g.array.x + (i + 1) * cell} x2={g.array.x + (i + 1) * cell} y1={g.array.y} y2={g.array.y + d.rows * cell} />
            ))}
            {Array.from({ length: d.rows - 1 }, (_, j) => (
              <line key={`r${j}`} x1={g.array.x} x2={g.array.x + d.cols * cell} y1={g.array.y + (j + 1) * cell} y2={g.array.y + (j + 1) * cell} />
            ))}
          </g>
          <text x={g.array.x} y={g.array.y - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            {d.rows} × {d.cols} MACs
          </text>
          <DragHandle
            svgRef={svgRef}
            x={g.array.x + d.cols * cell}
            y={g.array.y + d.rows * cell}
            axis="xy"
            label="MAC array size"
            valueText={`${d.rows} by ${d.cols}, ${r.macs} MACs`}
            onDrag={({ x, y }) => set({ cols: sideFromPx(x - g.array.x), rows: sideFromPx(y - g.array.y) })}
            onStep={(s) => {
              const side = stepIn(SIDES, Math.min(d.rows, d.cols), s);
              set({ rows: side, cols: side });
            }}
          />

          {/* wires: bus into SRAM, SRAM into array */}
          {g.bus.vertical ? (
            <line x1={g.bus.cx} x2={g.bus.cx} y1={g.bus.y1} y2={sramTop} stroke={ui.blue} strokeWidth="2" />
          ) : (
            <line x1={g.bus.x1} x2={g.sram.x} y1={g.bus.cy} y2={g.bus.cy} stroke={ui.blue} strokeWidth="2" />
          )}
          <line x1={g.sram.x + g.sram.w} x2={g.array.x - 4} y1={Math.max(sramTop + 12, g.array.y + 20)} y2={Math.max(sramTop + 12, g.array.y + 20)} stroke={ui.ok} strokeWidth="3" markerEnd="url(#ws-arrow)" />
          <defs>
            <marker id="ws-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.ok} />
            </marker>
          </defs>

          {/* clock */}
          <rect x={cw.x} y={cw.y} width={cw.w} height={cw.h} rx="6" fill={ui.page} stroke={ui.ink2} />
          <text x={cw.x + cw.w / 2} y={cw.y + 18} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>clock</text>
          <text x={cw.x + cw.w / 2} y={cw.y + 34} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{ghz >= 1 ? `${ghz.toFixed(1)} GHz` : `${Math.round(ghz * 1000)} MHz`}</text>
          <polyline points={wave.join(' ')} fill="none" stroke={ui.ink} strokeWidth="2" />
          <DragHandle
            svgRef={svgRef}
            x={wx0 + period}
            y={wy - 11}
            axis="x"
            label="Clock frequency"
            valueText={`${ghz.toFixed(1)} gigahertz`}
            onDrag={({ x }) => set({ clock: clockFromPx(x - wx0) * 1e9 })}
            onStep={(s) => set({ clock: stepIn(CLOCKS, Number(ghz.toFixed(1)), s) * 1e9 })}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
