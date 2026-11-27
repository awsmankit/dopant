import React, { useState } from 'react';
import { CheckCircle, Binary, Puzzle, ArrowRight } from 'lucide-react';

export default function Level3_LogicGates({ isCompleted, onToggleComplete }) {
  const [activeGate, setActiveGate] = useState('AND');
  const [inputA, setInputA] = useState(1);
  const [inputB, setInputB] = useState(0);

  // Half Adder State
  const [haA, setHaA] = useState(1);
  const [haB, setHaB] = useState(1);

  const gates = {
    AND: {
      name: 'AND Gate',
      symbol: 'A · B',
      fn: (a, b) => a & b,
      desc: 'Output is 1 only when BOTH input A AND input B are 1.',
      aiAnalogy: 'Like an activation barrier: fires only if both input conditions hold.',
    },
    OR: {
      name: 'OR Gate',
      symbol: 'A + B',
      fn: (a, b) => a | b,
      desc: 'Output is 1 when EITHER input A OR input B (or both) is 1.',
      aiAnalogy: 'Like an inclusive routing filter in a Mixture-of-Experts gate.',
    },
    XOR: {
      name: 'XOR Gate',
      symbol: 'A ⊕ B',
      fn: (a, b) => a ^ b,
      desc: 'Output is 1 when the inputs are strictly DIFFERENT.',
      aiAnalogy: 'The absolute core of binary addition! 1 + 1 = 0 with a Carry bit.',
    },
    NAND: {
      name: 'NAND Gate',
      symbol: 'NOT(A · B)',
      fn: (a, b) => ((a & b) ? 0 : 1),
      desc: 'The Universal Gate. Every CPU, GPU, and NPU can be constructed entirely from NAND gates.',
      aiAnalogy: 'A universal basis set: any discrete mathematical function can be synthesized from NAND.',
    },
    NOR: {
      name: 'NOR Gate',
      symbol: 'NOT(A + B)',
      fn: (a, b) => ((a | b) ? 0 : 1),
      desc: 'Output is 1 only when BOTH inputs are 0. Commonly used in high-speed SRAM bit-cells.',
      aiAnalogy: 'A strict zero-detector circuit.',
    },
    NOT: {
      name: 'NOT Gate (Inverter)',
      symbol: '¬A',
      fn: (a) => (a ? 0 : 1),
      desc: 'Inverts the state: 1 becomes 0, and 0 becomes 1. Made of just 2 CMOS transistors.',
      aiAnalogy: 'Logical negation / sign inversion.',
    },
  };

  const isNotGate = activeGate === 'NOT';
  const gateOutput = isNotGate ? gates[activeGate].fn(inputA) : gates[activeGate].fn(inputA, inputB);

  // Half Adder: Sum = A XOR B, Carry = A AND B
  const haSum = haA ^ haB;
  const haCarry = haA & haB;

  return (
    <section id="level-3" className="py-10 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/30 flex items-center justify-center font-mono font-black text-sm shrink-0">
              03
            </div>
            <div>
              <div className="mono text-[11px] font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                <span>Digital Logic</span>
                <span>·</span>
                <span className="text-[var(--fg-3)]">Boolean Foundations</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--fg)] mt-0.5 tracking-tight">
                Logic Gates & Binary Computation
              </h2>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(3)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all self-start sm:self-auto ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                : 'bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg-2)] border border-[var(--border)]'
            }`}
          >
            <CheckCircle className={`w-3.5 h-3.5 ${isCompleted ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`} />
            <span>{isCompleted ? 'Completed' : 'Mark Level Done'}</span>
          </button>
        </div>

        {/* Minimal Gate Selector Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-[var(--bg-1)] rounded-xl border border-[var(--border)]">
          {Object.keys(gates).map((g) => (
            <button
              key={g}
              onClick={() => setActiveGate(g)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all shrink-0 ${
                activeGate === g
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-[var(--fg-3)] hover:text-[var(--fg)] hover:bg-[var(--bg-2)]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {/* Interactive Gate Studio */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Visual Interactive Gate Canvas */}
          <div className="md:col-span-7 p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-5 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-mono text-xs font-bold text-blue-400">
                {gates[activeGate].name}
              </span>
              <span className="mono text-xs text-[var(--fg-3)] bg-[var(--bg-2)] px-2 py-0.5 rounded border border-[var(--border)]">
                Boolean: {gates[activeGate].symbol}
              </span>
            </div>

            {/* Circuit Line Canvas */}
            <div className="flex items-center justify-center gap-4 sm:gap-8 py-8 rounded-xl bg-[var(--stage)] border border-[var(--border-2)]">
              {/* Inputs */}
              <div className="space-y-4 text-center">
                <div>
                  <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">IN A</div>
                  <button
                    onClick={() => setInputA(inputA ? 0 : 1)}
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-black text-lg transition-all shadow-md ${
                      inputA
                        ? 'bg-cyan-500 text-black shadow-cyan-500/20'
                        : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                    }`}
                  >
                    {inputA}
                  </button>
                </div>

                {!isNotGate && (
                  <div>
                    <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">IN B</div>
                    <button
                      onClick={() => setInputB(inputB ? 0 : 1)}
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-black text-lg transition-all shadow-md ${
                        inputB
                          ? 'bg-cyan-500 text-black shadow-cyan-500/20'
                          : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                      }`}
                    >
                      {inputB}
                    </button>
                  </div>
                )}
              </div>

              {/* Connecting Wire */}
              <div className="flex flex-col gap-6 items-center">
                <div className={`w-6 h-1 rounded ${inputA ? 'bg-cyan-400' : 'bg-[var(--border)]'}`} />
                {!isNotGate && (
                  <div className={`w-6 h-1 rounded ${inputB ? 'bg-cyan-400' : 'bg-[var(--border)]'}`} />
                )}
              </div>

              {/* Gate Icon Block */}
              <div className="px-5 py-5 rounded-2xl bg-[var(--bg-2)] border-2 border-blue-500/40 text-center shadow-lg min-w-[96px]">
                <div className="font-mono font-black text-lg text-blue-400">{activeGate}</div>
                <div className="font-mono text-[9px] text-[var(--fg-3)] mt-0.5">{gates[activeGate].symbol}</div>
              </div>

              {/* Output Wire */}
              <div className={`w-6 h-1 rounded ${gateOutput ? 'bg-emerald-400' : 'bg-[var(--border)]'}`} />

              {/* Output */}
              <div className="text-center">
                <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">OUT (Y)</div>
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-black text-lg transition-all ${
                    gateOutput
                      ? 'bg-emerald-400 text-black shadow-[0_0_20px_rgba(52,211,153,0.5)]'
                      : 'bg-[var(--bg-2)] text-[var(--fg-3)] border border-[var(--border)]'
                  }`}
                >
                  {gateOutput}
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-1">
              <div className="text-xs text-[var(--fg)] font-semibold">{gates[activeGate].desc}</div>
              <div className="text-[11px] font-mono text-cyan-400">🤖 {gates[activeGate].aiAnalogy}</div>
            </div>
          </div>

          {/* Truth Table */}
          <div className="md:col-span-5 p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                <span className="font-mono text-xs font-bold text-[var(--fg)]">Truth Table</span>
                <span className="text-[10px] font-mono text-[var(--fg-3)]">Active State Highlighted</span>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-[var(--border)]">
                <table className="w-full text-xs font-mono text-left">
                  <thead className="bg-[var(--bg-2)] border-b border-[var(--border)] text-[var(--fg-3)]">
                    <tr>
                      <th className="p-2">IN A</th>
                      {!isNotGate && <th className="p-2">IN B</th>}
                      <th className="p-2 text-blue-400">OUT (Y)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {isNotGate ? (
                      [0, 1].map((a) => {
                        const out = gates[activeGate].fn(a);
                        const isMatch = inputA === a;
                        return (
                          <tr key={a} className={isMatch ? 'bg-blue-500/10 font-bold' : ''}>
                            <td className="p-2">{a}</td>
                            <td className={`p-2 font-bold ${out ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`}>{out}</td>
                          </tr>
                        );
                      })
                    ) : (
                      [
                        [0, 0],
                        [0, 1],
                        [1, 0],
                        [1, 1],
                      ].map(([a, b]) => {
                        const out = gates[activeGate].fn(a, b);
                        const isMatch = inputA === a && inputB === b;
                        return (
                          <tr key={`${a}-${b}`} className={isMatch ? 'bg-blue-500/10 font-bold' : ''}>
                            <td className="p-2">{a}</td>
                            <td className="p-2">{b}</td>
                            <td className={`p-2 font-bold ${out ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`}>{out}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="text-[11px] text-[var(--fg-3)] font-mono leading-relaxed">
              In CMOS silicon, these gates are formed by pairing PMOS (pull-up) and NMOS (pull-down) transistors.
            </p>
          </div>
        </div>

        {/* 1-Bit Half Adder Interactive Workbench */}
        <div className="p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-center gap-2">
              <Puzzle className="w-4 h-4 text-purple-400" />
              <span className="font-bold text-xs text-[var(--fg)]">Arithmetic in Silicon: The 1-Bit Half Adder</span>
            </div>
            <span className="mono text-[10px] text-[var(--fg-3)]">XOR (Sum) + AND (Carry)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3.5 rounded-xl bg-[var(--stage)] border border-[var(--border-2)]">
            <div className="sm:col-span-5 flex items-center justify-around">
              <div className="text-center">
                <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">Operand A</div>
                <button
                  onClick={() => setHaA(haA ? 0 : 1)}
                  className={`w-9 h-9 rounded-lg font-mono font-bold text-base transition-all ${
                    haA ? 'bg-purple-500 text-white' : 'bg-[var(--bg-2)] text-[var(--fg-3)]'
                  }`}
                >
                  {haA}
                </button>
              </div>

              <span className="font-mono text-base font-bold text-[var(--fg-3)]">+</span>

              <div className="text-center">
                <div className="text-[10px] font-mono text-[var(--fg-3)] mb-1">Operand B</div>
                <button
                  onClick={() => setHaB(haB ? 0 : 1)}
                  className={`w-9 h-9 rounded-lg font-mono font-bold text-base transition-all ${
                    haB ? 'bg-purple-500 text-white' : 'bg-[var(--bg-2)] text-[var(--fg-3)]'
                  }`}
                >
                  {haB}
                </button>
              </div>
            </div>

            <div className="sm:col-span-7 flex items-center justify-between p-2.5 bg-[var(--bg-1)] rounded-lg border border-[var(--border)] text-xs font-mono">
              <div>
                <span className="text-[var(--fg-3)]">Sum (A ⊕ B): </span>
                <span className="text-purple-400 font-black">{haSum}</span>
              </div>
              <div>
                <span className="text-[var(--fg-3)]">Carry (A · B): </span>
                <span className="text-amber-400 font-black">{haCarry}</span>
              </div>
              <div className="text-[var(--fg)] font-bold">
                Decimal: <span className="text-cyan-400 font-black">{haCarry * 2 + haSum}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
