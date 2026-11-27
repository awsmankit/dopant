import React, { useState } from 'react';
import { CheckCircle, Cpu, Sliders, Table, Sparkles, HelpCircle } from 'lucide-react';

export default function Level7_FPGA({ isCompleted, onToggleComplete }) {
  // 2-Input LUT has 4 programmable SRAM bits (00, 01, 10, 11)
  const [lutMemory, setLutMemory] = useState([0, 0, 0, 1]); // Default AND gate (0, 0, 0, 1)
  const [testA, setTestA] = useState(1);
  const [testB, setTestB] = useState(1);

  // Toggle memory bit
  const toggleBit = (idx) => {
    setLutMemory((prev) => {
      const copy = [...prev];
      copy[idx] = copy[idx] ? 0 : 1;
      return copy;
    });
  };

  // Determine which entry corresponds to test inputs
  // Address = (testA * 2) + testB
  const memoryAddress = testA * 2 + testB;
  const currentOutput = lutMemory[memoryAddress];

  // Pattern detection for pedagogical feedback
  const memoryString = lutMemory.join('');
  const knownGates = {
    '0001': 'AND Gate',
    '0111': 'OR Gate',
    '0110': 'XOR Gate',
    '1110': 'NAND Gate',
    '1000': 'NOR Gate',
    '1001': 'XNOR Gate',
    '0000': 'Constant 0 (GND)',
    '1111': 'Constant 1 (VDD)',
    '0101': 'Buffer (Pass Input B)',
    '0011': 'Buffer (Pass Input A)',
  };

  const detectedFunction = knownGates[memoryString] || 'Custom Arbitrary Function';

  const presets = [
    { name: 'AND', bits: [0, 0, 0, 1] },
    { name: 'OR', bits: [0, 1, 1, 1] },
    { name: 'XOR', bits: [0, 1, 1, 0] },
    { name: 'NAND', bits: [1, 1, 1, 0] },
    { name: 'NOR', bits: [1, 0, 0, 0] },
  ];

  return (
    <section id="level-7" className="py-14 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center font-black text-lg shrink-0">
              7
            </div>
            <div>
              <div className="mono text-xs font-bold text-purple-400 uppercase tracking-wider">
                Level 7 · Reconfigurable Silicon
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                FPGAs & Look-Up Tables (LUTs)
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                An FPGA doesn't have hardwired AND/OR gates. Instead, it has millions of 
                <strong> Look-Up Tables (LUTs)</strong>. A LUT is simply a tiny SRAM memory that stores the truth table! 
                By changing the memory bits, the chip becomes <em>any circuit in the universe</em>.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(7)}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all self-start sm:self-auto ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-2)] border border-[var(--border)]'
            }`}
          >
            <CheckCircle className={`w-4 h-4 ${isCompleted ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`} />
            <span>{isCompleted ? 'Completed' : 'Mark Level Done'}</span>
          </button>
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-mono text-[var(--fg-3)]">Load Logic Preset:</span>
          {presets.map((p) => (
            <button
              key={p.name}
              onClick={() => setLutMemory(p.bits)}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-xs font-mono font-bold text-[var(--fg)] transition-all"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Interactive LUT Workbench */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Step 1: Program the LUT Memory */}
          <div className="md:col-span-6 p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <div className="font-bold text-sm text-[var(--fg)]">1. Program LUT SRAM Cells</div>
                <div className="text-[11px] text-[var(--fg-3)]">Click any output bit to reprogram its memory state</div>
              </div>
              <span className="text-xs font-mono px-2 py-1 rounded bg-purple-500/10 text-purple-400 font-bold border border-purple-500/30">
                2-Input LUT (LUT2)
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <table className="w-full text-xs font-mono text-center">
                <thead className="bg-[var(--bg-2)] border-b border-[var(--border)]">
                  <tr>
                    <th className="p-2.5 text-[var(--fg-3)]">Address</th>
                    <th className="p-2.5 text-[var(--fg-3)]">Input A</th>
                    <th className="p-2.5 text-[var(--fg-3)]">Input B</th>
                    <th className="p-2.5 text-purple-400 font-bold">Stored Bit (Click to Flip)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {[
                    [0, 0, 0],
                    [1, 0, 1],
                    [2, 1, 0],
                    [3, 1, 1],
                  ].map(([addr, a, b]) => {
                    const isSelected = memoryAddress === addr;
                    return (
                      <tr key={addr} className={isSelected ? 'bg-purple-500/10 font-bold' : ''}>
                        <td className="p-2.5 text-[var(--fg-3)]">#{addr}</td>
                        <td className="p-2.5">{a}</td>
                        <td className="p-2.5">{b}</td>
                        <td className="p-2.5">
                          <button
                            onClick={() => toggleBit(addr)}
                            className={`w-9 h-7 rounded-lg font-mono font-black text-sm transition-all ${
                              lutMemory[addr]
                                ? 'bg-purple-500 text-white shadow-md'
                                : 'bg-[var(--bg-2)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]'
                            }`}
                          >
                            {lutMemory[addr]}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] flex items-center justify-between text-xs font-mono">
              <span className="text-[var(--fg-3)]">Detected Circuit Function:</span>
              <span className="font-bold text-purple-400">{detectedFunction}</span>
            </div>
          </div>

          {/* Step 2: Test the LUT as a Live Circuit */}
          <div className="md:col-span-6 p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-4 flex flex-col justify-between">
            <div>
              <div className="border-b border-[var(--border)] pb-3">
                <div className="font-bold text-sm text-[var(--fg)]">2. Test the LUT in Real Time</div>
                <div className="text-[11px] text-[var(--fg-3)]">
                  Inputs act as the multiplexer select lines, routing the stored bit to the output.
                </div>
              </div>

              {/* Live Interactive Diagram */}
              <div className="py-8 px-4 rounded-2xl bg-[var(--stage)] border border-[var(--border-2)] flex items-center justify-around my-4">
                {/* Inputs */}
                <div className="space-y-4 text-center">
                  <div>
                    <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">Select A</div>
                    <button
                      onClick={() => setTestA(testA ? 0 : 1)}
                      className={`w-12 h-10 rounded-xl font-mono font-bold text-base transition-all ${
                        testA ? 'bg-cyan-500 text-black shadow-md' : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                      }`}
                    >
                      {testA}
                    </button>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">Select B</div>
                    <button
                      onClick={() => setTestB(testB ? 0 : 1)}
                      className={`w-12 h-10 rounded-xl font-mono font-bold text-base transition-all ${
                        testB ? 'bg-cyan-500 text-black shadow-md' : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                      }`}
                    >
                      {testB}
                    </button>
                  </div>
                </div>

                {/* Arrow */}
                <div className="font-mono text-xs text-[var(--fg-3)] text-center">
                  <div>Address:</div>
                  <div className="font-bold text-purple-400 text-sm">#{memoryAddress}</div>
                  <div>➔ MUX ➔</div>
                </div>

                {/* LUT Output */}
                <div className="text-center">
                  <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">Output (Q)</div>
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center font-mono font-black text-2xl shadow-xl transition-all ${
                      currentOutput
                        ? 'bg-emerald-500 text-black shadow-emerald-500/30'
                        : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                    }`}
                  >
                    {currentOutput}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-[var(--fg-2)] leading-relaxed">
              <strong>The Magic of FPGAs:</strong> When you compile Verilog code using Vivado or Quartus, 
              the tool simply computes the truth tables for your math and writes bitstreams into thousands of these LUT memories!
            </p>
          </div>
        </div>

      </div>
    </section>
  );
}
