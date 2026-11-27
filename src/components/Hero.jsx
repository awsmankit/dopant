import React from 'react';
import { ArrowRight, Compass, Sparkles, Terminal, Layers, Cpu, Zap } from 'lucide-react';

export default function Hero({ totalLevels, completedCount, onStartStudio }) {
  const chapters = [
    { num: 1, title: 'Electricity & Ohm\'s Law', icon: '⚡', time: '5m', tag: 'Physics' },
    { num: 2, title: 'Circuits & Color Codes', icon: '💡', time: '8m', tag: 'Topology' },
    { num: 3, title: 'Logic Gates & Arithmetic', icon: '🔀', time: '10m', tag: 'Logic' },
    { num: 4, title: 'Hardware Spectrum', icon: '🤖', time: '7m', tag: 'Systems' },
    { num: 5, title: 'Microchip Packaging', icon: '🧊', time: '12m', tag: 'Physical' },
    { num: 6, title: '3D FinFET Transistors', icon: '🔬', time: '10m', tag: 'Silicon' },
    { num: 7, title: 'FPGA Look-Up Tables', icon: '🧩', time: '15m', tag: 'RTL' },
    { num: 8, title: 'BEOL Metal Stack', icon: '🔩', time: '8m', tag: 'Interconnect' },
    { num: 9, title: 'AI Systolic Arrays', icon: '🧠', time: '20m', tag: 'AI Silicon' },
    { num: 10, title: 'Silicon Tape-out', icon: '📦', time: '15m', tag: 'Foundry' },
  ];

  return (
    <section className="py-12 sm:py-16 border-b border-[var(--border)] engineering-grid relative">
      <div className="max-w-5xl mx-auto px-4 relative z-10 space-y-8">
        
        {/* Top Minimalist Tag */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-1)] border border-[var(--border)] text-[var(--fg-2)]">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 dot-pulse" />
            <span>AI Engineer Curriculum // Silicon Hardware Architecture</span>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-[11px] text-[var(--fg-3)]">
            <span>Target: 3nm FinFET / GAAFET</span>
            <span>·</span>
            <span>RTL ➔ GDSII</span>
            <span>·</span>
            <span>Systolic Tensor</span>
          </div>
        </div>

        {/* Hero Title & Pitch */}
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--fg)] leading-[1.12]">
            Hardware & Silicon Engineering, <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-300">
              Built for AI Developers.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--fg-2)] leading-relaxed">
            Bridge the gap between PyTorch tensor graphs and the physical copper/silicon executing them. 
            From Ohm's law to 3D FinFET quantum leakage, FPGA Look-Up Tables, systolic arrays, and TSMC tape-out.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={() => onStartStudio(1)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold text-xs font-mono shadow-lg shadow-cyan-500/20 transition-all hover:scale-105"
          >
            <span>Enter Studio Lab (Chapter 01)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <a
            href="#roadmap"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg)] border border-[var(--border)] font-semibold text-xs font-mono transition-all"
          >
            <Compass className="w-3.5 h-3.5 text-cyan-400" />
            <span>18-Month Career Track</span>
          </a>
        </div>

        {/* Interactive 10-Chapter Grid Strip */}
        <div className="pt-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--fg-3)]">
            <span>CURRICULUM CHAPTERS</span>
            <span>10 Modules · Interactive Workbenches</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {chapters.map((ch) => (
              <button
                key={ch.num}
                onClick={() => onStartStudio(ch.num)}
                className="p-3 rounded-xl bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] hover:border-cyan-500/40 text-left transition-all group flex flex-col justify-between h-24"
              >
                <div className="flex items-center justify-between">
                  <span className="mono text-[10px] text-[var(--fg-3)] font-bold group-hover:text-cyan-400 transition-colors">
                    0{ch.num}
                  </span>
                  <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[var(--bg-2)] text-[var(--fg-3)]">
                    {ch.tag}
                  </span>
                </div>
                <div>
                  <div className="font-bold text-xs text-[var(--fg)] line-clamp-1 group-hover:text-cyan-400 transition-colors">
                    {ch.title}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--fg-3)] mt-0.5">
                    {ch.time} lab
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
