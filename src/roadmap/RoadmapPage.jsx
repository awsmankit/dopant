import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTER_BY_ID } from '../course/curriculum.js';
import { chapterStatus } from '../progress.js';
import FigureMount from '../figures/FigureMount.jsx';
import { hasWebGL, useReducedMotion } from '../figures/kit/hooks.js';
import { ALL_TRACKS, BRANCH, LAYERS, ROLES, STAGES, TRACK_BY_ID, mid } from './roadmapData.js';
import { buildSchedule, durationLabel, monthLabel, WEEKS_PER_MONTH } from './schedule.js';
import StageMotion from './StageMotion.jsx';
import Timeline from './Timeline.jsx';
import './roadmap.css';

const StackScene = lazy(() => import('./StackScene.jsx'));

// The roadmap: seven stages from software and AI down the stack to chip design, with a robotics branch.
// Diagram-first: a 3D stack to orient, a timeline to plan, and one card per stage with a moving
// diagram, a real-world example, projects to build, kit, and the chapters that teach it.
// The learner's pace, role, branch choice and ticked projects are kept in this browser.

const STORE = 'dopant:roadmap:v1';
const DEFAULTS = { hpw: 10, role: 'all', branch: false, projects: {} };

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

function scrollToStage(id) {
  document.getElementById(`stage-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

/* ---------- Hero: the stack ---------- */

function Hero({ months, chapterCount, onPick, activeLayer }) {
  const stageRef = useRef(null);
  const inView = useInView(stageRef);
  const reduced = useReducedMotion();
  const webgl = useMemo(() => hasWebGL(), []);

  return (
    <section className="rm-hero">
      <div className="rm-hero__pitch">
        <p className="rm-kicker">Roadmap</p>
        <h2 className="rm-hero__title">From software to silicon.</h2>
        <p className="rm-hero__lede">
          You already know the top of the stack. This plan takes you down it, one layer at a time, until you can design
          the chip underneath.
        </p>
        <dl className="rm-stats">
          <div><dt>Stages</dt><dd>7 <small>+ robotics</small></dd></div>
          <div><dt>At your pace</dt><dd>{months}</dd></div>
          <div><dt>Chapters</dt><dd>{chapterCount}</dd></div>
        </dl>
        <div className="rm-hero__actions">
          <a className="btn btn--primary btn--big" href="#/roadmap" onClick={(e) => { e.preventDefault(); document.getElementById('rm-pace')?.scrollIntoView({ behavior: 'smooth' }); }}>
            Plan your pace
          </a>
          <a className="btn btn--big" href="#/roadmap" onClick={(e) => { e.preventDefault(); scrollToStage('overview'); }}>
            Start at stage 0
          </a>
        </div>
      </div>

      <div className="rm-hero__stack">
        <div className="rm-stack3d" ref={stageRef}>
          {webgl ? (
            <Suspense fallback={<p className="fk-loading">Loading the 3D stack…</p>}>
              <StackScene layers={LAYERS} activeId={activeLayer} onPick={onPick} animate={inView && !reduced} />
            </Suspense>
          ) : null}
        </div>
        <ol className="rm-layers" aria-label="Layers of the stack, top to bottom">
          {LAYERS.map((layer) => {
            const track = layer.stage && TRACK_BY_ID[layer.stage];
            return (
              <li key={layer.id}>
                <button
                  type="button"
                  className={`rm-layer${layer.id === activeLayer ? ' is-active' : ''}`}
                  style={{ '--c': track ? track.color : '#3a2415' }}
                  onClick={() => onPick(layer)}
                >
                  <span className="rm-layer__swatch" aria-hidden="true" />
                  <span className="rm-layer__name">{layer.label}</span>
                  <span className="rm-layer__stage">{track ? `Stage ${track.n}` : 'You are here'}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Pace: role, branch and timeline ---------- */

function Pace({ state, set, schedule, skipped, start }) {
  const role = ROLES.find((r) => r.id === state.role);
  return (
    <section className="rm-section" id="rm-pace" aria-labelledby="rm-pace-title">
      <h2 id="rm-pace-title" className="rm-h2">Your pace</h2>
      <p className="rm-sub">Drag the orange finish line. Earlier needs more hours a week.</p>

      <div className="rm-pace__controls">
        <div className="rm-readout" aria-live="polite">
          <span className="rm-readout__big num">{state.hpw}</span>
          <span className="rm-readout__unit">hours a week</span>
          <span className="rm-readout__end">
            {durationLabel(schedule.totalWeeks)} · finish {monthLabel(start, schedule.totalWeeks)}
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

      <div className="rm-pace__controls">
        <label className="rm-select">
          <span>Aiming for</span>
          <select value={state.role} onChange={(e) => set({ role: e.target.value })}>
            <option value="all">Everything: the full path</option>
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </select>
        </label>
        <label className={`rm-toggle${state.role === 'robotics' ? ' is-locked' : ''}`}>
          <input
            type="checkbox"
            checked={state.role === 'robotics' || state.branch}
            disabled={state.role === 'robotics'}
            onChange={(e) => set({ branch: e.target.checked })}
          />
          <span>Add the robotics branch {state.role === 'robotics' ? '(part of this role)' : '(¼ of your hours, from stage 3)'}</span>
        </label>
      </div>

      <div className="rm-card rm-card--chart">
        <Timeline
          tracks={ALL_TRACKS}
          schedule={schedule}
          skipped={skipped}
          hoursPerWeek={state.hpw}
          onHours={(hpw) => set({ hpw })}
          start={start}
          onPick={scrollToStage}
        />
      </div>
      <p className="rm-note">
        {role ? `${role.title}: ` : ''}
        about {Math.round(schedule.totalHours)} hours of focused study and building. Estimates for someone who already
        writes software; leave room for weeks off.
      </p>
    </section>
  );
}

/* ---------- One stage ---------- */

function ChapterList({ ids, progress, isAvailable }) {
  const [open, setOpen] = useState(false);
  const LIMIT = 5;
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

function Stage({ track, row, skippedFor, state, set, progress, isAvailable }) {
  const [tryIt, setTryIt] = useState(false);
  const ticked = state.projects[track.id] ?? {};
  const doneProjects = track.build.filter((_, i) => ticked[i]).length;
  const doneChapters = track.chapters.filter((id) => progress[id]?.complete).length;
  const value = (doneProjects + doneChapters) / (track.build.length + track.chapters.length);
  const isBranch = track.id === BRANCH.id;

  const toggle = (i) =>
    set((s) => ({ projects: { ...s.projects, [track.id]: { ...(s.projects[track.id] ?? {}), [i]: !ticked[i] } } }));

  return (
    <section
      id={`stage-${track.id}`}
      className={`rm-stage${skippedFor ? ' is-skipped' : ''}${isBranch ? ' rm-stage--branch' : ''}`}
      style={{ '--c': track.color }}
      aria-labelledby={`stage-${track.id}-title`}
    >
      <span className="rm-stage__pad" aria-hidden="true">{track.n}</span>
      <div className="rm-stage__body">
        <header className="rm-stage__head">
          <div>
            <p className="rm-stage__meta">
              {isBranch ? 'Optional branch · ' : `Stage ${track.n} · `}
              {track.hours[0]}–{track.hours[1]} hours
              {row && ` · weeks ${Math.floor(row.start) + 1}–${Math.max(Math.floor(row.start) + 1, Math.ceil(row.end))} at your pace`}
              {skippedFor && ` · not needed for ${skippedFor}`}
            </p>
            <h3 id={`stage-${track.id}-title`} className="rm-stage__title">{track.title}</h3>
            <p className="rm-stage__goal">{track.goal}</p>
          </div>
          <Ring value={value} color={track.color} label={`${Math.round(value * 100)}% of this stage done`} />
        </header>

        <div className="rm-stage__visuals">
          <figure className="rm-card rm-card--motion">
            <StageMotion kind={track.motion} color={track.color} />
          </figure>
          <aside className="rm-card rm-real">
            <p className="rm-real__tag">In the real world</p>
            <h4>{track.real.title}</h4>
            <p>{track.real.text}</p>
            {track.real.stat && (
              <p className="rm-real__stat">
                <span className="rm-real__big">{track.real.stat.big}</span>
                <span>{track.real.stat.small}</span>
              </p>
            )}
            {(track.shift || track.edge) && (
              <p className="rm-real__shift">
                <strong>{track.shift ? 'Mindset shift: ' : 'Your edge: '}</strong>
                {track.shift ?? track.edge}
              </p>
            )}
          </aside>
        </div>

        <div className="rm-stage__cols">
          <div className="rm-col">
            <h4 className="rm-col__h">Build</h4>
            <ul className="rm-build">
              {track.build.map((b, i) => (
                <li key={b}>
                  <label>
                    <input type="checkbox" checked={!!ticked[i]} onChange={() => toggle(i)} />
                    <span>{b}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
          <div className="rm-col">
            <h4 className="rm-col__h">Kit and tools</h4>
            <ul className="rm-kit">
              {track.kit.map((k) => (
                <li key={k.name}>
                  <span className="rm-kit__name">{k.name}</span>
                  {k.note && <span className="rm-kit__note">{k.note}</span>}
                </li>
              ))}
            </ul>
            <p className="rm-tools">
              {track.tools.map((t) => (
                <span key={t} className="rm-tag">{t}</span>
              ))}
            </p>
          </div>
          <div className="rm-col">
            <h4 className="rm-col__h">Learn it here</h4>
            <ChapterList ids={track.chapters} progress={progress} isAvailable={isAvailable} />
          </div>
        </div>

        <p className="rm-milestone">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 18V2m0 1h11l-3 4 3 4H4" /></svg>
          <span><strong>Milestone:</strong> {track.milestone}</span>
        </p>

        <div className="rm-stage__foot">
          <p className="rm-resources">
            <span>Outside Dopant: </span>
            {track.resources.map((r, i) => (
              <span key={r.name}>
                {i > 0 && ' · '}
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
            <FigureMount figure={track.figure} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- Roles ---------- */

function Roles({ state, set, hoursPerWeek }) {
  return (
    <section className="rm-section" aria-labelledby="rm-roles-title">
      <h2 id="rm-roles-title" className="rm-h2">Where it leads</h2>
      <p className="rm-sub">Jobs you can reach, easiest first for someone from software. Pick one to plan for it.</p>
      <div className="rm-card rm-roles">
        <div className="rm-roles__row rm-roles__row--head" aria-hidden="true">
          <span>Job</span>
          {ALL_TRACKS.map((t) => (
            <span key={t.id} className="rm-roles__stage" style={{ color: t.color }} title={t.title}>
              {t.n}
            </span>
          ))}
          <span className="rm-roles__time">Ready in</span>
        </div>
        <ul className="rm-roles__list">
          {ROLES.map((role) => {
            const hours = role.stages.reduce((sum, id) => sum + mid(TRACK_BY_ID[id].hours), 0);
            const months = Math.round(hours / hoursPerWeek / WEEKS_PER_MONTH);
            const on = state.role === role.id;
            const stageList = role.stages.map((id) => TRACK_BY_ID[id].n).join(', ');
            return (
              <li key={role.id}>
                <button
                  type="button"
                  className={`rm-roles__row${on ? ' is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() => {
                    set({ role: on ? 'all' : role.id });
                    document.getElementById('rm-pace')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <span className="rm-roles__job">
                    <strong>{role.title}</strong>
                    <small>{role.why}</small>
                  </span>
                  {ALL_TRACKS.map((t) => (
                    <span key={t.id} className="rm-roles__stage" aria-hidden="true">
                      <span className={`rm-pip${role.stages.includes(t.id) ? ' is-need' : ''}`} style={{ '--c': t.color }} />
                    </span>
                  ))}
                  <span className="rm-roles__time num">{months} mo</span>
                  <span className="sr-only">. Needs stages {stageList}. Ready in about {months} months.</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="rm-note">“Ready in” is at your current pace of {hoursPerWeek} hours a week. Physical design usually also wants an electrical engineering degree.</p>
    </section>
  );
}

/* ---------- Habit ---------- */

function Habit() {
  return (
    <section className="rm-section" aria-labelledby="rm-habit-title">
      <h2 id="rm-habit-title" className="rm-h2">Each week</h2>
      <div className="rm-habit">
        <div className="rm-card rm-split" role="img" aria-label="Spend about 60 percent of your time building and 40 percent reading.">
          <span className="rm-split__build" style={{ flexBasis: '60%' }}>Build 60%</span>
          <span className="rm-split__read" style={{ flexBasis: '40%' }}>Read 40%</span>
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
  const [activeLayer, setActiveLayer] = useState(null);
  const [start] = useState(() => new Date());

  const role = ROLES.find((r) => r.id === state.role) ?? null;
  const branchOn = state.branch || state.role === 'robotics';
  const needed = (id) => !role || role.stages.includes(id);

  const schedule = useMemo(() => {
    const stages = STAGES.filter((s) => needed(s.id)).map((s) => ({ id: s.id, hours: mid(s.hours) }));
    const branch = branchOn ? { id: BRANCH.id, hours: mid(BRANCH.hours), from: BRANCH.from, share: BRANCH.share } : null;
    // For the robotics role the branch is a main stage, not a side branch.
    if (role?.id === 'robotics') return buildSchedule({ stages: [...stages, { id: BRANCH.id, hours: mid(BRANCH.hours) }], hoursPerWeek: state.hpw });
    return buildSchedule({ stages, hoursPerWeek: state.hpw, branch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hpw, state.role, branchOn]);

  const skipped = new Set(ALL_TRACKS.filter((t) => (t.id === BRANCH.id ? false : !needed(t.id))).map((t) => t.id));
  const rowById = Object.fromEntries(schedule.rows.map((r) => [r.id, r]));
  const chapterCount = new Set(ALL_TRACKS.flatMap((t) => t.chapters)).size;

  const pickLayer = (layer) => {
    setActiveLayer(layer.id);
    if (layer.stage) scrollToStage(layer.stage);
    else document.getElementById('rm-pace')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="rm" id="lesson">
      <Hero months={durationLabel(schedule.totalWeeks).replace('about ', '~')} chapterCount={chapterCount} onPick={pickLayer} activeLayer={activeLayer} />
      <Pace state={state} set={set} schedule={schedule} skipped={skipped} start={start} />

      <section className="rm-section rm-section--stages" aria-label="The stages">
        <h2 className="rm-h2">The stages</h2>
        <p className="rm-sub">Each one: a diagram, a real example, things to build, and the chapters that teach it.</p>
        <div className="rm-trace">
          {STAGES.map((track) => (
            <Stage
              key={track.id}
              track={track}
              row={rowById[track.id]}
              skippedFor={!needed(track.id) ? role.title : null}
              state={state}
              set={set}
              progress={progress}
              isAvailable={isAvailable}
            />
          ))}
          <Stage
            track={BRANCH}
            row={rowById[BRANCH.id]}
            skippedFor={null}
            state={state}
            set={set}
            progress={progress}
            isAvailable={isAvailable}
          />
        </div>
      </section>

      <Roles state={state} set={set} hoursPerWeek={state.hpw} />
      <Habit />
    </div>
  );
}
