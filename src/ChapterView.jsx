import { useEffect, useMemo, useReducer, useState } from 'react';
import Pad from './pad/Pad.jsx';
import Bench from './bench/Bench.jsx';
import { benchReducer, createBench, solveBench, meterReading } from './bench/benchState.js';
import { readProgress, writeProgress } from './progress.js';
import { GlossaryTips } from './reader/Glossary.jsx';

const EMPTY_PROGRESS = { stepIndex: 0, done: {}, predictions: {}, log: [], complete: false };

function loadProgress(chapterId) {
  try {
    const saved = readProgress(chapterId);
    return saved ? { ...EMPTY_PROGRESS, ...saved } : EMPTY_PROGRESS;
  } catch {
    return EMPTY_PROGRESS;
  }
}

export default function ChapterView({ chapter }) {
  const [progress, setProgress] = useState(() => loadProgress(chapter.id));
  const stepIndex = Math.min(progress.stepIndex, chapter.steps.length - 1);
  const step = chapter.steps[stepIndex];

  useEffect(() => {
    try {
      writeProgress(chapter.id, { ...progress, visited: true }, { replace: true });
    } catch {
      /* storage full or blocked: progress just won't persist */
    }
  }, [chapter.id, progress]);

  // Keyed by step, so every step starts from its own fresh bench.
  return (
    <>
      <StepWorkspace
        key={step.id}
        chapter={chapter}
        step={step}
        stepIndex={stepIndex}
        progress={progress}
        setProgress={setProgress}
      />
      <GlossaryTips />
    </>
  );
}

function StepWorkspace({ chapter, step, stepIndex, progress, setProgress }) {
  const [bench, dispatch] = useReducer(benchReducer, step.bench, createBench);
  const result = useMemo(() => solveBench(bench), [bench]);
  const reading = meterReading(bench, result);
  const ctx = { bench, result, reading, log: progress.log };

  // Tasks complete themselves the moment the bench satisfies them.
  const taskMet = !!step.task && !!step.task.check(ctx);
  const alreadyDone = !!progress.done[step.id];
  useEffect(() => {
    if (taskMet && !alreadyDone) {
      setProgress((p) => ({ ...p, done: { ...p.done, [step.id]: true } }));
    }
  }, [taskMet, alreadyDone, step.id, setProgress]);

  const markDone = (id) => setProgress((p) => ({ ...p, done: { ...p.done, [id]: true } }));

  const goto = (i) => {
    if (i < 0 || i >= chapter.steps.length) return;
    setProgress((p) => ({ ...p, stepIndex: i }));
    document.getElementById('lesson')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const record = () => {
    if (reading.value === null) return;
    setProgress((p) => ({
      ...p,
      log: [
        ...p.log,
        {
          id: Date.now() + Math.random(),
          step: step.id,
          supplyVolts: bench.supplyVolts,
          ohms: bench.ohms,
          led: bench.led,
          mode: bench.meter.mode,
          value: reading.value,
          text: reading.text,
          unit: reading.unit,
        },
      ],
    }));
  };

  return (
    <div className="workspace" id="lesson">
      <Pad
        chapter={chapter}
        stepIndex={stepIndex}
        progress={progress}
        ctx={ctx}
        entries={progress.log}
        onGoto={goto}
        onPredict={(id, i) => setProgress((p) => ({ ...p, predictions: { ...p.predictions, [id]: i } }))}
        onPass={markDone}
        onClearLog={() => setProgress((p) => ({ ...p, log: [] }))}
        onCompleteChapter={() => setProgress((p) => ({ ...p, complete: true, done: { ...p.done, [step.id]: true } }))}
      />
      <section className="mat" aria-label="Workbench">
        <Bench
          bench={bench}
          result={result}
          reading={reading}
          dispatch={dispatch}
          canRecord={!!step.record}
          onRecord={record}
        />
      </section>
    </div>
  );
}
