// Hooks for BoardView.jsx (kept apart so that file only exports components): whether a board figure
// shows its 3D model or its 2D drawing.
import { useEffect, useState } from 'react';
import { hasWebGL, useReducedMotion } from '../hooks.js';

function useTinyScreen() {
  const q = '(max-width: 359px)';
  const [tiny, setTiny] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setTiny(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return tiny;
}

export function useNarrow() {
  const q = '(max-width: 640px)';
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

/** Whether to show 3D, and the switch: { show3d, webgl, mode, setMode }. */
export function useBoardMode() {
  const reduced = useReducedMotion();
  const tiny = useTinyScreen();
  const webgl = typeof window !== 'undefined' && hasWebGL();
  const [mode, setMode] = useState(null); // null: automatic
  const show3d = webgl && (mode ? mode === '3d' : !reduced && !tiny);
  return { show3d, webgl, mode: show3d ? '3d' : '2d', setMode };
}

