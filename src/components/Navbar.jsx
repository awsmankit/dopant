import React from 'react';
import { Sun, Moon, Cpu, CheckCircle2, Search, SlidersHorizontal, BookOpen, ChevronRight } from 'lucide-react';

export default function Navbar({
  theme,
  toggleTheme,
  completedCount,
  totalLevels,
  activeLevel,
  setActiveLevel,
  viewMode,
  setViewMode,
  onOpenSearch,
}) {
  const progressPercent = Math.round((completedCount / totalLevels) * 100);

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--border)] bg-[var(--bg-0)]/80 transition-colors">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        
        {/* Brand with Mono Tag */}
        <div className="flex items-center gap-3 shrink-0">
          <a href="#" className="flex items-center gap-2.5 no-underline group">
            <div className="w-8 h-8 rounded-lg bg-[var(--bg-2)] border border-[var(--border)] flex items-center justify-center text-cyan-400 font-mono font-black text-sm group-hover:border-cyan-500/50 group-hover:scale-105 transition-all">
              ⚡
            </div>
            <div>
              <div className="font-extrabold text-sm tracking-tight text-[var(--fg)] flex items-center gap-1.5">
                <span>ChipCraft</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold uppercase">
                  v2.0
                </span>
              </div>
              <div className="text-[10px] text-[var(--fg-3)] font-mono leading-none hidden sm:block">
                Silicon Architecture Studio
              </div>
            </div>
          </a>
        </div>

        {/* Center: Command Palette Trigger */}
        <div className="flex-1 max-w-sm hidden md:block">
          <button
            onClick={onOpenSearch}
            className="w-full h-8 px-3 rounded-lg bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg-3)] hover:text-[var(--fg-2)] text-xs font-mono flex items-center justify-between transition-all"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span>Search silicon concepts...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-2)] border border-[var(--border)]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Controls: View Mode, Progress, Theme */}
        <div className="flex items-center gap-2">
          {/* Mobile search trigger */}
          <button
            onClick={onOpenSearch}
            className="p-1.5 rounded-lg bg-[var(--bg-1)] md:hidden border border-[var(--border)] text-[var(--fg-3)]"
            title="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Mode Switcher: Studio (1 Level at a time) vs All Stream */}
          <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-1)] border border-[var(--border)] text-xs font-mono">
            <button
              onClick={() => setViewMode('studio')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                viewMode === 'studio'
                  ? 'bg-cyan-500 text-black shadow-sm font-bold'
                  : 'text-[var(--fg-3)] hover:text-[var(--fg)]'
              }`}
              title="Studio Workbench (1 Level at a time)"
            >
              Studio
            </button>
            <button
              onClick={() => setViewMode('stream')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                viewMode === 'stream'
                  ? 'bg-cyan-500 text-black shadow-sm font-bold'
                  : 'text-[var(--fg-3)] hover:text-[var(--fg)]'
              }`}
              title="Full Curriculum Stream"
            >
              Stream
            </button>
          </div>

          {/* Segmented Progress Indicator */}
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--bg-1)] border border-[var(--border)] text-xs font-mono">
            <span className="text-[10px] text-[var(--fg-3)]">DONE</span>
            <span className="font-bold text-emerald-400">{completedCount}/{totalLevels}</span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-1 h-3 rounded-full transition-all ${
                    i < completedCount ? 'bg-emerald-400' : 'bg-[var(--border-2)]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Theme Switcher */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg bg-[var(--bg-1)] hover:bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg)] transition-all flex items-center justify-center text-xs"
            title="Toggle Light/Dark Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-cyan-600" />
            )}
          </button>
        </div>

      </div>
    </header>
  );
}
