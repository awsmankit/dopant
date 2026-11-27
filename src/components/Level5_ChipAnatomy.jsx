import React, { useState } from 'react';
import { CheckCircle, RotateCcw, Eye, Sparkles, Layers } from 'lucide-react';

export default function Level5_ChipAnatomy({ isCompleted, onToggleComplete }) {
  const [isExploded, setIsExploded] = useState(false);
  const [rotation, setRotation] = useState({ x: 25, y: -30 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handlePointerDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setRotation((prev) => ({
      x: Math.max(-85, Math.min(85, prev.x - dy * 0.4)),
      y: prev.y + dx * 0.4,
    }));
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const resetView = (x = 25, y = -30) => {
    setRotation({ x, y });
  };

  // Z-Axis offsets for layers based on explosion state
  const zOffsets = isExploded
    ? { bga: -130, sub: -30, die: 55, tim: 130, ihs: 220 }
    : { bga: -80, sub: -15, die: 40, tim: 85, ihs: 135 };

  return (
    <section id="level-5" className="py-14 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-black text-lg shrink-0">
              5
            </div>
            <div>
              <div className="mono text-xs font-bold text-cyan-400 uppercase tracking-wider">
                Level 5 · Physical Architecture
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                Inside a Microchip: Anatomy of Modern Packaging
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                When people hold a processor, they hold the metal lid. But the real computing magic is the microscopic 
                <strong> Silicon Die</strong> inside, thinner than a strand of hair! Drag below to orbit in 3D and explode the layers apart.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(5)}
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

        {/* 3D Model & Interactive Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Viewport */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsExploded(!isExploded)}
                  className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all shadow-md ${
                    isExploded
                      ? 'bg-amber-500 hover:bg-amber-400 text-black'
                      : 'bg-cyan-500 hover:bg-cyan-400 text-black'
                  }`}
                >
                  {isExploded ? '⬇ Collapse Layers' : '💥 Explode Layers (Z-Axis)'}
                </button>
                <button
                  onClick={() => resetView(25, -30)}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-2)] border border-[var(--border)] text-xs font-mono"
                  title="Reset Angle"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono">
                <button
                  onClick={() => resetView(0, 0)}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]"
                >
                  Top
                </button>
                <button
                  onClick={() => resetView(85, 0)}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]"
                >
                  Side
                </button>
              </div>
            </div>

            {/* 3D Canvas Box */}
            <div
              className="vp3d w-full h-[440px] rounded-2xl bg-[var(--stage)] border-2 border-[var(--border-2)] flex items-center justify-center relative overflow-hidden shadow-2xl"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            >
              <div className="absolute top-3 left-4 text-[10px] font-mono text-[var(--fg-3)] flex items-center gap-2 z-20">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 dot-pulse" />
                <span>DRAG WITH MOUSE TO ORBIT 360°</span>
              </div>

              {/* The 3D Scene */}
              <div
                className="s3d w-64 h-64"
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {/* 1. Solder Balls (BGA) */}
                <div
                  className="l3d w-60 h-60 rounded-xl p-3 border border-amber-500/30 flex flex-col justify-between"
                  style={{
                    left: 8,
                    top: 8,
                    transform: `translateZ(${zOffsets.bga}px)`,
                    background: 'rgba(15, 23, 42, 0.9)',
                  }}
                >
                  <div className="grid grid-cols-6 gap-2 w-full h-full items-center justify-items-center opacity-90">
                    {Array.from({ length: 36 }).map((_, i) => (
                      <div
                        key={i}
                        className="w-3 h-3 rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-yellow-200 shadow-sm"
                      />
                    ))}
                  </div>
                  <div className="mono text-[9px] font-bold text-amber-400 text-center">
                    1. BGA Solder Balls (Connect to Motherboard)
                  </div>
                </div>

                {/* 2. Package Substrate / Interposer */}
                <div
                  className="l3d w-64 h-64 rounded-2xl border-2 border-emerald-500/60 p-3 shadow-xl flex flex-col justify-between"
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translateZ(${zOffsets.sub}px)`,
                    background: 'linear-gradient(135deg, #064e3b, #022c22)',
                  }}
                >
                  <div className="flex justify-between items-center text-[9px] font-mono text-emerald-400 font-bold">
                    <span>FIBERGLASS SUBSTRATE</span>
                    <span>1,200 PIN TRACES</span>
                  </div>
                  <div className="border border-emerald-500/30 rounded-xl h-36 border-dashed flex items-center justify-center text-[10px] font-mono text-emerald-300/60">
                    Copper RDL Micro-Wiring Breakout
                  </div>
                  <div className="text-[9px] font-mono text-emerald-400 font-bold">
                    2. Package Substrate (Micro-to-Macro Wiring)
                  </div>
                </div>

                {/* 3. The Bare Silicon Die */}
                <div
                  className="l3d w-44 h-44 rounded-xl border-2 border-cyan-400 p-2.5 shadow-2xl flex flex-col justify-between"
                  style={{
                    left: 40,
                    top: 40,
                    transform: `translateZ(${zOffsets.die}px)`,
                    background: 'linear-gradient(135deg, #0f172a, #1e1b4b)',
                  }}
                >
                  <div className="flex justify-between items-center text-[9px] font-mono text-cyan-300 font-bold">
                    <span>SILICON DIE</span>
                    <span>3nm TSMC</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 h-24 my-1">
                    <div className="rounded bg-cyan-500/20 border border-cyan-400/40 p-1 flex flex-col justify-between">
                      <span className="text-[8px] font-mono font-bold text-cyan-300">NPU TENSOR</span>
                      <span className="text-[7px] font-mono text-cyan-200">70 TOPS</span>
                    </div>
                    <div className="rounded bg-blue-500/20 border border-blue-400/40 p-1 flex flex-col justify-between">
                      <span className="text-[8px] font-mono font-bold text-blue-300">CPU CORES</span>
                      <span className="text-[7px] font-mono text-blue-200">ARM / RISC-V</span>
                    </div>
                    <div className="rounded bg-purple-500/20 border border-purple-400/40 p-1 flex flex-col justify-between">
                      <span className="text-[8px] font-mono font-bold text-purple-300">GPU CORE</span>
                      <span className="text-[7px] font-mono text-purple-200">Shaders</span>
                    </div>
                    <div className="rounded bg-amber-500/20 border border-amber-400/40 p-1 flex flex-col justify-between">
                      <span className="text-[8px] font-mono font-bold text-amber-300">SRAM CACHE</span>
                      <span className="text-[7px] font-mono text-amber-200">32MB Unified</span>
                    </div>
                  </div>
                  <div className="text-[9px] font-mono text-cyan-400 font-bold text-center">
                    3. Monolithic Silicon Die (Where Math Happens)
                  </div>
                </div>

                {/* 4. Thermal Interface Material (TIM) */}
                <div
                  className="l3d w-36 h-36 rounded-lg border border-slate-400/40 shadow-md flex items-center justify-center text-center p-2"
                  style={{
                    left: 56,
                    top: 56,
                    transform: `translateZ(${zOffsets.tim}px)`,
                    background: 'rgba(148, 163, 184, 0.4)',
                    backdropFilter: 'blur(3px)',
                  }}
                >
                  <span className="text-[9px] font-mono font-bold text-slate-200">
                    4. Thermal Paste (Heat Transfer)
                  </span>
                </div>

                {/* 5. Integrated Heat Spreader (IHS) Lid */}
                <div
                  className="l3d w-60 h-60 rounded-2xl border-2 border-slate-300 p-3 shadow-2xl flex flex-col justify-between"
                  style={{
                    left: 8,
                    top: 8,
                    transform: `translateZ(${zOffsets.ihs}px)`,
                    background: 'linear-gradient(135deg, rgba(226, 232, 240, 0.85), rgba(148, 163, 184, 0.65))',
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  <div className="flex justify-between items-center text-[9px] font-mono text-slate-900 font-black">
                    <span>CHIPCRAFT</span>
                    <span>AI ACCELERATOR</span>
                  </div>
                  <div className="text-center font-mono font-black text-slate-900 text-xs tracking-widest">
                    ULTRA-NPU 3.0
                  </div>
                  <div className="text-[9px] font-mono text-slate-900 font-bold text-center">
                    5. Nickel-Plated Copper Heat Spreader Lid
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Explanation Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3">
              <div className="font-mono text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4" /> Packaging Stack Decoded
              </div>
              <p className="text-xs text-[var(--fg-2)] leading-relaxed">
                A bare silicon die is as fragile as thin glass — dropping it breaks billions of dollars of engineering. 
                Packaging protects it, conducts heat away, and adapts microscopic pads to motherboard sockets.
              </p>
              
              <div className="space-y-2.5 pt-2 text-[11px] text-[var(--fg-2)]">
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-slate-300">5. Metal Lid (IHS):</strong> Nickel-plated copper spreader absorbs heat bursts and prevents mechanical crushing from your heavy cooler or fan.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-slate-400">4. Thermal Paste (TIM):</strong> Liquid metal or silicone paste that displaces microscopic air pockets between the silicon crystal and copper lid.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-cyan-400">3. Silicon Die:</strong> The actual processor — 80 billion FinFET transistors etched onto sliced monocrystalline silicon wafer.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-emerald-400">2. Substrate:</strong> High-density multilayer organic interposer converting 0.05mm die micro-bumps to 1mm solder balls.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-amber-400">1. BGA Solder Balls:</strong> Hundreds of lead-free solder balls melted onto your motherboard during industrial reflow soldering.
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
