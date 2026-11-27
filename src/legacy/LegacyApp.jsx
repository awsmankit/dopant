import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import StudioDock from './components/StudioDock';
import Hero from './components/Hero';
import CommandPalette from './components/CommandPalette';
import Level1_Electricity from './components/Level1_Electricity';
import Level2_Circuits from './components/Level2_Circuits';
import Level3_LogicGates from './components/Level3_LogicGates';
import Level4_Devices from './components/Level4_Devices';
import Level5_ChipAnatomy from './components/Level5_ChipAnatomy';
import Level6_Transistors from './components/Level6_Transistors';
import Level7_FPGA from './components/Level7_FPGA';
import Level8_MetalStack from './components/Level8_MetalStack';
import Level9_AiChips from './components/Level9_AiChips';
import Level10_Tapeout from './components/Level10_Tapeout';
import Roadmap from './components/Roadmap';
import Quiz from './components/Quiz';
import { Cpu, Layers, Compass, Award, ArrowUp, Zap } from 'lucide-react';

export default function App() {
  // Theme state
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('chipcraft_theme');
      return saved || 'dark';
    } catch {
      return 'dark';
    }
  });

  // View Mode: 'studio' (workbench one chapter at a time) or 'stream' (continuous scroll)
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem('chipcraft_view_mode');
      return saved || 'studio';
    } catch {
      return 'studio';
    }
  });

  // Active level in Studio mode (1 to 10)
  const [activeLevel, setActiveLevel] = useState(1);

  // Active section in Studio mode ('level', 'roadmap', 'quiz')
  const [activeSection, setActiveSection] = useState('level');

  // Command palette search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Level Completion Tracking
  const [completedLevels, setCompletedLevels] = useState(() => {
    try {
      const saved = localStorage.getItem('chipcraft_completed_levels');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const totalLevels = 10;
  const completedCount = Object.values(completedLevels).filter(Boolean).length;

  // Apply theme to HTML root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      localStorage.setItem('chipcraft_theme', theme);
    } catch {}
  }, [theme]);

  // Persist view mode
  useEffect(() => {
    try {
      localStorage.setItem('chipcraft_view_mode', viewMode);
    } catch {}
  }, [viewMode]);

  // Persist completed levels
  useEffect(() => {
    try {
      localStorage.setItem('chipcraft_completed_levels', JSON.stringify(completedLevels));
    } catch {}
  }, [completedLevels]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleComplete = (levelNum) => {
    setCompletedLevels((prev) => ({
      ...prev,
      [levelNum]: !prev[levelNum],
    }));
  };

  const handleStartStudio = (levelNum = 1) => {
    setViewMode('studio');
    setActiveSection('level');
    setActiveLevel(levelNum);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectLevelFromSearch = (num) => {
    setActiveSection('level');
    setActiveLevel(num);
    if (viewMode === 'stream') {
      const el = document.getElementById(`level-${num}`);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectSectionFromSearch = (section) => {
    setActiveSection(section);
    if (viewMode === 'stream') {
      const el = document.getElementById(section);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-0)] text-[var(--fg)] flex flex-col selection:bg-cyan-500/20 selection:text-cyan-400">
      {/* Quick Command Palette Modal (Cmd+K) */}
      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectLevel={handleSelectLevelFromSearch}
        onSelectSection={handleSelectSectionFromSearch}
      />

      {/* Modern Minimalist Navigation Bar */}
      <Navbar
        theme={theme}
        toggleTheme={toggleTheme}
        completedCount={completedCount}
        totalLevels={totalLevels}
        activeLevel={activeLevel}
        setActiveLevel={setActiveLevel}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* In Studio Mode: Render the Chapter Dock */}
      {viewMode === 'studio' && (
        <StudioDock
          activeLevel={activeLevel}
          setActiveLevel={setActiveLevel}
          totalLevels={totalLevels}
          isCompleted={!!completedLevels[activeLevel]}
          onToggleComplete={handleToggleComplete}
          activeSection={activeSection}
          setActiveSection={setActiveSection}
        />
      )}

      {/* Hero Header (Visible in Stream Mode or when on Level 1 in Studio) */}
      {viewMode === 'stream' && (
        <Hero
          totalLevels={totalLevels}
          completedCount={completedCount}
          onStartStudio={handleStartStudio}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1">
        {viewMode === 'studio' ? (
          /* ================= STUDIO MODE: ONE CHAPTER AT A TIME ================= */
          <div className="py-6 animate-in fade-in duration-200">
            {activeSection === 'level' && (
              <>
                {activeLevel === 1 && (
                  <Level1_Electricity
                    isCompleted={!!completedLevels[1]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 2 && (
                  <Level2_Circuits
                    isCompleted={!!completedLevels[2]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 3 && (
                  <Level3_LogicGates
                    isCompleted={!!completedLevels[3]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 4 && (
                  <Level4_Devices
                    isCompleted={!!completedLevels[4]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 5 && (
                  <Level5_ChipAnatomy
                    isCompleted={!!completedLevels[5]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 6 && (
                  <Level6_Transistors
                    isCompleted={!!completedLevels[6]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 7 && (
                  <Level7_FPGA
                    isCompleted={!!completedLevels[7]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 8 && (
                  <Level8_MetalStack
                    isCompleted={!!completedLevels[8]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 9 && (
                  <Level9_AiChips
                    isCompleted={!!completedLevels[9]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}
                {activeLevel === 10 && (
                  <Level10_Tapeout
                    isCompleted={!!completedLevels[10]}
                    onToggleComplete={handleToggleComplete}
                  />
                )}

                {/* Bottom Navigation Helper in Studio */}
                <div className="max-w-5xl mx-auto px-4 pt-10 pb-6 flex items-center justify-between border-t border-[var(--border)] mt-8 text-xs font-mono">
                  <button
                    onClick={() => {
                      if (activeLevel > 1) {
                        setActiveLevel(activeLevel - 1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    disabled={activeLevel === 1}
                    className="px-3.5 py-2 rounded-xl bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg)] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  >
                    ← Previous Chapter
                  </button>

                  <div className="text-[var(--fg-3)] hidden sm:block">
                    Press <kbd className="px-1 rounded bg-[var(--bg-2)] border border-[var(--border)]">[</kbd> or <kbd className="px-1 rounded bg-[var(--bg-2)] border border-[var(--border)]">]</kbd> to step chapters
                  </div>

                  <button
                    onClick={() => {
                      if (activeLevel < totalLevels) {
                        setActiveLevel(activeLevel + 1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      } else {
                        setActiveSection('roadmap');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold transition-all shadow-md"
                  >
                    {activeLevel < totalLevels ? 'Next Chapter →' : 'View Career Roadmap →'}
                  </button>
                </div>
              </>
            )}

            {activeSection === 'roadmap' && <Roadmap />}
            {activeSection === 'quiz' && <Quiz />}
          </div>
        ) : (
          /* ================= STREAM MODE: CONTINUOUS SCROLL ================= */
          <div className="space-y-4">
            <Level1_Electricity
              isCompleted={!!completedLevels[1]}
              onToggleComplete={handleToggleComplete}
            />
            <Level2_Circuits
              isCompleted={!!completedLevels[2]}
              onToggleComplete={handleToggleComplete}
            />
            <Level3_LogicGates
              isCompleted={!!completedLevels[3]}
              onToggleComplete={handleToggleComplete}
            />
            <Level4_Devices
              isCompleted={!!completedLevels[4]}
              onToggleComplete={handleToggleComplete}
            />
            <Level5_ChipAnatomy
              isCompleted={!!completedLevels[5]}
              onToggleComplete={handleToggleComplete}
            />
            <Level6_Transistors
              isCompleted={!!completedLevels[6]}
              onToggleComplete={handleToggleComplete}
            />
            <Level7_FPGA
              isCompleted={!!completedLevels[7]}
              onToggleComplete={handleToggleComplete}
            />
            <Level8_MetalStack
              isCompleted={!!completedLevels[8]}
              onToggleComplete={handleToggleComplete}
            />
            <Level9_AiChips
              isCompleted={!!completedLevels[9]}
              onToggleComplete={handleToggleComplete}
            />
            <Level10_Tapeout
              isCompleted={!!completedLevels[10]}
              onToggleComplete={handleToggleComplete}
            />
            <Roadmap />
            <Quiz />
          </div>
        )}
      </main>

      {/* Minimalist Studio Footer */}
      <footer className="py-8 border-t border-[var(--border)] bg-[var(--bg-0)] text-xs text-[var(--fg-3)]">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span className="font-mono text-[var(--fg)] font-bold">CHIPCRAFT.IO</span>
            <span>·</span>
            <span>Minimalist Silicon Design Studio for AI Engineers</span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px]">
            <button
              onClick={() => {
                setActiveSection('level');
                setActiveLevel(1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-cyan-400 transition-colors"
            >
              Lvl 01-10
            </button>
            <button
              onClick={() => {
                setActiveSection('roadmap');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-cyan-400 transition-colors"
            >
              Roadmap
            </button>
            <button
              onClick={() => {
                setActiveSection('quiz');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-cyan-400 transition-colors"
            >
              Assessment
            </button>
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="p-1 rounded bg-[var(--bg-2)] hover:bg-[var(--bg-3)] border border-[var(--border)] text-[var(--fg)]"
              title="Back to Top"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
