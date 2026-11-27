import React, { useState, useEffect } from 'react';
import { Compass, CheckSquare, Square, Sparkles, Filter } from 'lucide-react';

export default function Roadmap() {
  const roadmapItems = [
    { id: 1, month: 'Month 1-2', title: 'Basic Electronics & Ohms Law', desc: 'Voltage, current, resistance, multimeters, breadboards, RC filters', tag: 'Electronics' },
    { id: 2, month: 'Month 2-3', title: 'Arduino & Embedded C', desc: 'GPIOs, interrupts, PWM, I2C, SPI, timers, reading sensors', tag: 'Microcontroller' },
    { id: 3, month: 'Month 3-4', title: 'Digital Logic & Boolean Algebra', desc: 'Gates, Karnaugh maps, latches, flip-flops, synchronous state machines', tag: 'Logic' },
    { id: 4, month: 'Month 4-5', title: 'Binary & Computer Arithmetic', desc: '2s complement, fixed-point Q-format, adders, Wallace-tree multipliers', tag: 'Math' },
    { id: 5, month: 'Month 5-6', title: 'Verilog RTL Hardware Design', desc: 'Modules, always @(posedge clk), non-blocking <= assignments, testbenches', tag: 'RTL' },
    { id: 6, month: 'Month 6-7', title: 'Computer Architecture & RISC-V', desc: '5-stage pipeline, hazard forwarding, branch prediction, load/store', tag: 'Architecture' },
    { id: 7, month: 'Month 7-8', title: 'Memory Hierarchies & SRAM', desc: 'Register files, L1/L2 caches, cache coherence, write-back buffers', tag: 'Memory' },
    { id: 8, month: 'Month 8-9', title: 'FPGA Prototyping (Vivado / Yosys)', desc: 'Xilinx Artix-7, pin constraints, timing constraints, logic analyzer', tag: 'FPGA' },
    { id: 9, month: 'Month 9-10', title: 'Hardware Verification & SystemVerilog', desc: 'Assertions (SVA), coverage-driven verification, constrained random', tag: 'Verification' },
    { id: 10, month: 'Month 10-11', title: 'AI Acceleration: Systolic Arrays', desc: 'Weight-stationary matrix multiplication, activation pipelining, PE arrays', tag: 'AI Silicon' },
    { id: 11, month: 'Month 11-12', title: 'Quantization & NPU Architecture', desc: 'INT8/FP8 quantization in silicon, narrow ALUs, activation functions', tag: 'AI Silicon' },
    { id: 12, month: 'Month 12-13', title: 'Bus Interconnects & DMA', desc: 'AMBA AXI4, AHB-Lite, Direct Memory Access engines, streaming FIFOs', tag: 'SoC' },
    { id: 13, month: 'Month 13-14', title: 'Static Timing Analysis (STA)', desc: 'Setup time, hold time, clock jitter, clock skew, PrimeTime timing paths', tag: 'Timing' },
    { id: 14, month: 'Month 14-15', title: 'Logic Synthesis & Standard Cells', desc: 'Mapping Verilog to gates, optimization constraints, power intent (UPF)', tag: 'Synthesis' },
    { id: 15, month: 'Month 15-16', title: 'Physical Design & Place & Route', desc: 'Floorplanning, power rings, clock tree synthesis (CTS), detailed routing', tag: 'Physical' },
    { id: 16, month: 'Month 16-17', title: 'Signoff Verification (DRC / LVS)', desc: 'Design Rule Checks, Layout-Versus-Schematic, parasitic RC extraction', tag: 'Signoff' },
    { id: 17, month: 'Month 17-18', title: 'Open-Source Silicon Tape-out', desc: 'Tape-out a real RISC-V or NPU chip via TinyTapeout / SkyWater 130nm / Efabless', tag: 'Tape-out' },
    { id: 18, month: 'Month 18+', title: 'Portfolio & Job Applications', desc: 'Publish open-source GitHub RTL repo, waveform demos, apply for AI Silicon roles', tag: 'Career' },
  ];

  const [completed, setCompleted] = useState(() => {
    try {
      const saved = localStorage.getItem('chipcraft_roadmap');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [filterTag, setFilterTag] = useState('All');

  useEffect(() => {
    try {
      localStorage.setItem('chipcraft_roadmap', JSON.stringify(completed));
    } catch {}
  }, [completed]);

  const toggleItem = (id) => {
    setCompleted((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const doneCount = Object.values(completed).filter(Boolean).length;
  const progressPercent = Math.round((doneCount / roadmapItems.length) * 100);

  const tags = ['All', 'Electronics', 'Logic', 'RTL', 'Architecture', 'AI Silicon', 'Physical', 'Tape-out'];

  const filteredItems = filterTag === 'All' ? roadmapItems : roadmapItems.filter((i) => i.tag === filterTag);

  return (
    <section id="roadmap" className="py-14 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="mono text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="w-4 h-4" /> 18-Month Career Roadmap
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
              From AI Engineer to Silicon Designer
            </h2>
            <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
              Track your journey over the next 18 months. Check off topics as you learn them — your progress is automatically saved in your browser.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] text-right shrink-0">
            <div className="text-[11px] font-mono text-[var(--fg-3)]">Roadmap Completion</div>
            <div className="text-xl font-mono font-black text-emerald-400 mt-0.5">
              {doneCount} / {roadmapItems.length}{' '}
              <span className="text-xs text-[var(--fg-3)]">({progressPercent}%)</span>
            </div>
          </div>
        </div>

        {/* Filter tags */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-mono text-[var(--fg-3)] mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filter:
          </span>
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setFilterTag(t)}
              className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                filterTag === t
                  ? 'bg-rose-500 text-white'
                  : 'bg-[var(--bg-1)] text-[var(--fg-2)] hover:bg-[var(--bg-2)] border border-[var(--border)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Roadmap Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredItems.map((item) => {
            const isDone = !!completed[item.id];
            return (
              <div
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                  isDone
                    ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm'
                    : 'bg-[var(--bg-1)] border-[var(--border)] hover:border-[var(--border-2)] hover:bg-[var(--bg-2)]'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Square className="w-5 h-5 text-[var(--fg-3)]" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono text-[10px] font-bold text-[var(--fg-3)]">{item.month}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-2)] text-cyan-400 font-bold">
                      {item.tag}
                    </span>
                  </div>
                  <div className={`font-bold text-xs ${isDone ? 'text-emerald-300 line-through' : 'text-[var(--fg)]'}`}>
                    {item.title}
                  </div>
                  <p className="text-[11px] text-[var(--fg-2)] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
