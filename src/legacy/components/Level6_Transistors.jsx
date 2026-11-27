import React, { useState } from 'react';
import { CheckCircle, Zap, RotateCcw, AlertCircle, Info } from 'lucide-react';

export default function Level6_Transistors({ isCompleted, onToggleComplete }) {
  const [gateOn, setGateOn] = useState(true);
  const [rotation, setRotation] = useState({ x: 25, y: -40 });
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
    setRotation({ x: 25, y: -40 });
  };

  return (
    <section id="level-6" className="py-14 border-b border-[var(--border)] bg-[var(--bg-1)]/30">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black text-lg shrink-0">
              6
            </div>
            <div>
              <div className="mono text-xs font-bold text-rose-400 uppercase tracking-wider">
                Level 6 · Atomic Scale
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                The Transistor: 3D FinFET Gate Physics
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                Every logic gate from Level 3 is made of transistors. A transistor is simply an electrically controlled valve:
                put voltage on the <strong>Gate</strong>, and electrons flow between <strong>Source</strong> and <strong>Drain</strong>.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(6)}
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

        {/* 3D FinFET Interactive Viewport */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Canvas */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setGateOn(!gateOn)}
                  className={`px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all shadow-md ${
                    gateOn
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-black'
                      : 'bg-slate-700 hover:bg-slate-600 text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{gateOn ? '⚡ Gate Voltage: ON (1.0V)' : 'Gate Voltage: OFF (0V)'}</span>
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
                State: <strong className={gateOn ? 'text-emerald-400' : 'text-rose-400'}>{gateOn ? 'CONDUCTING (1)' : 'OFF / DEPLETED (0)'}</strong>
              </span>
            </div>

            {/* 3D Box */}
            <div
              className="vp3d w-full h-[400px] rounded-2xl bg-[var(--stage)] border-2 border-[var(--border-2)] flex items-center justify-center relative overflow-hidden shadow-2xl"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            >
              <div className="absolute top-3 left-4 text-[10px] font-mono text-[var(--fg-3)] flex items-center gap-2 z-20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 dot-pulse" />
                <span>3D FINFET ARCHITECTURE // DRAG TO ROTATE 360°</span>
              </div>

              {/* 3D FinFET Scene */}
              <div
                className="s3d w-72 h-64"
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {/* Silicon Wafer Substrate Base */}
                <div
                  className="l3d w-72 h-60 rounded-2xl border border-slate-700/80 p-3 shadow-xl"
                  style={{
                    transform: 'translateZ(-45px)',
                    background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                  }}
                >
                  <div className="text-[9px] font-mono text-slate-400">P-Type Monocrystalline Silicon Wafer</div>
                </div>

                {/* Source Terminal Block (Left Cube) */}
                <div
                  className="l3d w-20 h-24 rounded-xl border-2 border-amber-500 shadow-xl flex flex-col justify-between p-2"
                  style={{
                    left: 12,
                    top: 68,
                    transform: 'translateZ(10px)',
                    background: 'linear-gradient(135deg, #b45309, #78350f)',
                  }}
                >
                  <span className="text-xs font-mono font-bold text-amber-200">SOURCE</span>
                  <span className="text-[8px] font-mono text-amber-300/80">Electron Reservoir (N+)</span>
                </div>

                {/* Drain Terminal Block (Right Cube) */}
                <div
                  className="l3d w-20 h-24 rounded-xl border-2 border-amber-500 shadow-xl flex flex-col justify-between p-2"
                  style={{
                    right: 12,
                    top: 68,
                    transform: 'translateZ(10px)',
                    background: 'linear-gradient(135deg, #b45309, #78350f)',
                  }}
                >
                  <span className="text-xs font-mono font-bold text-amber-200">DRAIN</span>
                  <span className="text-[8px] font-mono text-amber-300/80">Current Siphon (N+)</span>
                </div>

                {/* The 3D Silicon Fin connecting Source to Drain */}
                <div
                  className={`l3d w-32 h-10 rounded-lg border-2 shadow-xl flex items-center justify-center transition-all duration-300 overflow-hidden ${
                    gateOn
                      ? 'bg-emerald-500 border-emerald-300 shadow-[0_0_25px_rgba(16,185,129,0.5)]'
                      : 'bg-slate-700 border-slate-600'
                  }`}
                  style={{
                    left: 80,
                    top: 96,
                    transform: 'translateZ(20px)',
                  }}
                >
                  <span className="text-[9px] font-mono font-extrabold text-black z-10">
                    {gateOn ? 'CHANNEL: ON' : 'DEPLETED (OFF)'}
                  </span>

                  {/* Flowing electrons when gate is on */}
                  {gateOn && (
                    <div className="absolute inset-0 flex items-center justify-around pointer-events-none">
                      <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_6px_#22d3ee] electron-flow" style={{ animationDelay: '0s' }} />
                      <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_6px_#22d3ee] electron-flow" style={{ animationDelay: '0.3s' }} />
                      <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_6px_#22d3ee] electron-flow" style={{ animationDelay: '0.6s' }} />
                    </div>
                  )}
                </div>

                {/* Thin Gate Oxide (Insulating Dielectric) */}
                <div
                  className="l3d w-14 h-24 rounded-lg border border-dashed border-amber-300/40"
                  style={{
                    left: 116,
                    top: 76,
                    transform: 'translateZ(32px)',
                    background: 'rgba(251, 191, 36, 0.1)',
                  }}
                >
                  <div className="text-[6px] font-mono text-amber-300 p-0.5 text-center">SiO₂ / HfO₂</div>
                </div>

                {/* The 3D Metal Gate Wrapping Around 3 Sides of the Fin */}
                <div
                  className={`l3d w-12 h-32 rounded-2xl border-2 shadow-2xl flex flex-col justify-between p-1.5 transition-all duration-300 ${
                    gateOn
                      ? 'border-cyan-400 bg-gradient-to-b from-cyan-500/90 to-blue-600/90 shadow-[0_0_30px_rgba(34,211,238,0.4)]'
                      : 'border-slate-600 bg-gradient-to-b from-slate-700/80 to-slate-800/80'
                  }`}
                  style={{
                    left: 120,
                    top: 60,
                    transform: 'translateZ(45px)',
                  }}
                >
                  <span className="text-[8px] font-mono font-black text-white text-center">METAL GATE</span>
                  <span className="text-[8px] font-mono font-bold text-center text-cyan-200">
                    {gateOn ? '1.0V' : '0.0V'}
                  </span>
                </div>
              </div>

              {/* Status Footer Readout */}
              <div className="absolute bottom-3 left-4 text-xs font-mono flex items-center gap-2">
                <span className="text-[var(--fg-3)]">PHYSICAL STATE:</span>
                <span className={`font-bold ${gateOn ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {gateOn
                    ? 'Electric field pulls inverted electron channel ➔ Current flows freely (Logic 1)'
                    : 'Zero electric field ➔ Barrier blocks electrons ➔ Zero current (Logic 0)'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Explanation Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-3">
              <div className="font-mono text-xs font-bold text-rose-400 uppercase tracking-wider">
                Why Did Chips Go 3D? (FinFET & GAAFET)
              </div>
              <p className="text-xs text-[var(--fg-2)] leading-relaxed">
                Until 2011, transistors were flat 2D planes. As chips shrank below <strong>20 nanometers</strong>, the distance between Source and Drain became so microscopic that electrons began tunneling across on their own — even with the gate turned OFF!
              </p>
              <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs text-[var(--fg-2)] leading-relaxed">
                <strong className="text-cyan-400">The FinFET Breakthrough:</strong> Instead of a flat channel, engineers extruded the silicon into a vertical 3D <strong>"fin"</strong> (like a shark fin). The gate wraps around <strong className="text-emerald-400">three sides</strong> of the channel, giving it massive electrostatic grip and stopping leakage cold!
              </div>

              <div className="space-y-1.5 text-[11px] text-[var(--fg-3)]">
                <div>• <strong>Source:</strong> Emits charge carriers into the silicon</div>
                <div>• <strong>Drain:</strong> Collects carriers when channel conducts</div>
                <div>• <strong>Gate:</strong> Voltage terminal that induces the conductive channel</div>
                <div>• <strong>Next Gen (GAAFET):</strong> Gate All Around — 4-sided nanosheets used in 2nm TSMC</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-[var(--fg-2)] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                <strong>Scale check:</strong> A single Apple M4 Max die contains <strong>135,000,000,000</strong> of these 3D FinFET switches, each toggling up to 4.4 billion times every single second!
              </span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
