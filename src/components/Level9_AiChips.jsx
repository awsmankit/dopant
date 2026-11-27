import React, { useState } from 'react';
import { CheckCircle, Zap, Cpu, Sparkles, BookOpen, Layers, Play, RotateCcw, ArrowRight } from 'lucide-react';

export default function Level9_AiChips({ isCompleted, onToggleComplete }) {
  const [clockCycle, setClockCycle] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedBlock, setSelectedBlock] = useState(0);

  // Systolic clock cycle simulation (T0 through T6)
  const maxCycles = 6;

  const cycleDescriptions = [
    'T0 // Reset & Weight Stationary Load: Weights W[i,j] are pre-loaded into local PE flip-flops.',
    'T1 // Input Stream: Activation vector [A00] arrives from the left into PE(0,0). Product A00×W00 computes.',
    'T2 // Diagonal Wavefront: Activations reach PE(0,1) and PE(1,0). Partial sums pass southwards.',
    'T3 // Peak Center Compute: PE(0,2), PE(1,1), PE(2,0) computing simultaneously. Full matrix pipeline active!',
    'T4 // Drainage Phase 1: First output result C(0,0) emerges at the bottom collector rail.',
    'T5 // Drainage Phase 2: Next result vector elements drain out cleanly.',
    'T6 // Completion: Full matrix GEMM complete! Result tensor buffer ready for LayerNorm / Softmax.',
  ];

  const handleStepCycle = () => {
    setClockCycle((prev) => (prev < maxCycles ? prev + 1 : 0));
  };

  const handleResetCycle = () => {
    setClockCycle(0);
    setIsPlaying(false);
  };

  const dieBlocks = [
    {
      name: 'NPU (Neural Processing Unit)',
      role: 'Dedicated Tensor Engine',
      color: '#00f0ff',
      desc: 'Contains 2D and 3D systolic arrays executing 8-bit & 16-bit matrix multiplications (GEMM). Reaches 40-100 TOPS (Tera Operations Per Second).',
      aiEquivalent: 'torch.matmul(A, B) / cuBLAS GEMM',
      specs: '1024 MAC Units · Weight Stationary · INT8/BF16/FP8',
    },
    {
      name: 'CPU Cluster (big.LITTLE)',
      role: 'Host Decision Engine',
      color: '#3b82f6',
      desc: 'High-performance + high-efficiency ARM or RISC-V cores. Handles token orchestration, memory paging, networking, and OS tasks.',
      aiEquivalent: 'Python Orchestrator, DataLoader & Tokenizer',
      specs: '4x Performance Cores @ 4.0GHz + 4x Efficiency Cores @ 2.4GHz',
    },
    {
      name: 'GPU Graphics & Shaders',
      role: 'Parallel Compute & Display',
      color: '#8b5cf6',
      desc: 'Massive SIMD floating-point shader array. Handles high-precision FP32 math, UI rendering, image diffusion models, and ray tracing.',
      aiEquivalent: 'CUDA Kernel Grid / Triton Shaders',
      specs: '16 Cores · 2048 FP32 ALUs · Unified Memory Architecture',
    },
    {
      name: 'System-Level Cache (SLC / SRAM)',
      role: 'On-Die Ultra-Fast Memory',
      color: '#f59e0b',
      desc: 'Extremely high-bandwidth on-die SRAM. Prevents processors from wasting energy going off-chip to external DRAM.',
      aiEquivalent: 'GPU L2 Cache / Fast Shared Memory (SMem)',
      specs: '32MB - 128MB · 1.5 TB/s Bandwidth · 1-3 Cycle Latency',
    },
    {
      name: 'Memory PHY & Memory Controller',
      role: 'External DRAM Highway',
      color: '#10b981',
      desc: 'Physical layer interfaces (LPDDR5X / HBM3e) driving gigahertz differential copper traces to external DRAM chips.',
      aiEquivalent: 'Host RAM / VRAM Bus (PCIe & HBM Bus)',
      specs: '256-bit Bus Width · 8533 MT/s · 273 GB/s External Bandwidth',
    },
  ];

  const rosettaStone = [
    {
      aiTerm: 'Matrix Multiplication (GEMM)',
      hwEquiv: 'Systolic Array / Tensor Core',
      whyMatters: 'Dedicated MAC arrays compute C = A × B with zero instruction-fetch overhead.',
    },
    {
      aiTerm: 'KV-Cache Memory Consumption',
      hwEquiv: 'SRAM Cache & LPDDR5X Bus Width',
      whyMatters: 'Context length is limited by memory bandwidth, not compute capacity.',
    },
    {
      aiTerm: 'INT8 / FP8 Quantization',
      hwEquiv: 'Narrow Multiplier Datapaths',
      whyMatters: 'An 8-bit multiplier uses 4x less silicon area and 10x less energy than FP32.',
    },
    {
      aiTerm: 'Softmax / LayerNorm',
      hwEquiv: 'Vector Processing Units (VPU)',
      whyMatters: 'Non-linear reductions cannot run on pure 2D systolic arrays; they need special function ALUs.',
    },
    {
      aiTerm: 'Batch Size Optimization',
      hwEquiv: 'Pipeline Depth & Weight Reuse',
      whyMatters: 'Higher batch sizes maximize weight reuse from local registers, minimizing DRAM fetches.',
    },
  ];

  return (
    <section id="level-9" className="py-10 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-mono font-black text-sm shrink-0">
              09
            </div>
            <div>
              <div className="mono text-[11px] font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-2">
                <span>AI Accelerator Architecture</span>
                <span>·</span>
                <span className="text-[var(--fg-3)]">Systolic Computing</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--fg)] mt-0.5 tracking-tight">
                AI Silicon: Systolic Arrays & Heterogeneous SoCs
              </h2>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(9)}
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

        {/* Systolic Array Interactive Studio */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <div className="font-bold text-sm text-[var(--fg)] flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span>Cycle-by-Cycle Systolic Tensor Engine Simulator</span>
              </div>
              <div className="text-xs text-[var(--fg-3)] font-mono mt-0.5">
                Google TPU & Apple Neural Engine Core Architecture
              </div>
            </div>

            {/* Stepper Controls */}
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-2)] text-cyan-400 font-bold border border-[var(--border)]">
                CYCLE T{clockCycle}
              </span>
              <button
                onClick={handleStepCycle}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-bold flex items-center gap-1.5 transition-all shadow-md"
              >
                <Play className="w-3 h-3" />
                <span>Next Clock Tick</span>
              </button>
              <button
                onClick={handleResetCycle}
                className="p-1.5 rounded-lg bg-[var(--bg-2)] hover:bg-[var(--bg-3)] border border-[var(--border)] text-[var(--fg-3)] hover:text-[var(--fg)] transition-all"
                title="Reset Clock"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Cycle description ticker */}
          <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs font-mono text-cyan-300 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 dot-pulse shrink-0" />
            <span>{cycleDescriptions[clockCycle]}</span>
          </div>

          {/* PE Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Visual 3x3 PE matrix */}
            <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 rounded-2xl bg-[var(--stage)] border border-[var(--border-2)]">
              <div className="text-[10px] font-mono text-[var(--fg-3)] mb-4 flex items-center justify-between w-full max-w-sm">
                <span>INPUT ACTIVATIONS (A) ➔</span>
                <span>⬇ PARTIAL ACCUMULATORS (C)</span>
              </div>

              <div className="grid grid-cols-3 gap-3 w-full max-w-sm">
                {[
                  { r: 0, c: 0, activeAt: [1, 2, 3] },
                  { r: 0, c: 1, activeAt: [2, 3, 4] },
                  { r: 0, c: 2, activeAt: [3, 4, 5] },
                  { r: 1, c: 0, activeAt: [2, 3, 4] },
                  { r: 1, c: 1, activeAt: [3, 4, 5] },
                  { r: 1, c: 2, activeAt: [4, 5, 6] },
                  { r: 2, c: 0, activeAt: [3, 4, 5] },
                  { r: 2, c: 1, activeAt: [4, 5, 6] },
                  { r: 2, c: 2, activeAt: [5, 6] },
                ].map((pe, idx) => {
                  const isActiveNow = pe.activeAt.includes(clockCycle);
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex flex-col justify-between transition-all duration-300 ${
                        isActiveNow
                          ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.25)] scale-[1.03]'
                          : 'bg-[var(--bg-1)] border-[var(--border)] text-[var(--fg-3)]'
                      }`}
                    >
                      <div className="flex justify-between items-center text-[10px] font-mono font-bold">
                        <span className={isActiveNow ? 'text-[var(--fg)]' : ''}>PE({pe.r},{pe.c})</span>
                        <span className={isActiveNow ? 'text-cyan-400' : ''}>MAC</span>
                      </div>
                      <div className="my-2 text-center font-mono text-xs font-black">
                        {isActiveNow ? (
                          <span className="text-cyan-300">A×W + P_in</span>
                        ) : (
                          <span className="opacity-40">W[{pe.r},{pe.c}]</span>
                        )}
                      </div>
                      <div className="text-[9px] font-mono flex justify-between opacity-50">
                        <span>in</span>
                        <span>out</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-[11px] font-mono text-[var(--fg-3)] mt-4 text-center">
                Weight Stationary (WS) Datapath · Activations flow East (➔) · Partial sums flow South (⬇)
              </div>
            </div>

            {/* Microarchitecture Takeaways */}
            <div className="lg:col-span-5 space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-1.5">
                <div className="font-mono font-bold text-cyan-400 uppercase text-[11px]">
                  Zero Instruction Overhead
                </div>
                <p className="text-[var(--fg-2)] leading-relaxed">
                  A normal GPU/CPU executes thousands of microcode instructions to fetch, decode, and store every matrix element. 
                  In a systolic array, data flows across neighbor wires in physical lockstep with zero instruction fetches!
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-1.5">
                <div className="font-mono font-bold text-emerald-400 uppercase text-[11px]">
                  Energy Equation (DRAM vs Silicon)
                </div>
                <p className="text-[var(--fg-2)] leading-relaxed">
                  Fetching a weight from external LPDDR5X DRAM costs <strong>100 picojoules</strong>. 
                  Executing an INT8 multiplication costs only <strong>0.1 picojoules</strong>! 
                  Systolic arrays reuse the stationary weight hundreds of times inside the registers, saving 99% of energy.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Die Floorplan */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-5">
          <div className="border-b border-[var(--border)] pb-3 flex items-center justify-between">
            <div>
              <div className="font-bold text-sm text-[var(--fg)]">
                Modern AI SoC Die Floorplan (Silicon Real Estate)
              </div>
              <div className="text-xs text-[var(--fg-3)] font-mono mt-0.5">
                Select any block on the silicon floorplan to view its hardware role.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* The Die Blocks Grid */}
            <div className="lg:col-span-7 grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-[var(--stage)] border border-[var(--border-2)]">
              {dieBlocks.map((blk, idx) => (
                <button
                  key={blk.name}
                  onClick={() => setSelectedBlock(idx)}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    idx === 0 ? 'col-span-2' : ''
                  } ${
                    selectedBlock === idx
                      ? 'bg-cyan-500/10 border-cyan-400 shadow-md scale-[1.02]'
                      : 'bg-[var(--bg-1)] border-[var(--border)] hover:border-[var(--border-2)]'
                  }`}
                >
                  <div className="font-mono text-xs font-bold text-[var(--fg)]">{blk.name}</div>
                  <div className="text-[10px] font-mono text-[var(--fg-3)] mt-1">{blk.role}</div>
                </button>
              ))}
            </div>

            {/* Selected Block Info Panel */}
            <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-3 flex flex-col justify-between">
              <div>
                <div className="mono text-[11px] font-bold text-cyan-400">{dieBlocks[selectedBlock].role}</div>
                <h4 className="font-extrabold text-sm text-[var(--fg)] mt-0.5">
                  {dieBlocks[selectedBlock].name}
                </h4>
                <p className="text-xs text-[var(--fg-2)] leading-relaxed mt-2">
                  {dieBlocks[selectedBlock].desc}
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[var(--border)] text-[11px] font-mono">
                <div className="text-[var(--fg-3)]">
                  <span className="text-[var(--fg)] font-bold">PyTorch Equivalent:</span>{' '}
                  <code className="text-cyan-400 bg-[var(--bg-1)] px-1.5 py-0.5 rounded">
                    {dieBlocks[selectedBlock].aiEquivalent}
                  </code>
                </div>
                <div className="text-[var(--fg-3)]">
                  <span className="text-[var(--fg)] font-bold">Hardware Metric:</span>{' '}
                  <span className="text-[var(--fg-2)]">{dieBlocks[selectedBlock].specs}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* AI-to-Hardware Rosetta Stone */}
        <div className="p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
            <BookOpen className="w-4 h-4 text-blue-400" />
            <h3 className="font-bold text-xs text-[var(--fg)] uppercase tracking-wider font-mono">
              The AI-to-Hardware Rosetta Stone
            </h3>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full text-xs font-mono text-left">
              <thead className="bg-[var(--bg-2)] border-b border-[var(--border)] text-[var(--fg-3)]">
                <tr>
                  <th className="p-2.5 text-blue-400">AI / PyTorch Primitive</th>
                  <th className="p-2.5 text-cyan-400">Physical Silicon Equivalent</th>
                  <th className="p-2.5">Why Hardware Engineers Optimize It</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rosettaStone.map((item) => (
                  <tr key={item.aiTerm} className="hover:bg-[var(--bg-2)]/40 transition-colors">
                    <td className="p-2.5 font-bold text-[var(--fg)]">{item.aiTerm}</td>
                    <td className="p-2.5 font-bold text-cyan-400">{item.hwEquiv}</td>
                    <td className="p-2.5 text-[var(--fg-2)]">{item.whyMatters}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </section>
  );
}
