import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { REGIONS, HOLE, decode, fmtAddr, fmtSize } from './ioModel.js';

// A small invented SoC. The learner clicks a row of the memory map, a block, or a register; the path a
// load or store to that address takes lights up, and the panel says what answers and how it behaves.

const NAMES = { cpu: 'CPU', axi: 'AXI interconnect', bridge: 'APB bridge' };
const MAP_ROWS = [...REGIONS.slice(0, 5), { id: 'hole', name: 'Nothing here', base: HOLE, size: null }, REGIONS[5]];
const KIND_COLOR = { memory: ui.blue, device: ui.accent };
const byId = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export default function SocBus() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [sel, setSel] = useState({ id: 'dma', reg: 1 });

  const region = sel.id === 'hole' ? null : byId[sel.id];
  const reg = region?.registers && sel.reg !== null ? region.registers[sel.reg] : null;
  const addr = sel.id === 'hole' ? HOLE : region.base + (reg ? reg.offset : 0);
  const answers = decode(addr);
  const path = answers ? answers.path : ['cpu', 'axi'];
  const on = (id) => path.includes(id);
  const edgeOn = (a, b) => on(a) && on(b);

  // ---- geometry: tree on the left (or top), memory map on the right (or below) ----
  const fs = narrow ? 11 : 12.5;
  const TW = narrow ? 350 : 420;
  const c = narrow
    ? { cpuX: 4, cpuW: 50, axiX: 68, axiW: 24, midX: 110, midW: 102, apbX: 244, apbW: 102, bh: 30 }
    : { cpuX: 8, cpuW: 70, axiX: 98, axiW: 30, midX: 150, midW: 122, apbX: 306, apbW: 108, bh: 34 };
  const rows = { rom: 22, sram: 64, dram: 106, bridge: 194, uart: 152, dma: 194, plic: 236 };
  const box = (id) => {
    if (id === 'cpu') return { x: c.cpuX, y: 130, w: c.cpuW, h: 48 };
    if (id === 'axi') return { x: c.axiX, y: 14, w: c.axiW, h: 270 };
    if (['rom', 'sram', 'dram', 'bridge'].includes(id)) return { x: c.midX, y: rows[id], w: c.midW, h: c.bh };
    return { x: c.apbX, y: rows[id], w: c.apbW, h: c.bh };
  };
  const apbBusX = c.apbX - 14;
  const treeH = 310;
  const mapX = narrow ? 4 : TW + 10;
  const mapY = narrow ? treeH + 30 : 30;
  const mapW = narrow ? 342 : 720 - TW - 14;
  const rowH = narrow ? 26 : 32;
  const W = narrow ? 350 : 720;
  const H = narrow ? mapY + MAP_ROWS.length * rowH + 20 : Math.max(treeH, mapY + MAP_ROWS.length * rowH + 20);

  const stroke = (lit) => (lit ? ui.accent : ui.ink2);
  const sw = (lit) => (lit ? 3 : 1.3);
  const selectable = (id) => !!byId[id];
  const choose = (id) => setSel({ id, reg: byId[id]?.registers ? 0 : null });
  const keys = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const block = (id, label, sub) => {
    const b = box(id);
    const lit = on(id);
    const can = selectable(id);
    const isTarget = answers?.id === id;
    return (
      <g
        key={id}
        role={can ? 'button' : undefined}
        tabIndex={can ? 0 : undefined}
        aria-label={can ? `Select ${label}` : undefined}
        style={{ cursor: can ? 'pointer' : 'default' }}
        onClick={can ? () => choose(id) : undefined}
        onKeyDown={can ? keys(() => choose(id)) : undefined}
      >
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill={isTarget ? '#fff3df' : '#fffaf0'} stroke={stroke(lit)} strokeWidth={sw(lit)} />
        {id === 'axi' ? (
          <text transform={`translate(${b.x + b.w / 2 + 4} ${b.y + b.h / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>
            {label}
          </text>
        ) : (
          <>
            <text x={b.x + b.w / 2} y={b.y + (sub ? b.h / 2 - 1 : b.h / 2 + 4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>
              {label}
            </text>
            {sub && (
              <text x={b.x + b.w / 2} y={b.y + b.h / 2 + fs - 1} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2}>
                {sub}
              </text>
            )}
          </>
        )}
      </g>
    );
  };

  const hline = (a, b, y, lit, label) => (
    <g>
      <line x1={a} x2={b} y1={y} y2={y} stroke={stroke(lit)} strokeWidth={sw(lit)} />
      {label && (
        <text x={(a + b) / 2} y={y - 4} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>
          {label}
        </text>
      )}
    </g>
  );

  const axiRight = c.axiX + c.axiW;
  const cpuB = box('cpu');
  const bridgeB = box('bridge');

  const behaviour = !answers
    ? 'Nothing answers at this address. The access fails, usually as an access-fault exception.'
    : answers.kind === 'memory'
      ? 'Ordinary memory: it may be cached, and reading it twice gives the same value.'
      : 'Device registers: never cached, and a read or write can make the device do something.';

  return (
    <FigureFrame
      title="The address decides who answers"
      kind="interactive"
      hint="Click a row of the memory map, a block, or a register, and follow the lit path from the CPU."
      caption="Memory and devices share one address space. The interconnect looks at each address and passes the load or store on: memories sit on the fast AXI side, device registers behind a bridge on the simpler APB bus. Interrupt lines (dashed) run separately to the interrupt controller."
      illustrative="an invented SoC and memory map; the UART and DMA register layouts are made up for teaching."
      description={`Address ${fmtAddr(addr)}: ${answers ? `${answers.name}${reg ? `, register ${reg.name}` : ''}, reached through ${answers.path.map((p) => NAMES[p] ?? byId[p].name).join(', ')}` : 'nothing'}. ${behaviour} Memory map: ${REGIONS.map((r) => `${r.name} at ${fmtAddr(r.base)}, ${fmtSize(r.size)}`).join('; ')}.`}
      controls={
        <div className="fk-panel" style={{ margin: 0, flex: '1 1 100%' }}>
          <p className="fk-panel__title fk-num">
            {fmtAddr(addr)}
            {answers ? ` → ${answers.path.map((p) => NAMES[p] ?? byId[p].name).join(' → ')}` : ' → no device'}
          </p>
          {reg && (
            <p>
              {region.name} base {fmtAddr(region.base)} + offset 0x{reg.offset.toString(16).padStart(2, '0')} = {fmtAddr(addr)}: <b>{reg.name}</b> ({reg.access}). {reg.note}
            </p>
          )}
          <p style={{ color: answers ? ui.ink : ui.bad }}>{behaviour}</p>
          {region?.registers && (
            <div role="group" aria-label={`${region.name} registers`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {region.registers.map((g, i) => (
                <button key={g.name} type="button" className={`fk-btn${sel.reg === i ? ' fk-btn--primary' : ''}`} onClick={() => setSel({ id: region.id, reg: i })} aria-pressed={sel.reg === i}>
                  +0x{g.offset.toString(16).padStart(2, '0')} {g.name}
                </button>
              ))}
            </div>
          )}
        </div>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="SoC block diagram and memory map" style={{ userSelect: 'none' }}>
          {/* links */}
          {hline(cpuB.x + cpuB.w, c.axiX, cpuB.y + cpuB.h / 2, true, 'AXI')}
          {['rom', 'sram', 'dram', 'bridge'].map((id) => (
            <g key={id}>{hline(axiRight, c.midX, box(id).y + c.bh / 2, edgeOn('axi', id), id === 'rom' ? 'AXI' : null)}</g>
          ))}
          <line x1={bridgeB.x + bridgeB.w} x2={apbBusX} y1={bridgeB.y + c.bh / 2} y2={bridgeB.y + c.bh / 2} stroke={stroke(on('bridge'))} strokeWidth={sw(on('bridge'))} />
          <line x1={apbBusX} x2={apbBusX} y1={rows.uart + c.bh / 2} y2={rows.plic + c.bh / 2} stroke={stroke(on('bridge'))} strokeWidth={sw(on('bridge'))} />
          {['uart', 'dma', 'plic'].map((id) => (
            <g key={id}>{hline(apbBusX, c.apbX, rows[id] + c.bh / 2, edgeOn('bridge', id), null)}</g>
          ))}
          <text x={apbBusX - 3} y={rows.uart + 4} textAnchor="end" fontSize={fs - 3} fill={ui.ink2}>
            APB
          </text>

          {/* interrupt lines */}
          <g stroke={ui.ink2} strokeDasharray="4 3" fill="none" strokeWidth="1.2">
            <path d={`M${c.apbX + c.apbW},${rows.uart + c.bh / 2} h6 V${rows.plic + 8} h-6`} />
            <path d={`M${c.apbX + c.apbW},${rows.dma + c.bh / 2} h6`} />
            <path d={`M${c.apbX + c.apbW / 2},${rows.plic + c.bh} V${treeH - 8} H${cpuB.x + cpuB.w / 2} V${cpuB.y + cpuB.h}`} />
          </g>
          <text x={c.axiX + c.axiW + 6} y={treeH - 12} fontSize={fs - 3} fill={ui.ink2}>
            interrupt line to the CPU
          </text>

          {block('cpu', 'CPU', 'manager')}
          {block('axi', 'AXI interconnect')}
          {block('rom', 'Boot ROM')}
          {block('sram', 'Scratchpad SRAM')}
          {block('dram', 'DRAM')}
          {block('bridge', narrow ? 'APB bridge' : 'AXI-to-APB bridge')}
          {block('uart', 'UART')}
          {block('dma', narrow ? 'DMA regs' : 'DMA engine', narrow ? null : 'registers')}
          {block('plic', narrow ? 'Interrupts' : 'Interrupt ctrl', 'PLIC')}

          {/* memory map */}
          <text x={mapX} y={mapY - 10} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
            Memory map (click a row)
          </text>
          {MAP_ROWS.map((r, i) => {
            const y = mapY + i * rowH;
            const picked = sel.id === r.id;
            const hole = r.id === 'hole';
            return (
              <g
                key={r.id}
                role="button"
                tabIndex={0}
                aria-pressed={picked}
                aria-label={`${fmtAddr(r.base)}: ${r.name}`}
                style={{ cursor: 'pointer' }}
                onClick={() => (hole ? setSel({ id: 'hole', reg: null }) : choose(r.id))}
                onKeyDown={keys(() => (hole ? setSel({ id: 'hole', reg: null }) : choose(r.id)))}
              >
                <rect x={mapX} y={y} width={mapW} height={rowH - 3} rx="4" fill={picked ? '#fff3df' : hole ? ui.grid : '#fffaf0'} stroke={picked ? ui.accent : ui.ink2} strokeWidth={picked ? 2.2 : 0.8} />
                {!hole && <rect x={mapX + 1} y={y + 1} width={4} height={rowH - 5} fill={KIND_COLOR[r.kind]} />}
                <text x={mapX + 9} y={y + rowH / 2 + 3} fontSize={fs - 0.5} fill={ui.ink} className="fk-num">
                  {fmtAddr(r.base)}
                </text>
                <text x={mapX + (narrow ? 94 : 100)} y={y + rowH / 2 + 3} fontSize={fs - 0.5} fill={hole ? ui.ink2 : ui.ink} fontWeight="700" fontStyle={hole ? 'italic' : 'normal'}>
                  {r.name}
                </text>
                <text x={mapX + mapW - 7} y={y + rowH / 2 + 3} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
                  {r.size ? fmtSize(r.size) : 'unused'}
                </text>
              </g>
            );
          })}
          <text x={mapX} y={mapY + MAP_ROWS.length * rowH + 12} fontSize={fs - 1.5} fill={ui.ink2}>
            <tspan fill={ui.blue} fontWeight="800">▌</tspan> memory{'   '}
            <tspan fill={ui.accent} fontWeight="800">▌</tspan> device registers
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
