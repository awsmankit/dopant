// Figures for "Simulation, testbenches and reading waveforms". Every value they show comes from
// simModel.js, which replays the chapter's testbench for detect1011 and is checked by simModel.test.js.
// WaveView.jsx is the shared waveform viewer.
export const figures = {
  'testbench-structure': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'A testbench wraps the design',
    load: () => import('./TestbenchStructure.jsx'),
  },
  'clock-from-delays': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'A delay makes the clock',
    load: () => import('./ClockDelay.jsx'),
  },
  'simulator-event-regions': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'One clock edge, round by round',
    load: () => import('./EventRounds.jsx'),
  },
  'self-checking-bug-catch': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'Plant a bug and watch the checker',
    load: () => import('./SelfCheck.jsx'),
  },
  'detector-waveform': {
    chapter: 'simulation-testbenches-waveforms',
    title: "Read the detector's waveform",
    load: () => import('./DetectorWaveform.jsx'),
  },
  'debug-waveform-overlap-bug': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'Find the bug from the first mismatch',
    load: () => import('./DebugOverlap.jsx'),
  },
  'simulation-tool-flow': {
    chapter: 'simulation-testbenches-waveforms',
    title: 'Free tools that run this testbench',
    load: () => import('./ToolFlow.jsx'),
  },
};
