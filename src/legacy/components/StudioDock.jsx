import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle, Compass, Award, Layers } from 'lucide-react';

export default function StudioDock({
  activeLevel,
  setActiveLevel,
  totalLevels,
  isCompleted,
  onToggleComplete,
  activeSection,
  setActiveSection,
}) {
  const levelNames = [
    'Electricity & Ohm\'s Law',
    'Series & Parallel Circuits',
    'Logic Gates & Binary Math',
    'Hardware Device Spectrum',
    'Microchip Packaging Anatomy',
    '3D FinFET Transistor Physics',
    'FPGA Look-Up Tables (LUTs)',
    'BEOL Multi-Layer Metal Stack',
    'AI Accelerators & Systolic Arrays',
    'Silicon Tape-out Process',
  ];

  // Keyboard shortcut listener for fast developer flow
  useEffect(() => {
    const handleKey = (e) => {
      // Don't trigger if user is typing in an input
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

      if (e.key === ']' || e.key === 'ArrowRight') {
        if (activeSection === 'level' && activeLevel < totalLevels) {
          setActiveLevel((prev) => prev + 1);
        } else if (activeSection === 'level' && activeLevel === totalLevels) {
          setActiveSection('roadmap');
        } else if (activeSection === 'roadmap') {
          setActiveSection('quiz');
        }
      } else if (e.key === '[' || e.key === 'ArrowLeft') {
        if (activeSection === 'quiz') {
          setActiveSection('roadmap');
        } else if (activeSection === 'roadmap') {
          setActiveSection('level');
          setActiveLevel(totalLevels);
        } else if (activeSection === 'level' && activeLevel > 1) {
          setActiveLevel((prev) => prev - 1);
        }
      } else if (e.key === ' ' && activeSection === 'level') {
        e.preventDefault();
        onToggleComplete(activeLevel);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeLevel, totalLevels, activeSection, onToggleComplete, setActiveLevel, setActiveSection]);

  return (
    <div className="sticky top-14 z-30 backdrop-blur-md bg-[var(--bg-0)]/90 border-b border-[var(--border)] py-2.5 px-4 transition-colors">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        
        {/* Left: Previous / Next + Active Chapter Name */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                if (activeSection === 'quiz') setActiveSection('roadmap');
                else if (activeSection === 'roadmap') {
                  setActiveSection('level');
                  setActiveLevel(10);
                } else if (activeLevel > 1) {
                  setActiveLevel(activeLevel - 1);
                }
              }}
              disabled={activeSection === 'level' && activeLevel === 1}
              className="p-1.5 rounded-lg bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              title="Previous (Press '[')"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                if (activeSection === 'level' && activeLevel < totalLevels) {
                  setActiveLevel(activeLevel + 1);
                } else if (activeSection === 'level' && activeLevel === totalLevels) {
                  setActiveSection('roadmap');
                } else if (activeSection === 'roadmap') {
                  setActiveSection('quiz');
                }
              }}
              disabled={activeSection === 'quiz'}
              className="p-1.5 rounded-lg bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              title="Next (Press ']')"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Chapter Title Badge */}
          <div className="flex items-center gap-2">
            <span className="mono text-[10px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-bold border border-cyan-500/20">
              {activeSection === 'level'
                ? `CHAPTER ${String(activeLevel).padStart(2, '0')}/10`
                : activeSection === 'roadmap'
                ? 'ROADMAP'
                : 'ASSESSMENT'}
            </span>
            <span className="text-xs font-bold text-[var(--fg)] truncate max-w-[200px] sm:max-w-xs">
              {activeSection === 'level'
                ? levelNames[activeLevel - 1]
                : activeSection === 'roadmap'
                ? '18-Month Career Roadmap'
                : 'Knowledge Assessment'}
            </span>
          </div>
        </div>

        {/* Center: Quick 1-10 level stepper */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full py-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
            const isActive = activeSection === 'level' && activeLevel === num;
            return (
              <button
                key={num}
                onClick={() => {
                  setActiveSection('level');
                  setActiveLevel(num);
                }}
                className={`w-6 h-6 rounded-md font-mono text-[10px] font-bold transition-all flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-cyan-500 text-black shadow-sm font-black'
                    : 'bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]'
                }`}
              >
                {num}
              </button>
            );
          })}

          <div className="w-[1px] h-4 bg-[var(--border)] mx-1" />

          <button
            onClick={() => setActiveSection('roadmap')}
            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold transition-all flex items-center gap-1 shrink-0 ${
              activeSection === 'roadmap'
                ? 'bg-rose-500 text-white font-black'
                : 'bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]'
            }`}
          >
            <Compass className="w-3 h-3" />
            <span>Map</span>
          </button>

          <button
            onClick={() => setActiveSection('quiz')}
            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold transition-all flex items-center gap-1 shrink-0 ${
              activeSection === 'quiz'
                ? 'bg-amber-500 text-black font-black'
                : 'bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg-3)] hover:text-[var(--fg)] border border-[var(--border)]'
            }`}
          >
            <Award className="w-3 h-3" />
            <span>Quiz</span>
          </button>
        </div>

        {/* Right: Mark Chapter Complete Shortcut */}
        {activeSection === 'level' && (
          <button
            onClick={() => onToggleComplete(activeLevel)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all shrink-0 ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                : 'bg-[var(--bg-1)] hover:bg-[var(--bg-2)] text-[var(--fg-2)] border border-[var(--border)]'
            }`}
          >
            <CheckCircle className={`w-3.5 h-3.5 ${isCompleted ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`} />
            <span>{isCompleted ? 'Completed' : 'Mark Done'}</span>
            <kbd className="text-[9px] px-1 rounded bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg-3)] hidden md:inline">
              Space
            </kbd>
          </button>
        )}

      </div>
    </div>
  );
}
