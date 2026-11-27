import { useEffect, useState } from 'react';

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

let webglSupport = null;
export function hasWebGL() {
  if (webglSupport !== null) return webglSupport;
  try {
    const canvas = document.createElement('canvas');
    webglSupport = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

/**
 * Step-through state for animations: { step, playing, setStep, play, pause, next, prev, reset }.
 * Plays at `intervalMs`; never auto-plays when the user prefers reduced motion.
 */
export function useStepper(count, { intervalMs = 900, loop = false } = {}) {
  const [step, setStepRaw] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const setStep = (s) => setStepRaw(Math.max(0, Math.min(count - 1, s)));

  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => {
      setStepRaw((s) => {
        if (s + 1 < count) return s + 1;
        if (loop) return 0;
        setPlaying(false);
        return s;
      });
    }, intervalMs);
    return () => clearInterval(t);
  }, [playing, count, intervalMs, loop]);

  return {
    step,
    playing,
    reduced,
    setStep,
    play: () => {
      if (step >= count - 1) setStepRaw(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    next: () => setStep(step + 1),
    prev: () => setStep(step - 1),
    reset: () => {
      setPlaying(false);
      setStepRaw(0);
    },
  };
}
