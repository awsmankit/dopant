import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { MODULES } from './cpuModel.js';
import { MONO, useWidth, pressable } from './cpuStyle.js';
import { Leds } from './Leds.jsx';

// The Verilog hierarchy as nested boxes. Clicking a module lists its ports exactly as the chapter's code
// declares them (MODULES is checked against the code blocks in cpuModel.test.js).

const MEM_NOTES = {
  rom: { title: 'rom[0:255], inside soc', text: 'Instruction ROM: 256 words of 32 bits, filled from prog.hex. Indexed by imem_addr[9:2], the word number. Read at once (combinational).' },
  ram: { title: 'ram[0:63], inside soc', text: 'Data RAM: 64 words of 32 bits. Indexed by dmem_addr[7:2]. Written at the clock edge when dmem_we is 1 and address bit 31 is 0.' },
  leds: { title: 'leds[7:0], inside soc', text: 'LED register: written at the clock edge when dmem_we is 1 and address bit 31 is 1. Its 8 bits drive the LED pins.' },
};

function layout(narrow) {
  if (!narrow) {
    return {
      W: 760, H: 330, fs: 12,
      fpga_top: [6, 6, 748, 318], soc: [22, 34, 716, 282], cpu: [38, 62, 300, 240],
      control: [52, 92, 132, 64], imm_gen: [192, 92, 132, 64], regfile: [52, 168, 132, 64], alu: [192, 168, 132, 64], pc: [52, 244, 272, 44],
      rom: [548, 62, 178, 60], ram: [548, 150, 178, 60], leds: [548, 236, 178, 66],
    };
  }
  return {
    W: 360, H: 430, fs: 12,
    fpga_top: [4, 4, 352, 422], soc: [12, 30, 336, 388], cpu: [20, 56, 320, 214],
    control: [28, 84, 148, 58], imm_gen: [184, 84, 148, 58], regfile: [28, 150, 148, 58], alu: [184, 150, 148, 58], pc: [28, 216, 304, 44],
    rom: [20, 340, 96, 70], ram: [124, 340, 96, 70], leds: [228, 340, 112, 70],
  };
}

export default function ModuleMap() {
  const [wrapRef, width] = useWidth(760);
  const narrow = width < 600;
  const L = layout(narrow);
  const [sel, setSel] = useState('cpu');
  const fs = L.fs;

  const box = (key, { title, sub, depth }) => {
    const [x, y, w, h] = L[key];
    const on = sel === key;
    const fills = ['#fbf3e3', '#fffaf0', '#fff7e8', '#fffdf7'];
    return (
      <g key={key} {...pressable(() => setSel(key))} aria-label={`${title}: show its ports`} aria-pressed={on}>
        <rect x={x} y={y} width={w} height={h} rx="8" fill={on ? '#fde3cc' : fills[depth]} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.6 : 1.3} />
        <text x={x + 8} y={y + fs + 5} fontSize={fs + 1} fontWeight="800" fontFamily={MONO} fill={on ? '#a8410f' : ui.ink}>
          {title}
        </text>
        {sub && (
          <text x={x + 8} y={y + 2 * fs + 10} fontSize={fs - 1.5} fill={ui.ink2}>
            {sub}
          </text>
        )}
      </g>
    );
  };

  // Arrows between cpu and the memories.
  const arrows = (() => {
    const head = (x, y, dir) => <path d={dir === 'r' ? `M${x},${y} l-7,-4 v8 z` : dir === 'l' ? `M${x},${y} l7,-4 v8 z` : dir === 'd' ? `M${x},${y} l-4,-7 h8 z` : `M${x},${y} l-4,7 h8 z`} fill={ui.ink2} stroke="none" />;
    const lbl = (x, y, t, anchor = 'middle') => (
      <text x={x} y={y} fontSize={fs - 1.5} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor={anchor} stroke="#fbf3e3" strokeWidth="3" paintOrder="stroke">
        {t}
      </text>
    );
    if (!narrow) {
      const x0 = L.cpu[0] + L.cpu[2];
      const x1 = L.rom[0];
      const mx = 452;
      return (
        <g stroke={ui.ink2} strokeWidth="1.6" fill="none">
          <line x1={x0} y1={80} x2={x1} y2={80} />
          {head(x1, 80, 'r')}
          {lbl((x0 + x1) / 2, 74, 'imem_addr [31:0]')}
          <line x1={x1} y1={106} x2={x0} y2={106} />
          {head(x0, 106, 'l')}
          {lbl((x0 + x1) / 2, 100, 'imem_data [31:0]')}
          <line x1={x0} y1={172} x2={x1} y2={172} />
          {head(x1, 172, 'r')}
          {lbl((x0 + x1) / 2, 166, 'dmem_addr, dmem_wdata, dmem_we')}
          <line x1={x0} y1={284} x2={x1} y2={284} />
          {head(x1, 284, 'r')}
          {lbl((x0 + x1) / 2, 298, 'dmem_addr, dmem_wdata, dmem_we')}
          <path d={`M${mx},190 L${mx + 20},198 L${mx + 20},248 L${mx},256 Z`} fill="#fffaf0" stroke={ui.ink2} />
          <line x1={x1} y1={196} x2={mx + 20} y2={202} />
          <line x1={x1} y1={250} x2={mx + 20} y2={244} />
          <line x1={mx} y1={223} x2={x0} y2={223} />
          {head(x0, 223, 'l')}
          {lbl(x0 + 8, 217, 'dmem_rdata', 'start')}
          {lbl(mx - 4, 250, 'dmem_addr[31]', 'end')}
        </g>
      );
    }
    const yT = L.cpu[1] + L.cpu[3];
    const yM = L.rom[1];
    const down = (x) => (
      <>
        <line x1={x} y1={yT} x2={x} y2={yM} />
        {head(x, yM, 'd')}
      </>
    );
    const up = (x) => (
      <>
        <line x1={x} y1={yM} x2={x} y2={yT} />
        {head(x, yT, 'u')}
      </>
    );
    return (
      <g stroke={ui.ink2} strokeWidth="1.5" fill="none">
        {down(52)}
        {up(84)}
        {down(152)}
        {up(192)}
        {down(262)}
        {up(310)}
        {lbl(22, yT + 22, 'imem_addr ↓', 'start')}
        {lbl(22, yT + 38, 'imem_data ↑', 'start')}
        {lbl(232, yT + 16, 'dmem_addr, wdata, we ↓')}
        {lbl(232, yT + 32, 'dmem_rdata ↑')}
        {lbl(232, yT + 48, 'bit 31: RAM or LEDs')}
      </g>
    );
  })();

  const m = MODULES[sel];
  const mem = MEM_NOTES[sel];
  const portText = m ? m.ports.map(([n, d, w]) => `${d === 'in' ? 'input' : 'output'} ${n}${w > 1 ? ` [${w - 1}:0]` : ''}`).join(', ') : '';

  return (
    <FigureFrame
      title="Seven modules, nested"
      kind="interactive"
      hint="Click any box to list that module's ports."
      caption="cpu is only the processor: the memories and the LED register live one level up, in soc, and talk to it through the imem and dmem ports. fpga_top adds nothing but reset handling and pins."
      description={`Nested boxes: fpga_top contains soc; soc contains cpu, an instruction ROM rom[0:255], a data RAM ram[0:63] and the LED register leds[7:0]; cpu contains control, imm_gen, regfile and alu, plus the PC and next-PC logic. cpu sends imem_addr to the ROM and receives imem_data; it sends dmem_addr, dmem_wdata and dmem_we to the RAM and LED register, and receives dmem_rdata through a mux selected by dmem_addr[31]. Selected: ${sel}. ${m ? `${m.job} Ports: ${portText}.` : `${mem.text}`}`}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="Module hierarchy of the CPU">
          {box('fpga_top', { title: 'fpga_top', depth: 0 })}
          {box('soc', { title: 'soc', depth: 1 })}
          {box('cpu', { title: 'cpu', depth: 2 })}
          {box('control', { title: 'control', sub: 'decode → selects', depth: 3 })}
          {box('imm_gen', { title: 'imm_gen', sub: 'immediate', depth: 3 })}
          {box('regfile', { title: 'regfile', sub: 'x0 … x31', depth: 3 })}
          {box('alu', { title: 'alu', sub: 'add, sub, shift …', depth: 3 })}
          <g onClick={() => setSel('cpu')} style={{ cursor: 'pointer' }}>
            <rect x={L.pc[0]} y={L.pc[1]} width={L.pc[2]} height={L.pc[3]} rx="6" fill="#f6ead3" stroke={ui.ink2} strokeDasharray="4 3" />
            <text x={L.pc[0] + 8} y={L.pc[1] + fs + 6} fontSize={fs - 0.5} fill={ui.ink}>
              <tspan fontFamily={MONO} fontWeight="800">pc</tspan> register, next-PC mux,
            </text>
            <text x={L.pc[0] + 8} y={L.pc[1] + 2 * fs + 10} fontSize={fs - 0.5} fill={ui.ink}>
              result mux: written in cpu itself
            </text>
          </g>
          {arrows}
          {box('rom', { title: 'rom', sub: narrow ? '256 words' : 'instructions, 256 words', depth: 3 })}
          {box('ram', { title: 'ram', sub: narrow ? '64 words' : 'data, 64 words', depth: 3 })}
          {box('leds', { title: 'leds', sub: narrow ? null : 'LED register, 8 bits', depth: 3 })}
          <g pointerEvents="none">
            <Leds x={L.leds[0] + (narrow ? 14 : 26)} y={L.leds[1] + (narrow ? 46 : 48)} value={0x37} r={narrow ? 4.5 : 6} gap={narrow ? 12 : 18} label={false} />
          </g>
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite" style={{ overflowX: 'auto' }}>
        {m ? (
          <>
            <p className="fk-panel__title">
              module <span style={{ fontFamily: MONO }}>{sel}</span>
            </p>
            <p>{m.job}</p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'flex', flexWrap: 'wrap', gap: '4px 6px' }}>
              {m.ports.map(([n, d, w]) => (
                <li key={n} style={{ fontFamily: MONO, fontSize: '0.84rem', padding: '1px 7px', borderRadius: 6, background: d === 'in' ? '#e3ebf8' : '#fde3cc', border: `1px solid ${d === 'in' ? ui.blue : ui.accent}` }}>
                  <span style={{ color: d === 'in' ? ui.blue : '#a8410f' }}>{d === 'in' ? 'input' : 'output'}</span>
                  {w > 1 ? ` [${w - 1}:0]` : ''} <strong>{n}</strong>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="fk-panel__title" style={{ fontFamily: MONO }}>{mem.title}</p>
            <p>{mem.text} It is an array, not a module.</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
