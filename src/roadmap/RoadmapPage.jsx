import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CHAPTERS, CHAPTER_BY_ID } from '../course/curriculum.js';
import { chapterStatus } from '../progress.js';
import FigureMount from '../figures/FigureMount.jsx';
import { hasWebGL, useReducedMotion } from '../figures/kit/hooks.js';
import { MAP_PARTS, PART_BY_ID, ROLES } from './roadmapData.js';
import {
  PRACTICE_FACTOR, TOTAL_HOURS, TOTAL_PROJECT_HOURS, TOTAL_READING_HOURS, partHours, anHourFrom, chapterRange, currentPartIndex, hoursLabel,
  nextChapter,
} from './coursePlan.js';
import { buildSchedule, durationLabel, monthLabel } from './schedule.js';
import StageMotion from './StageMotion.jsx';
import Timeline from './Timeline.jsx';
import './roadmap.css';

const StackScene = lazy(() => import('./StackScene.jsx'));

// The roadmap: the course's eight parts, from a battery to an AI chip and then to how chips are made.
// Diagram-first: a 3D stack of the parts to orient (part 1 at the bottom, "You are here" from saved
// progress), a pace planner, and one card per part with a moving diagram, a real-world example, the
// part's project, kit, and its chapters. The pace and ticked projects are kept in this browser.

const STORE = 'dopant:roadmap:v2';
const DEFAULTS = { hpw: 10, projects: {} };

function useRoadmapState() {
  const [state, setState] = useState(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE)) };
    } catch {
      return DEFAULTS;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch {
      /* storage blocked: the plan just won't be remembered */
    }
  }, [state]);
  return [state, (patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }))];
}

function scrollToPart(id) {
  document.getElementById(`part-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function useInView(ref) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

/* ---------- Hero: the stack of parts ---------- */

function Hero({ hereIndex, next, started, onPick, activeId }) {
  const stageRef = useRef(null);
  const inView = useInView(stageRef);
  const reduced = useReducedMotion();
  const webgl = useMemo(() => hasWebGL(), []);
  const hour = anHourFrom(next?.id);
  const layers = MAP_PARTS.map((p, i) => ({ id: p.id, n: p.n, label: p.short, color: p.color, here: i === hereIndex }));

  return (
    <section className="rm-hero">
      <div className="rm-hero__pitch">
        <p className="rm-kicker">Roadmap</p>
        <h2 className="rm-hero__title">From a battery to an AI chip.</h2>
        <p className="rm-hero__lede">
          Start from a battery, climb to an AI chip, then learn how chips are made. Each part builds on the one
          below it.
        </p>
        <dl className="rm-stats">
          {next && (
            <div className="rm-stats__first">
              <dt>{started ? 'Your next hour' : 'Your first hour'}</dt>
              <dd>{chapterRange(hour).replace(/^c/, 'C')}</dd>
            </div>
          )}
          <div><dt>Chapters</dt><dd>{ALL_CHAPTERS.length}</dd></div>
          <div><dt>In all</dt><dd>{hoursLabel(TOTAL_HOURS)}</dd></div>
        </dl>
        <div className="rm-hero__actions">
          {next && (
            <a className="btn btn--primary btn--big" href={`#/chapter/${next.id}`}>
              {started ? `Continue with chapter ${next.number}` : 'Start chapter 1'}
            </a>
          )}
          <a className="btn btn--big" href="#/roadmap" onClick={(e) => { e.preventDefault(); document.getElementById('rm-pace')?.scrollIntoView({ behavior: 'smooth' }); }}>
            Plan your pace
          </a>
        </div>
      </div>

      <div className="rm-hero__stack">
        <div className="rm-stack3d" ref={stageRef}>
          {webgl ? (
            <Suspense fallback={<p className="fk-loading">Loading the 3D stack…</p>}>
              <StackScene layers={layers} activeId={activeId} onPick={(l) => onPick(l.id)} animate={inView && !reduced} />
            </Suspense>
          ) : null}
        </div>
        <ol className="rm-layers" aria-label="The parts, from part 1 at the bottom of the stack">
          {MAP_PARTS.map((part, i) => (
            <li key={part.id}>
              <button
                type="button"
                className={`rm-layer${part.id === activeId ? ' is-active' : ''}${i === hereIndex ? ' is-here' : ''}`}
                style={{ '--c': part.color }}
                onClick={() => onPick(part.id)}
              >
                <span className="rm-layer__swatch" aria-hidden="true" />
                <span className="rm-layer__name">{part.title}</span>
                <span className="rm-layer__stage">
                  Part {part.n}{i === hereIndex && <strong>, you are here</strong>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Pace ---------- */

function Pace({ state, set, schedule, start, hoursLeft }) {
  const started = hoursLeft < TOTAL_HOURS - 1e-9;
  return (
    <section className="rm-section" id="rm-pace" aria-labelledby="rm-pace-title">
      <h2 id="rm-pace-title" className="rm-h2">Your pace</h2>
      <p className="rm-sub">Pick the hours you have, or drag the orange finish line.</p>

      <div className="rm-pace__controls">
        <div className="rm-readout" aria-live="polite">
          <span className="rm-readout__big num">{state.hpw}</span>
          <span className="rm-readout__unit">hours a week</span>
          <span className="rm-readout__end">
            {hoursLeft > 0 ? `${durationLabel(schedule.totalWeeks)}, finish ${monthLabel(start, schedule.totalWeeks)}` : 'All done'}
          </span>
        </div>
        <div className="rm-presets" role="group" aria-label="Quick pace">
          {[
            [5, 'Weekends'],
            [10, 'Evenings'],
            [20, 'Half-time'],
            [40, 'Full-time'],
          ].map(([h, label]) => (
            <button key={h} type="button" className={`rm-chip${state.hpw === h ? ' is-on' : ''}`} aria-pressed={state.hpw === h} onClick={() => set({ hpw: h })}>
              {label} <span className="num">{h} h</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rm-card rm-card--chart">
        <Timeline
          tracks={MAP_PARTS}
          schedule={schedule}
          hoursPerWeek={state.hpw}
          onHours={(hpw) => set({ hpw })}
          start={start}
          onPick={scrollToPart}
        />
      </div>
      <p className="rm-note">
        {started ? `${hoursLabel(hoursLeft)} left of ${hoursLabel(TOTAL_HOURS)}. ` : `${hoursLabel(TOTAL_HOURS)} in all. `}
        Each chapter counts its reading time ({hoursLabel(TOTAL_READING_HOURS)} in all) times {PRACTICE_FACTOR}: one hour
        of reading to two of exercises, as in a US university credit hour. Each part’s project adds our rough estimate
        of a first attempt ({hoursLabel(TOTAL_PROJECT_HOURS)} in all, from about an hour for the first to 30 h for your
        own CPU).
      </p>
    </section>
  );
}

/* ---------- One part ---------- */

function ChapterList({ part, progress, isAvailable }) {
  const [open, setOpen] = useState(false);
  const LIMIT = 5;
  const ids = part.chapterIds;
  const list = open ? ids : ids.slice(0, LIMIT);
  return (
    <>
      <ol className="rm-chapters">
        {list.map((id) => {
          const ch = CHAPTER_BY_ID[id];
          const available = isAvailable(id);
          const status = available ? chapterStatus(progress[id]) : 'soon';
          const body = (
            <>
              <span className={`rm-dot rm-dot--${status}`} aria-hidden="true" />
              <span className="num rm-chapters__n">{ch.number}</span>
              <span className="rm-chapters__t">{ch.title}</span>
              <span className="sr-only">
                {{ done: ' (done)', progress: ' (in progress)', new: '', soon: ' (coming soon)' }[status]}
              </span>
            </>
          );
          return (
            <li key={id}>
              {available ? <a href={`#/chapter/${id}`}>{body}</a> : <span className="is-soon">{body}</span>}
            </li>
          );
        })}
      </ol>
      {ids.length > LIMIT && (
        <button type="button" className="link-btn" onClick={() => setOpen((o) => !o)}>
          {open ? 'Show fewer' : `Show all ${ids.length} chapters`}
        </button>
      )}
    </>
  );
}

function Ring({ value, color, label }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg className="rm-ring" viewBox="0 0 50 50" role="img" aria-label={label}>
      <circle cx="25" cy="25" r={r} fill="none" stroke="#ecd3a8" strokeWidth="5" />
      <circle
        cx="25" cy="25" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${c * value} ${c}`} transform="rotate(-90 25 25)"
        style={{ transition: 'stroke-dasharray 400ms' }}
      />
      <text x="25" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#2e1f14">{Math.round(value * 100)}%</text>
    </svg>
  );
}

function Part({ part, here, state, set, progress, isAvailable }) {
  const [tryIt, setTryIt] = useState(false);
  // The part's own project comes first, then the extra things to build.
  const builds = [part.project, ...part.build];
  const ticked = state.projects[part.id] ?? {};
  const doneBuilds = builds.filter((_, i) => ticked[i]).length;
  const doneChapters = part.chapterIds.filter((id) => progress[id]?.complete).length;
  const value = (doneBuilds + doneChapters) / (builds.length + part.chapterIds.length);

  const toggle = (i) =>
    set((s) => ({ projects: { ...s.projects, [part.id]: { ...(s.projects[part.id] ?? {}), [i]: !ticked[i] } } }));

  return (
    <section
      id={`part-${part.id}`}
      className={`rm-stage${here ? ' is-here' : ''}`}
      style={{ '--c': part.color }}
      aria-labelledby={`part-${part.id}-title`}
    >
      <span className="rm-stage__pad" aria-hidden="true">{part.n}</span>
      <div className="rm-stage__body">
        <header className="rm-stage__head">
          <div>
            <p className="rm-stage__meta">
              Part {part.n}, {part.chapterIds.length} {part.chapterIds.length === 1 ? 'chapter' : 'chapters'}, {hoursLabel(part.hours)}
              {here && <span className="rm-here">You are here</span>}
            </p>
            <h3 id={`part-${part.id}-title`} className="rm-stage__title">{part.title}</h3>
            <p className="rm-stage__goal">{part.goal}</p>
          </div>
          <Ring value={value} color={part.color} label={`${Math.round(value * 100)}% of this part done`} />
        </header>

        <div className="rm-stage__visuals">
          <figure className="rm-card rm-card--motion">
            <StageMotion kind={part.motion} color={part.color} />
          </figure>
          <aside className="rm-card rm-real">
            <p className="rm-real__tag">In the real world</p>
            <h4>{part.real.title}</h4>
            <p>{part.real.text}</p>
            {part.real.stat && (
              <p className="rm-real__stat">
                <span className="rm-real__big">{part.real.stat.big}</span>
                <span>{part.real.stat.small}</span>
              </p>
            )}
            {(part.shift || part.edge) && (
              <p className="rm-real__shift">
                <strong>{part.shift ? 'Mindset shift: ' : 'Your edge: '}</strong>
                {part.shift ?? part.edge}
              </p>
            )}
          </aside>
        </div>

        <div className="rm-stage__cols">
          <div className="rm-col">
            <h4 className="rm-col__h">Build</h4>
            <ul className="rm-build">
              {builds.map((b, i) => (
                <li key={b} className={i === 0 ? 'rm-build__project' : undefined}>
                  <label>
                    <input type="checkbox" checked={!!ticked[i]} onChange={() => toggle(i)} />
                    <span>{i === 0 ? <><strong>Project:</strong> {b}</> : b}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
          <div className="rm-col">
            <h4 className="rm-col__h">Kit and tools</h4>
            <ul className="rm-kit">
              {part.kit.map((k) => (
                <li key={k.name}>
                  <span className="rm-kit__name">{k.name}</span>
                  {k.note && <span className="rm-kit__note">{k.note}</span>}
                </li>
              ))}
            </ul>
            {part.tools.length > 0 && (
              <p className="rm-tools">
                {part.tools.map((t) => (
                  <span key={t} className="rm-tag">{t}</span>
                ))}
              </p>
            )}
          </div>
          <div className="rm-col">
            <h4 className="rm-col__h">Learn it here</h4>
            <ChapterList part={part} progress={progress} isAvailable={isAvailable} />
          </div>
        </div>

        <p className="rm-milestone">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 18V2m0 1h11l-3 4 3 4H4" /></svg>
          <span><strong>When you finish:</strong> {part.canNow}</span>
        </p>

        <div className="rm-stage__foot">
          <p className="rm-resources">
            <span>Outside Dopant: </span>
            {part.resources.map((r, i) => (
              <span key={r.name}>
                {i > 0 && ', '}
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.name}</a> : <em>{r.name}</em>}
              </span>
            ))}
          </p>
          <button type="button" className="btn btn--small rm-try" aria-expanded={tryIt} onClick={() => setTryIt((o) => !o)}>
            {tryIt ? 'Hide the live drawing' : 'Try a live drawing'}
          </button>
        </div>
        {tryIt && (
          <div className="rm-live">
            <FigureMount figure={part.figure} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- Roles ---------- */

function Roles() {
  return (
    <section className="rm-section" aria-labelledby="rm-roles-title">
      <h2 id="rm-roles-title" className="rm-h2">Where it leads</h2>
      <p className="rm-sub">Jobs the course points to, and the parts each one leans on most.</p>
      <div className="rm-card rm-roles">
        <div className="rm-roles__row rm-roles__row--head" aria-hidden="true">
          <span>Job</span>
          {MAP_PARTS.map((p) => (
            <span key={p.id} className="rm-roles__stage" style={{ color: p.color }} title={p.title}>
              {p.n}
            </span>
          ))}
        </div>
        <ul className="rm-roles__list">
          {ROLES.map((role) => (
            <li key={role.id} className="rm-roles__row">
              <span className="rm-roles__job">
                <strong>{role.title}</strong>
                <small>{role.why}</small>
              </span>
              {MAP_PARTS.map((p) => (
                <span key={p.id} className="rm-roles__stage" aria-hidden="true">
                  <span className={`rm-pip${role.parts.includes(p.id) ? ' is-need' : ''}`} style={{ '--c': p.color }} />
                </span>
              ))}
              <span className="sr-only">
                Leans on {role.parts.map((id) => `part ${PART_BY_ID[id].n}, ${PART_BY_ID[id].title}`).join('; ')}.
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Habit ---------- */

function Habit() {
  const practice = Math.round(((PRACTICE_FACTOR - 1) / PRACTICE_FACTOR) * 100);
  return (
    <section className="rm-section" aria-labelledby="rm-habit-title">
      <h2 id="rm-habit-title" className="rm-h2">Each week</h2>
      <div className="rm-habit">
        <div className="rm-card rm-split" role="img" aria-label={`Spend about ${practice} percent of your time practising and building, and ${100 - practice} percent reading.`}>
          <span className="rm-split__build" style={{ flexBasis: `${practice}%` }}>Practice {practice}%</span>
          <span className="rm-split__read" style={{ flexBasis: `${100 - practice}%` }}>Read {100 - practice}%</span>
        </div>
        <ul className="rm-tips">
          <li><strong>Debug for real.</strong> In hardware you learn most from working out why a circuit fails.</li>
          <li><strong>Publish everything.</strong> Put each project on GitHub with waveforms and a short write-up. A portfolio counts for more than certificates.</li>
          <li><strong>Explain it back.</strong> Write up what you learned as if teaching it.</li>
        </ul>
      </div>
    </section>
  );
}

/* ---------- Page ---------- */

export default function RoadmapPage({ progress, isAvailable }) {
  const [state, set] = useRoadmapState();
  const [picked, setPicked] = useState(null);
  const [start] = useState(() => new Date());

  const isDone = (id) => !!progress[id]?.complete;
  const hereIndex = currentPartIndex(progress, isAvailable);
  const next = nextChapter(progress, isAvailable);
  const started = ALL_CHAPTERS.some((c) => isDone(c.id));

  // The plan covers what is left: each part's unfinished chapters, plus its project until the part is done.
  const left = MAP_PARTS.map((p) => ({ id: p.id, hours: partHours(p, isDone) }));
  const leftKey = left.map((p) => p.hours).join();
  const schedule = useMemo(() => {
    const s = buildSchedule({ stages: left, hoursPerWeek: state.hpw });
    return { ...s, rows: s.rows.map((r, i) => ({ ...r, done: left[i].hours === 0 })) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hpw, leftKey]);

  const pick = (id) => {
    setPicked(id);
    scrollToPart(id);
  };

  return (
    <div className="rm" id="lesson">
      <Hero
        hereIndex={hereIndex}
        next={next}
        started={started}
        onPick={pick}
        activeId={picked}
      />
      <Pace state={state} set={set} schedule={schedule} start={start} hoursLeft={schedule.totalHours} />

      <section className="rm-section rm-section--stages" aria-labelledby="rm-parts-title">
        <h2 id="rm-parts-title" className="rm-h2">The {MAP_PARTS.length} parts</h2>
        <p className="rm-sub">Each one: a diagram, a real example, a project, and the chapters that teach it.</p>
        <div className="rm-trace">
          {MAP_PARTS.map((part, i) => (
            <Part
              key={part.id}
              part={part}
              here={i === hereIndex}
              state={state}
              set={set}
              progress={progress}
              isAvailable={isAvailable}
            />
          ))}
        </div>
      </section>

      <Roles />
      <Habit />
    </div>
  );
}
