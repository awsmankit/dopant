import { useId, useState } from 'react';
import Notebook from './Notebook.jsx';

function Prediction({ step, locked, onLock }) {
  const { prediction } = step;
  const [choice, setChoice] = useState(locked ?? null);
  const groupId = useId();
  const isLocked = locked !== undefined && locked !== null;
  const correct = isLocked && prediction.options[locked].correct;

  return (
    <section className="predict" aria-labelledby={`${groupId}-q`}>
      <h3 className="pad__subhead">Predict first</h3>
      <p id={`${groupId}-q`} className="predict__q">{prediction.question}</p>
      <div className="predict__options" role="radiogroup" aria-labelledby={`${groupId}-q`}>
        {prediction.options.map((opt, i) => {
          const state = isLocked ? (opt.correct ? 'right' : i === locked ? 'wrong' : 'idle') : choice === i ? 'chosen' : 'idle';
          return (
            <label key={i} className={`option option--${state}`}>
              <input
                type="radio"
                name={groupId}
                checked={(isLocked ? locked : choice) === i}
                disabled={isLocked}
                onChange={() => setChoice(i)}
              />
              <span>{opt.text}</span>
            </label>
          );
        })}
      </div>
      {isLocked ? (
        <div className={`verdict verdict--${correct ? 'right' : 'wrong'}`} role="status">
          <strong>{correct ? 'Right.' : 'Not quite.'}</strong> Now try it on the bench and see for yourself.
          {step.prediction.explain}
        </div>
      ) : (
        <button type="button" className="btn" disabled={choice === null} onClick={() => onLock(choice)}>
          Lock in my prediction
        </button>
      )}
    </section>
  );
}

function Challenge({ step, ctx, done, onPass }) {
  const [attempt, setAttempt] = useState(null);
  const [fails, setFails] = useState(0);
  const check = () => {
    const outcome = step.challenge.evaluate(ctx);
    setAttempt({ ...outcome, bench: ctx.bench });
    if (outcome.ok) onPass();
    else setFails((n) => n + 1);
  };
  return (
    <section className="task">
      <button type="button" className="btn btn--primary" onClick={check}>Check my circuit</button>
      {attempt && attempt.bench === ctx.bench && (
        <p className={`verdict verdict--${attempt.ok ? 'right' : 'wrong'}`} role="status">{attempt.message}</p>
      )}
      {fails > 0 && !done && <div className="hint"><strong>Hint.</strong> {step.challenge.hint}</div>}
    </section>
  );
}

export default function Pad({
  chapter,
  stepIndex,
  progress,
  ctx,
  entries,
  onGoto,
  onPredict,
  onPass,
  onClearLog,
  onCompleteChapter,
}) {
  const step = chapter.steps[stepIndex];
  const done = !!progress.done[step.id];
  const predictionLocked = progress.predictions[step.id];
  const needsPrediction = step.prediction && (predictionLocked === undefined || predictionLocked === null);
  const isLast = stepIndex === chapter.steps.length - 1;

  return (
    <article className="pad" aria-labelledby="step-title">
      <nav className="steps" aria-label="Steps in this chapter">
        <ol>
          {chapter.steps.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={`steps__tick${progress.done[s.id] ? ' is-done' : ''}`}
                aria-current={i === stepIndex ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${s.title}${progress.done[s.id] ? ', done' : ''}`}
                onClick={() => onGoto(i)}
              />
            </li>
          ))}
        </ol>
        <span className="steps__count">Step {stepIndex + 1} of {chapter.steps.length}</span>
      </nav>

      <h2 id="step-title" className="pad__title">{step.title}</h2>

      <div className="pad__body">{step.intro}</div>

      {step.prediction && (
        <Prediction key={step.id} step={step} locked={predictionLocked} onLock={(i) => onPredict(step.id, i)} />
      )}

      {step.task && (
        <section className={`task${needsPrediction ? ' task--waiting' : ''}`} aria-live="polite">
          <h3 className="pad__subhead">On the bench</h3>
          <p className="task__line">
            <span className={`check${done ? ' check--done' : ''}`} aria-hidden="true" />
            <span>{step.task.text}</span>
            <span className="sr-only">{done ? '(done)' : '(not done yet)'}</span>
          </p>
        </section>
      )}

      {step.challenge && (
        <Challenge key={step.id} step={step} ctx={ctx} done={done} onPass={() => onPass(step.id)} />
      )}

      {done && step.debrief && <div className="pad__body debrief">{step.debrief}</div>}

      {step.notebook && <Notebook entries={entries} onClear={onClearLog} />}

      <footer className="pad__nav">
        <button type="button" className="btn" onClick={() => onGoto(stepIndex - 1)} disabled={stepIndex === 0}>
          Back
        </button>
        {isLast ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onCompleteChapter}
            disabled={progress.complete}
          >
            {progress.complete ? 'Chapter complete' : 'Mark chapter complete'}
          </button>
        ) : (
          <button type="button" className={`btn${done || (!step.task && !step.challenge) ? ' btn--primary' : ''}`} onClick={() => onGoto(stepIndex + 1)}>
            {done ? 'Next step' : 'Skip to next step'}
          </button>
        )}
      </footer>
    </article>
  );
}
