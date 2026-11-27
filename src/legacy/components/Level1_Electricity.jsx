import React, { useState } from 'react';
import { Zap, AlertTriangle, CheckCircle, Info, Activity, Gauge } from 'lucide-react';

export default function Level1_Electricity({ isCompleted, onToggleComplete }) {
  const [voltage, setVoltage] = useState(5.0);
  const [resistance, setResistance] = useState(220);

  // Ohm's Law calculations: I = V / R, P = V * I
  const currentAmps = resistance > 0 ? voltage / resistance : 0;
  const currentMilliAmps = (currentAmps * 1000).toFixed(1);
  const powerMilliWatts = (voltage * currentAmps * 1000).toFixed(1);

  // LED States based on current
  const isBurned = currentAmps > 0.035; // >35mA kills standard 20mA LED
  const isOptimal = currentAmps >= 0.008 && currentAmps <= 0.035;
  const isDim = currentAmps > 0 && currentAmps < 0.008;
  const isOff = voltage === 0;

  // Particle speed in SVG animation
  const animDuration = currentAmps > 0 ? Math.max(0.4, 2.5 - (currentAmps / 0.035) * 2) : 0;

  return (
    <section id="level-1" className="py-10 border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center font-mono font-black text-sm shrink-0">
              01
            </div>
            <div>
              <div className="mono text-[11px] font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
                <span>The Foundation</span>
                <span>·</span>
                <span className="text-[var(--fg-3)]">Physics & Transport</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--fg)] mt-0.5 tracking-tight">
                Electricity & Transport: Voltage, Current, Resistance
              </h2>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(1)}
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

        {/* 3 Core Concepts Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-[var(--bg-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-amber-400">01 // VOLTAGE (V)</span>
              <span className="text-[10px] font-mono text-[var(--fg-3)]">Potential</span>
            </div>
            <div className="text-sm font-bold text-[var(--fg)]">The Electrical Pressure</div>
            <p className="text-xs text-[var(--fg-2)] leading-relaxed">
              Think of water stored in a raised tank. Higher elevation creates higher hydrostatic pressure. 
              USB supplies <strong>5.0V</strong>. Inside a modern 3nm AI accelerator, internal VDD rails drop to just <strong>0.75V</strong> to save energy.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-blue-400">02 // CURRENT (I)</span>
              <span className="text-[10px] font-mono text-[var(--fg-3)]">Flow Rate</span>
            </div>
            <div className="text-sm font-bold text-[var(--fg)]">Electrons Per Second</div>
            <p className="text-xs text-[var(--fg-2)] leading-relaxed">
              How many coulombs of charge pass through a cross-section per second. 
              An LED draws ~20mA. A datacenter GPU server board draws over <strong>700 Amperes</strong> across heavy copper busbars!
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-1)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-emerald-400">03 // RESISTANCE (R)</span>
              <span className="text-[10px] font-mono text-[var(--fg-3)]">Impedance</span>
            </div>
            <div className="text-sm font-bold text-[var(--fg)]">Material Friction</div>
            <p className="text-xs text-[var(--fg-2)] leading-relaxed">
              Friction opposing carrier transport. Measured in Ohms (Ω). 
              A resistor limits current so sensitive semiconductor junctions do not burn out from thermal runaway.
            </p>
          </div>
        </div>

        {/* Interactive Ohm's Law Bench */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <div className="font-bold text-sm text-[var(--fg)] flex items-center gap-2">
                <Gauge className="w-4 h-4 text-cyan-400" />
                <span>Precision DC Circuit Workbench</span>
              </div>
              <div className="text-xs text-[var(--fg-3)] font-mono mt-0.5">
                Constitutive Law: <span className="text-cyan-400 font-bold">I = V ÷ R</span> · <span className="text-purple-400 font-bold">P = V × I</span>
              </div>
            </div>

            <div className="flex items-center gap-3 font-mono text-xs">
              <div className="px-3 py-1 rounded-lg bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg-2)]">
                I = <span className="text-emerald-400 font-bold">{currentMilliAmps} mA</span>
              </div>
              <div className="px-3 py-1 rounded-lg bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg-2)]">
                P = <span className="text-purple-400 font-bold">{powerMilliWatts} mW</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Sliders & Controls */}
            <div className="lg:col-span-5 space-y-5">
              {/* Voltage Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-[var(--fg)] font-bold flex items-center gap-1.5">
                    <span>DC Power Supply (V):</span>
                  </span>
                  <span className="text-amber-400 font-bold text-sm bg-[var(--bg-2)] px-2 py-0.5 rounded border border-[var(--border)]">
                    {voltage.toFixed(1)} V
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  step="0.5"
                  value={voltage}
                  onChange={(e) => setVoltage(parseFloat(e.target.value))}
                  className="w-full h-1.5 rounded-lg bg-[var(--bg-3)] accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[var(--fg-3)] font-mono">
                  <span>0V (GND)</span>
                  <span>1.8V (Core)</span>
                  <span>5.0V (USB)</span>
                  <span>12.0V (Rail)</span>
                </div>
              </div>

              {/* Resistance Slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-[var(--fg)] font-bold flex items-center gap-1.5">
                    <span>Current Limiting Resistor (R):</span>
                  </span>
                  <span className="text-blue-400 font-bold text-sm bg-[var(--bg-2)] px-2 py-0.5 rounded border border-[var(--border)]">
                    {resistance} Ω
                  </span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="1000"
                  step="10"
                  value={resistance}
                  onChange={(e) => setResistance(parseInt(e.target.value))}
                  className="w-full h-1.5 rounded-lg bg-[var(--bg-3)] accent-blue-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[var(--fg-3)] font-mono">
                  <span>20Ω (Shunt)</span>
                  <span>220Ω (Standard)</span>
                  <span>470Ω</span>
                  <span>1kΩ (Weak)</span>
                </div>
              </div>

              {/* Status Banner */}
              {isBurned ? (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                  <div className="leading-relaxed">
                    <strong>Junction Overheat:</strong> Current exceeded 35mA ({currentMilliAmps}mA). The silicon diode melted from Joulean heating (<span className="font-mono">P = I²R</span>).
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs text-[var(--fg-2)] flex items-center justify-between font-mono">
                  <span>STATE:</span>
                  <span className={isOptimal ? 'text-emerald-400 font-bold' : isDim ? 'text-amber-400' : 'text-[var(--fg-3)]'}>
                    {isOptimal ? '✓ OPTIMAL CONDUCTION' : isDim ? '⚠ STARVED (LOW LUMENS)' : 'OFF / ZERO VOLTAGE'}
                  </span>
                </div>
              )}
            </div>

            {/* Visual Schematic Diagram Canvas with SVG animated current */}
            <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 rounded-2xl bg-[var(--stage)] border border-[var(--border-2)] min-h-[290px] relative overflow-hidden">
              <div className="w-full flex items-center justify-between text-[10px] font-mono text-[var(--fg-3)] mb-4">
                <span>SCHEMATIC: CLOSED DC LOOP</span>
                <span>POLARITY: ANODE (+) ➔ CATHODE (-)</span>
              </div>

              {/* Physical Circuit Layout */}
              <div className="flex items-center gap-3 sm:gap-6 z-10 my-2">
                {/* DC Power Source */}
                <div className="p-3 rounded-xl bg-[var(--bg-1)] border border-amber-500/40 text-center shadow-lg font-mono text-xs w-20">
                  <div className="text-[10px] text-amber-400 font-bold">DC SOURCE</div>
                  <div className="text-base font-black text-[var(--fg)] mt-1">{voltage.toFixed(1)}V</div>
                  <div className="text-[9px] text-[var(--fg-3)] mt-0.5">V_SUPPLY</div>
                </div>

                {/* Wire */}
                <div className="w-8 sm:w-12 h-1 bg-[var(--border-2)] relative overflow-hidden">
                  {!isOff && !isBurned && (
                    <div className="absolute inset-0 bg-cyan-400 animate-pulse" />
                  )}
                </div>

                {/* Resistor Component */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-16 h-7 rounded-full bg-[#d97706] border border-[#92400e] flex items-center justify-around px-2 shadow-md">
                    <span className="w-1.5 h-full bg-red-600 rounded-sm" />
                    <span className="w-1.5 h-full bg-red-600 rounded-sm" />
                    <span className="w-1.5 h-full bg-[#92400e] rounded-sm" />
                    <span className="w-1.5 h-full bg-amber-300 rounded-sm" />
                  </div>
                  <span className="text-[10px] font-mono text-blue-400 font-bold">{resistance}Ω</span>
                </div>

                {/* Wire */}
                <div className="w-8 sm:w-12 h-1 bg-[var(--border-2)]" />

                {/* Diode / LED Element */}
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl transition-all duration-300 ${
                      isBurned
                        ? 'bg-rose-950 border-2 border-rose-600 shadow-[0_0_20px_rgba(244,63,94,0.5)]'
                        : isOptimal
                        ? 'bg-emerald-400 border-2 border-emerald-200 shadow-[0_0_35px_rgba(52,211,153,0.8),0_0_60px_rgba(52,211,153,0.3)]'
                        : isDim
                        ? 'bg-emerald-800/80 border border-emerald-600/50 shadow-[0_0_10px_rgba(52,211,153,0.2)]'
                        : 'bg-[var(--bg-2)] border border-[var(--border)]'
                    }`}
                  >
                    {isBurned ? '💥' : isOff ? '⚫' : '💡'}
                  </div>
                  <span className="text-[10px] font-mono text-[var(--fg-3)]">LED DIODE</span>
                </div>
              </div>

              {/* Electron flow explanation */}
              <div className="text-[11px] font-mono text-[var(--fg-3)] mt-5 text-center">
                {isBurned
                  ? '⚡ Open circuit: Fuse blown. Turn down voltage or increase resistance to reset.'
                  : !isOff
                  ? `Electrons circulating at ${currentMilliAmps} mA · Dissipating ${powerMilliWatts} mW heat`
                  : 'Zero electromotive force (0V). Electron drift is static.'}
              </div>
            </div>
          </div>
        </div>

        {/* AI Stack Insight */}
        <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-[var(--fg-2)] flex items-start gap-3">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong className="text-cyan-400">AI Hardware Reality:</strong> In PyTorch, <code className="font-mono bg-[var(--bg-2)] px-1 rounded">y = x @ W</code> looks like zero-cost abstraction. 
            In physical silicon, charging and discharging microscopic capacitor gates consumes dynamic power: 
            <span className="font-mono font-bold text-[var(--fg)] ml-1">P = α · C · V² · f</span>. Because voltage is squared (<span className="font-mono font-bold text-amber-400">V²</span>), cutting voltage from 1.0V to 0.75V cuts dynamic chip power by almost <strong>45%</strong>!
          </div>
        </div>

      </div>
    </section>
  );
}
