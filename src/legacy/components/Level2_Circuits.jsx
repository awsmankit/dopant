import React, { useState } from 'react';
import { Layers, CheckCircle, ArrowRight, ToggleLeft, ToggleRight, Sparkles } from 'lucide-react';

export default function Level2_Circuits({ isCompleted, onToggleComplete }) {
  const [circuitType, setCircuitType] = useState('series'); // 'series' or 'parallel'
  const [led1On, setLed1On] = useState(true);
  const [led2On, setLed2On] = useState(true);

  // Resistor Color Code Calculator State (4 bands: Band1, Band2, Multiplier, Tolerance)
  const [band1, setBand1] = useState(2); // Red = 2
  const [band2, setBand2] = useState(2); // Red = 2
  const [bandMultiplier, setBandMultiplier] = useState(10); // Brown = x10 (22 x 10 = 220)
  const [bandTolerance, setBandTolerance] = useState('±5%'); // Gold = 5%

  const colorCodes = [
    { name: 'Black', digit: 0, mult: 1, hex: '#18181b' },
    { name: 'Brown', digit: 1, mult: 10, hex: '#92400e' },
    { name: 'Red', digit: 2, mult: 100, hex: '#dc2626' },
    { name: 'Orange', digit: 3, mult: 1000, hex: '#ea580c' },
    { name: 'Yellow', digit: 4, mult: 10000, hex: '#eab308' },
    { name: 'Green', digit: 5, mult: 100000, hex: '#16a34a' },
    { name: 'Blue', digit: 6, mult: 1000000, hex: '#2563eb' },
    { name: 'Violet', digit: 7, mult: 10000000, hex: '#9333ea' },
    { name: 'Gray', digit: 8, mult: 100000000, hex: '#64748b' },
    { name: 'White', digit: 9, mult: 1000000000, hex: '#f8fafc' },
  ];

  const calculatedResistance = (band1 * 10 + band2) * bandMultiplier;

  // Series vs Parallel Behavior:
  // In series: if one is broken/off, current stops for both!
  const seriesActive = led1On && led2On;
  // In parallel: each branch is independent!
  const parallel1Active = led1On;
  const parallel2Active = led2On;

  return (
    <section id="level-2" className="py-14 border-b border-[var(--border)] bg-[var(--bg-1)]/40">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-black text-lg shrink-0">
              2
            </div>
            <div>
              <div className="mono text-xs font-bold text-emerald-400 uppercase tracking-wider">
                Level 2 · Circuit Topology
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                Circuits: Series vs Parallel & Resistor Codes
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                A single wire does nothing until it forms a closed loop (a <em>circuit</em>). 
                Learn how components connect together and how to read the physical color bands on real hardware components.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(2)}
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

        {/* Series vs Parallel Interactive Inspector */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <div className="font-bold text-base text-[var(--fg)]">
                Series vs. Parallel Circuit Comparator
              </div>
              <div className="text-xs text-[var(--fg-3)] mt-0.5">
                Toggle LEDs on and off to see how circuit architecture changes current paths.
              </div>
            </div>

            {/* Switch Mode Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[var(--bg-2)] rounded-xl border border-[var(--border)]">
              <button
                onClick={() => setCircuitType('series')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                  circuitType === 'series'
                    ? 'bg-cyan-500 text-black shadow-sm'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg)]'
                }`}
              >
                Series (Single Loop)
              </button>
              <button
                onClick={() => setCircuitType('parallel')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                  circuitType === 'parallel'
                    ? 'bg-cyan-500 text-black shadow-sm'
                    : 'text-[var(--fg-2)] hover:text-[var(--fg)]'
                }`}
              >
                Parallel (Split Rails)
              </button>
            </div>
          </div>

          {/* Circuit Visualizer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Visual Canvas */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-[var(--stage)] border-2 border-[var(--border-2)] flex flex-col items-center justify-center min-h-[260px] relative">
              <div className="text-xs font-mono text-[var(--fg-3)] absolute top-3 left-4">
                MODE: <span className="text-cyan-400 font-bold uppercase">{circuitType}</span>
              </div>

              {circuitType === 'series' ? (
                /* Series Layout */
                <div className="flex items-center gap-3 sm:gap-6 my-4">
                  {/* Battery */}
                  <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-amber-500/40 text-center font-mono text-xs">
                    <div className="text-amber-400 font-bold">5V DC</div>
                    <div className="text-[10px] text-[var(--fg-3)]">Power</div>
                  </div>

                  <div className={`w-8 h-1 rounded ${seriesActive ? 'bg-cyan-400' : 'bg-[var(--border)]'}`} />

                  {/* Bulb 1 */}
                  <button
                    onClick={() => setLed1On(!led1On)}
                    className={`w-14 h-14 rounded-full flex flex-col items-center justify-center transition-all ${
                      seriesActive
                        ? 'bg-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.7)] text-xl'
                        : 'bg-[var(--bg-3)] border border-[var(--border)] text-sm opacity-50'
                    }`}
                  >
                    {seriesActive ? '💡' : '❌'}
                  </button>

                  <div className={`w-8 h-1 rounded ${seriesActive ? 'bg-cyan-400' : 'bg-[var(--border)]'}`} />

                  {/* Bulb 2 */}
                  <button
                    onClick={() => setLed2On(!led2On)}
                    className={`w-14 h-14 rounded-full flex flex-col items-center justify-center transition-all ${
                      seriesActive
                        ? 'bg-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.7)] text-xl'
                        : 'bg-[var(--bg-3)] border border-[var(--border)] text-sm opacity-50'
                    }`}
                  >
                    {seriesActive ? '💡' : '❌'}
                  </button>

                  <div className={`w-8 h-1 rounded ${seriesActive ? 'bg-cyan-400' : 'bg-[var(--border)]'}`} />
                  <div className="text-xs font-mono text-[var(--fg-3)]">GND</div>
                </div>
              ) : (
                /* Parallel Layout */
                <div className="w-full max-w-sm space-y-4 my-2">
                  <div className="flex items-center justify-between px-2 text-xs font-mono text-cyan-400 font-bold">
                    <span>VDD Rail (+5V)</span>
                    <span>Ground Rail (0V)</span>
                  </div>

                  {/* Branch 1 */}
                  <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[var(--fg)]">Branch 1:</span>
                    <button
                      onClick={() => setLed1On(!led1On)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-2 ${
                        parallel1Active
                          ? 'bg-emerald-500 text-black shadow-md'
                          : 'bg-[var(--bg-3)] text-[var(--fg-3)]'
                      }`}
                    >
                      {parallel1Active ? '💡 ON' : '⚫ OFF'}
                    </button>
                  </div>

                  {/* Branch 2 */}
                  <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[var(--fg)]">Branch 2:</span>
                    <button
                      onClick={() => setLed2On(!led2On)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-2 ${
                        parallel2Active
                          ? 'bg-emerald-500 text-black shadow-md'
                          : 'bg-[var(--bg-3)] text-[var(--fg-3)]'
                      }`}
                    >
                      {parallel2Active ? '💡 ON' : '⚫ OFF'}
                    </button>
                  </div>
                </div>
              )}

              <div className="text-[11px] font-mono text-[var(--fg-2)] mt-3 text-center">
                {circuitType === 'series'
                  ? seriesActive
                    ? '✓ Continuous Loop: Current flows through bulb 1 AND bulb 2.'
                    : '✗ Broken Loop: If either bulb is disconnected, the entire circuit loses power!'
                  : '✓ Independent Branches: Turning one branch off does not affect the other!'}
              </div>
            </div>

            {/* Explanatory Rules */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-2">
                <div className="font-bold text-xs text-cyan-400 uppercase tracking-wider font-mono">
                  Silicon Architecture Rule
                </div>
                <p className="text-xs text-[var(--fg-2)] leading-relaxed">
                  Inside microchips, <strong>billions of transistors are connected in parallel to power rails</strong> so every core gets full voltage (0.8V). 
                  Logic gates internally connect transistors in <em>series</em> to compute AND (both must conduct) or in <em>parallel</em> to compute OR (either conducts).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-2 text-xs">
                <div className="font-bold text-[var(--fg)]">Quick Formulas:</div>
                <div className="font-mono text-[11px] text-[var(--fg-2)] space-y-1">
                  <div><strong>Series Resistance:</strong> R_total = R₁ + R₂</div>
                  <div><strong>Parallel Resistance:</strong> 1/R_total = 1/R₁ + 1/R₂</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Resistor Color Code Calculator */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-5">
          <div className="border-b border-[var(--border)] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-bold text-base text-[var(--fg)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Interactive Tool: 4-Band Resistor Decoder</span>
              </div>
              <div className="text-xs text-[var(--fg-3)] mt-0.5">
                Every physical resistor has 4 colored bands. Click below to decode any resistor in seconds.
              </div>
            </div>
            <div className="font-mono text-sm px-3 py-1 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 font-black">
              {calculatedResistance >= 1000 ? `${(calculatedResistance / 1000).toFixed(1)} kΩ` : `${calculatedResistance} Ω`} {bandTolerance}
            </div>
          </div>

          {/* Interactive Color Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Band 1 */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold text-[var(--fg)]">Band 1 (1st Digit):</label>
              <select
                value={band1}
                onChange={(e) => setBand1(parseInt(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs font-mono text-[var(--fg)] cursor-pointer"
              >
                {colorCodes.slice(1).map((c) => (
                  <option key={c.digit} value={c.digit}>
                    {c.digit} - {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Band 2 */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold text-[var(--fg)]">Band 2 (2nd Digit):</label>
              <select
                value={band2}
                onChange={(e) => setBand2(parseInt(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs font-mono text-[var(--fg)] cursor-pointer"
              >
                {colorCodes.map((c) => (
                  <option key={c.digit} value={c.digit}>
                    {c.digit} - {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Multiplier */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold text-[var(--fg)]">Band 3 (Multiplier):</label>
              <select
                value={bandMultiplier}
                onChange={(e) => setBandMultiplier(parseInt(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs font-mono text-[var(--fg)] cursor-pointer"
              >
                {colorCodes.slice(0, 7).map((c) => (
                  <option key={c.mult} value={c.mult}>
                    ×{c.mult >= 1000 ? `${c.mult / 1000}k` : c.mult} ({c.name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Visual Band Display */}
          <div className="flex items-center justify-center p-6 rounded-2xl bg-[var(--stage)] border border-[var(--border)]">
            <div className="w-56 h-12 rounded-full bg-[#d97706] border-2 border-[#b45309] flex items-center justify-around px-6 relative shadow-lg">
              <div
                className="w-3.5 h-full rounded-sm shadow-md"
                style={{ backgroundColor: colorCodes.find((c) => c.digit === band1)?.hex }}
                title={`Band 1: ${band1}`}
              />
              <div
                className="w-3.5 h-full rounded-sm shadow-md"
                style={{ backgroundColor: colorCodes.find((c) => c.digit === band2)?.hex }}
                title={`Band 2: ${band2}`}
              />
              <div
                className="w-3.5 h-full rounded-sm shadow-md"
                style={{ backgroundColor: colorCodes.find((c) => c.mult === bandMultiplier)?.hex }}
                title={`Multiplier: x${bandMultiplier}`}
              />
              <div className="w-3.5 h-full bg-[#fbbf24] rounded-sm shadow-md" title="Tolerance: Gold (±5%)" />
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
