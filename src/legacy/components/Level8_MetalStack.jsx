import React, { useState } from 'react';
import { CheckCircle, RotateCcw, Layers, Info, Zap } from 'lucide-react';

export default function Level8_MetalStack({ isCompleted, onToggleComplete }) {
  const [isExploded, setIsExploded] = useState(false);
  const [rotation, setRotation] = useState({ x: 30, y: -35 });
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

  const resetView = () => {
    setRotation({ x: 30, y: -35 });
  };

  // Z-Axis offsets for layers based on explosion state
  const zOffsets = isExploded
    ? { l0: -140, l1: -55, l2: 25, l3: 110, l4: 210 }
    : { l0: -65, l1: -10, l2: 30, l3: 75, l4: 125 };

  return (
    <section id="level-8" className="py-14 border-b border-[var(--border)] bg-[var(--bg-1)]/30">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-lg shrink-0">
              8
            </div>
            <div>
              <div className="mono text-xs font-bold text-amber-400 uppercase tracking-wider">
                Level 8 · Interconnect Physics
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                The Multi-Layer Silicon Routing Stack (BEOL)
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                Transistors are only 1 nanometer tall on the bottom floor. Above them rises a <strong>15-story skyscraper</strong> of copper wires and vertical elevator plugs (vias) connecting billions of switches together.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(8)}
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
          {/* Left 3D Viewport */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsExploded(!isExploded)}
                  className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all shadow-md ${
                    isExploded
                      ? 'bg-amber-500 hover:bg-amber-400 text-black'
                      : 'bg-purple-600 hover:bg-purple-500 text-white'
                  }`}
                >
                  {isExploded ? '⬇ Collapse Stack' : '💥 Separate Metal Layers (Z-Axis)'}
                </button>
                <button
                  onClick={resetView}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-2)] border border-[var(--border)] text-xs font-mono"
                  title="Reset 3D View"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-xs font-mono text-[var(--fg-3)]">
                Back-End-Of-Line (BEOL)
              </span>
            </div>

            {/* Viewport Canvas */}
            <div
              className="vp3d w-full h-[440px] rounded-2xl bg-[var(--stage)] border-2 border-[var(--border-2)] flex items-center justify-center relative overflow-hidden shadow-2xl"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            >
              <div className="absolute top-3 left-4 text-[10px] font-mono text-[var(--fg-3)] flex items-center gap-2 z-20">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 dot-pulse" />
                <span>3D METAL STACK // DRAG TO ROTATE 360°</span>
              </div>

              {/* 3D Stack Scene */}
              <div
                className="s3d w-64 h-64"
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {/* L0: Silicon Substrate with Transistors */}
                <div
                  className="l3d w-64 h-64 rounded-2xl border border-slate-700/80 p-3 shadow-2xl"
                  style={{
                    transform: `translateZ(${zOffsets.l0}px)`,
                    background: 'linear-gradient(135deg, #0f172a, #1e1b4b)',
                  }}
                >
                  <div className="text-[9px] font-mono font-bold text-slate-300">
                    LAYER 0: SILICON SUBSTRATE (TRANSISTORS)
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 mt-3 opacity-30">
                    {Array.from({ length: 24 }).map((_, i) => (
                      <div key={i} className="h-4 bg-emerald-400/50 rounded-sm" />
                    ))}
                  </div>
                </div>

                {/* Layer 1: Metal 1 (Local cell routing) */}
                <div
                  className="l3d w-56 h-56 rounded-xl border border-cyan-500/50 shadow-xl p-3 flex flex-col justify-around"
                  style={{
                    left: 16,
                    top: 16,
                    transform: `translateZ(${zOffsets.l1}px)`,
                    background: 'rgba(6, 182, 212, 0.15)',
                    backdropFilter: 'blur(2px)',
                  }}
                >
                  <div className="text-[9px] font-mono font-bold text-cyan-400">
                    LAYER 1: METAL 1 (Ultra-Thin Local Wires)
                  </div>
                  <div className="space-y-3">
                    <div className="w-full h-1 bg-cyan-400 rounded-full" />
                    <div className="w-4/5 h-1 bg-cyan-400 rounded-full" />
                    <div className="w-full h-1 bg-cyan-400 rounded-full" />
                  </div>
                </div>

                {/* Vertical Vias between M1 and M2 */}
                <div
                  className="l3d w-2.5 h-2.5 rounded bg-amber-400 shadow-[0_0_8px_#fbbf24]"
                  style={{ left: 60, top: 75, transform: `translateZ(${(zOffsets.l1 + zOffsets.l2) / 2}px)` }}
                />
                <div
                  className="l3d w-2.5 h-2.5 rounded bg-amber-400 shadow-[0_0_8px_#fbbf24]"
                  style={{ left: 160, top: 110, transform: `translateZ(${(zOffsets.l1 + zOffsets.l2) / 2}px)` }}
                />

                {/* Layer 2: Metal 2 (Vertical routing) */}
                <div
                  className="l3d w-56 h-56 rounded-xl border border-blue-500/50 shadow-xl p-3 flex justify-around"
                  style={{
                    left: 16,
                    top: 16,
                    transform: `translateZ(${zOffsets.l2}px)`,
                    background: 'rgba(59, 130, 246, 0.15)',
                    backdropFilter: 'blur(2px)',
                  }}
                >
                  <div className="text-[9px] font-mono font-bold text-blue-400 absolute top-2 left-3">
                    LAYER 2: METAL 2 (Vertical Signals)
                  </div>
                  <div className="flex justify-around w-full h-36 mt-6">
                    <div className="w-1.5 h-full bg-blue-500 rounded-full" />
                    <div className="w-1.5 h-full bg-blue-500 rounded-full" />
                    <div className="w-1.5 h-full bg-blue-500 rounded-full" />
                  </div>
                </div>

                {/* Vertical Vias between M2 and M3 */}
                <div
                  className="l3d w-2.5 h-2.5 rounded bg-amber-400 shadow-[0_0_8px_#fbbf24]"
                  style={{ left: 90, top: 100, transform: `translateZ(${(zOffsets.l2 + zOffsets.l3) / 2}px)` }}
                />

                {/* Layer 3: Metal 3 (Long Horizontal Bus Routing) */}
                <div
                  className="l3d w-56 h-56 rounded-xl border border-purple-500/50 shadow-xl p-3 flex flex-col justify-around"
                  style={{
                    left: 16,
                    top: 16,
                    transform: `translateZ(${zOffsets.l3}px)`,
                    background: 'rgba(168, 85, 247, 0.15)',
                    backdropFilter: 'blur(2px)',
                  }}
                >
                  <div className="text-[9px] font-mono font-bold text-purple-400">
                    LAYER 3: METAL 3 (Long Data Bus)
                  </div>
                  <div className="space-y-4">
                    <div className="w-full h-2 bg-purple-400 rounded-full" />
                    <div className="w-full h-2 bg-purple-400 rounded-full" />
                  </div>
                </div>

                {/* Layer 4: Top Metal (Clock Tree & Power VDD Grid) */}
                <div
                  className="l3d w-64 h-64 rounded-2xl border-2 border-amber-400/80 shadow-2xl p-3 flex flex-col justify-between"
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translateZ(${zOffsets.l4}px)`,
                    background: 'rgba(245, 158, 11, 0.25)',
                    backdropFilter: 'blur(4px)',
                  }}
                >
                  <div className="text-[9px] font-mono font-bold text-amber-300">
                    LAYER 4: TOP THICK METAL (Clock Tree H-Tree & VDD Power Rails)
                  </div>
                  <div className="grid grid-cols-2 gap-4 h-32 my-auto">
                    <div className="w-full h-4 bg-amber-400 rounded-lg shadow-md" />
                    <div className="w-full h-4 bg-amber-400 rounded-lg shadow-md" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Explanation Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3">
              <div className="font-mono text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4" /> Why Not Run All Wires on One Layer?
              </div>
              <p className="text-xs text-[var(--fg-2)] leading-relaxed">
                If you had only 1 layer, wires would cross each other and short-circuit! By alternating horizontal wires (M1, M3) and vertical wires (M2, M4), chips route billions of interconnections without a single collision.
              </p>

              <div className="space-y-2 pt-1 text-[11px] text-[var(--fg-2)]">
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-amber-400">Top Metals (Thickest):</strong> Very low resistance. Used for the Power Grid (VDD/GND) and the global Clock Tree so timing reaches every core at the exact same picosecond.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-purple-400">Intermediate Metals:</strong> Route 128-bit / 256-bit wide data buses between memory controllers and arithmetic units.
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-cyan-400">Lower Metals (M1-M2):</strong> Microscopic local cell connections (e.g., inside an adder or multiplexer).
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]">
                  <strong className="text-amber-300">Vias (Vertical Plugs):</strong> Copper cylinders etched through silicon dioxide to connect upper highway lanes to lower streets.
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-[var(--fg-2)] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <span>
                <strong>Total wire length:</strong> If you unwound all copper wires inside a single modern AI processor, it would stretch for over <strong>50 kilometers</strong>!
              </span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
