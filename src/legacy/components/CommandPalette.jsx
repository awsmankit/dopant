import React, { useState, useEffect } from 'react';
import { Search, X, Cpu, Zap, ArrowRight, Layers, Award, Compass } from 'lucide-react';

export default function CommandPalette({ isOpen, onClose, onSelectLevel, onSelectSection }) {
  const [query, setQuery] = useState('');

  const commands = [
    { id: 'l1', level: 1, title: 'Level 1: Electricity & Ohm\'s Law', category: 'Level', desc: 'Voltage, Current, Resistance, P = V × I, LED blowout physics' },
    { id: 'l2', level: 2, title: 'Level 2: Circuits & Resistor Color Bands', category: 'Level', desc: 'Series vs Parallel, 4-band resistor decoder, current paths' },
    { id: 'l3', level: 3, title: 'Level 3: Logic Gates & Half Adder', category: 'Level', desc: 'AND, OR, XOR, NAND universal gate, 1-bit arithmetic' },
    { id: 'l4', level: 4, title: 'Level 4: Hardware Spectrum', category: 'Level', desc: 'Arduino vs PLC vs FPGA vs ASIC vs AI SoC matrix' },
    { id: 'l5', level: 5, title: 'Level 5: Microchip Packaging Anatomy', category: 'Level', desc: 'BGA solder balls, substrate interposer, silicon die, TIM, heat spreader' },
    { id: 'l6', level: 6, title: 'Level 6: 3D FinFET Transistor Physics', category: 'Level', desc: 'Gate oxide, source/drain, 3D shark-fin channel, electron tunneling' },
    { id: 'l7', level: 7, title: 'Level 7: FPGAs & Look-Up Tables (LUTs)', category: 'Level', desc: 'SRAM truth-table programming, reconfigurable hardware bitstreams' },
    { id: 'l8', level: 8, title: 'Level 8: Multi-Layer Metal Stack (BEOL)', category: 'Level', desc: 'M1 to M4 copper layers, vertical vias, clock tree & power rails' },
    { id: 'l9', level: 9, title: 'Level 9: AI Accelerators & Systolic Arrays', category: 'Level', desc: '3×3 PE tensor dataflow, SoC die floorplan, AI-to-Hardware Rosetta Stone' },
    { id: 'l10', level: 10, title: 'Level 10: Silicon Tape-out Flow', category: 'Level', desc: 'Verilog RTL ➔ Synthesis ➔ Place & Route ➔ STA Signoff ➔ TSMC GDSII' },
    { id: 'roadmap', section: 'roadmap', title: '18-Month Career Roadmap', category: 'Track', desc: 'From PyTorch engineer to silicon design tapeout checklist' },
    { id: 'quiz', section: 'quiz', title: 'Silicon Architecture Assessment', category: 'Quiz', desc: '5-question knowledge check with instant scoring' },
  ];

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else onClose(true); // toggle
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = query.trim() === ''
    ? commands
    : commands.filter(
        (c) =>
          c.title.toLowerCase().includes(query.toLowerCase()) ||
          c.desc.toLowerCase().includes(query.toLowerCase()) ||
          c.category.toLowerCase().includes(query.toLowerCase())
      );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div 
        className="w-full max-w-xl rounded-2xl bg-[var(--bg-1)] border border-[var(--border-2)] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border)]">
          <Search className="w-4 h-4 text-[var(--fg-3)]" />
          <input
            autoFocus
            type="text"
            placeholder="Search concepts, levels, formulas (e.g. FinFET, LUT, Ohm, Tapeout)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-[var(--fg)] placeholder:text-[var(--fg-3)] outline-none font-mono"
          />
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]">
            ESC
          </span>
          <button onClick={() => onClose()} className="text-[var(--fg-3)] hover:text-[var(--fg)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Command list */}
        <div className="max-h-[360px] overflow-y-auto p-2 divide-y divide-[var(--border)]/30">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--fg-3)]">
              No matching silicon concepts found.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.level) onSelectLevel(item.level);
                  else if (item.section) onSelectSection(item.section);
                  onClose();
                }}
                className="w-full text-left p-3 rounded-xl hover:bg-[var(--bg-2)] transition-all flex items-center justify-between group"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[var(--fg)] group-hover:text-cyan-400 transition-colors">
                      {item.title}
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[var(--bg-3)] text-[var(--fg-3)] uppercase font-semibold">
                      {item.category}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--fg-3)] line-clamp-1">
                    {item.desc}
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--fg-3)] group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all shrink-0 ml-3" />
              </button>
            ))
          )}
        </div>

        {/* Keyboard footer */}
        <div className="px-4 py-2 bg-[var(--bg-2)]/60 border-t border-[var(--border)] flex items-center justify-between text-[10px] font-mono text-[var(--fg-3)]">
          <div className="flex items-center gap-3">
            <span><kbd className="px-1 rounded bg-[var(--bg-1)] border border-[var(--border)]">↑↓</kbd> Navigate</span>
            <span><kbd className="px-1 rounded bg-[var(--bg-1)] border border-[var(--border)]">↵</kbd> Select</span>
          </div>
          <span>ChipCraft Quick Navigator</span>
        </div>
      </div>
    </div>
  );
}
