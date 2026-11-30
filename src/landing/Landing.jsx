import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CHAPTERS, PARTS, chapterNumber } from '../course/curriculum.js';
import { useAllProgress } from '../progress.js';
import { LAYERS as PACKAGE_LAYERS } from '../three/packageLayers.js';
import { hasWebGL, useReducedMotion } from '../figures/kit/hooks.js';
import { currentPartIndex, nextChapter, partEntry } from '../roadmap/coursePlan.js';
import { PART_BY_ID } from '../roadmap/roadmapData.js';
import ZoomStory from './ZoomStory.jsx';
import './landing.css';
import './landing-map.css';

const HeroChip = lazy(() => import('./HeroChip.jsx'));

// The landing page: a dark hero with the chip package pulling apart as you scroll, a zoom from board
// to transistor, the course's eight parts as a staircase you climb, three principles and a last call.

/** 0 at the top of the page, 1 once the hero has scrolled most of the way out. */
function useHeroProgress(ref) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const h = el.offsetHeight || 1;
      setP(Math.min(1, Math.max(0, window.scrollY / (h * 0.6))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref]);
  return p;
}

function Hero({ startHref, startLabel, chapterCount }) {
  const ref = useRef(null);
  const progress = useHeroProgress(ref);
  const reduced = useReducedMotion();
  const webgl = useMemo(() => hasWebGL(), []);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const named = PACKAGE_LAYERS.find((l) => l.id === (selected ?? hovered));

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  return (
    <section className="lp-hero" ref={ref}>
      <div className="lp-hero__glow" aria-hidden="true" />
      <div className="lp-hero__inner">
        <div className="lp-hero__pitch">
          <p className="lp-eyebrow lp-eyebrow--light">A hardware course from zero</p>
          <h2 className="lp-hero__title">
            Learn hardware <em>by moving it.</em>
          </h2>
          <p className="lp-hero__lede">
            Start from a battery, climb to an AI chip, then learn how chips are made. Drag real circuits, chips and
            boards and watch what changes.
          </p>
          <div className="lp-hero__actions">
            <a className="lp-btn lp-btn--solid" href={startHref}>{startLabel}</a>
            <a className="lp-btn lp-btn--ghost" href="#/roadmap">See the roadmap</a>
          </div>
          <p className="lp-hero__meta">
            <span>{chapterCount} chapters</span>
            <span>Live drawings in every lesson</span>
            <span>Every number sourced</span>
          </p>
        </div>

        <div className="lp-hero__chip">
          {webgl && (
            <Suspense fallback={null}>
              <HeroChip
                explode={0.08 + 0.92 * progress}
                selected={selected}
                hovered={hovered}
                onSelect={setSelected}
                onHover={setHovered}
                reduced={reduced}
              />
            </Suspense>
          )}
          <p className="lp-hero__caption" aria-live="polite">
            {named ? (
              <>
                <strong>{named.name}</strong> {named.role}
              </>
            ) : (
              'Scroll to pull the chip apart. Tap a layer to name it.'
            )}
          </p>
        </div>
      </div>
      <div className="lp-hero__trace" aria-hidden="true">
        <span />
      </div>
    </section>
  );
}

/** The eight parts as stairs that climb left to right, each linking to where the learner would open it. */
function Staircase({ records, isAvailable }) {
  const here = currentPartIndex(records, isAvailable);
  return (
    <section className="lp-section lp-map" aria-labelledby="lp-map-title">
      <div className="lp-section__head">
        <p className="lp-eyebrow">The roadmap</p>
        <h2 id="lp-map-title" className="lp-h2">
          {PARTS.length} parts, <em>one climb.</em>
        </h2>
        <p className="lp-lede">Start from a battery, climb to an AI chip, then learn how chips are made.</p>
      </div>
      <ol className="lp-map__list" style={{ '--n': PARTS.length }}>
        {PARTS.map((part, i) => {
          const entry = partEntry(part, records, isAvailable);
          const count = part.chapters.length;
          return (
            <li key={part.id} style={{ '--i': i, '--c': PART_BY_ID[part.id].color }}>
              <a href={`#/chapter/${entry.id}`} className={`lp-map__step${i === here ? ' is-here' : ''}`}>
                <span className="lp-map__n">{i + 1}</span>
                <span className="lp-map__name">{part.title}</span>
                <span className="lp-map__count">
                  {count} {count === 1 ? 'chapter' : 'chapters'}
                  {i === here && <strong className="lp-map__here">You are here</strong>}
                </span>
                <span className="lp-map__tread" aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ol>
      <a className="lp-arrow-link" href="#/roadmap">Plan your pace on the roadmap</a>
    </section>
  );
}

const PRINCIPLES = [
  ['Touch the drawings', 'Every lesson is built around a diagram you drag, click or pull apart, not a wall of text.'],
  ['One step at a time', 'Each chapter builds only on the ones before it and says exactly what it assumes.'],
  ['Checked facts', 'Numbers come from datasheets, standards and papers, and every chapter lists its sources.'],
];

function Principles() {
  return (
    <section className="lp-section lp-principles" aria-label="How the course works">
      <ol>
        {PRINCIPLES.map(([title, text], i) => (
          <li key={title}>
            <span className="lp-principles__n">{i + 1}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Landing({ completion, isAvailable }) {
  const records = useAllProgress();
  const open = ALL_CHAPTERS.filter((c) => !c.planned);
  const done = open.filter((c) => completion[c.id]).length;
  const next = nextChapter(records, isAvailable) ?? open[0];
  const startHref = `#/chapter/${done ? next.id : open[0].id}`;
  const startLabel = done ? 'Continue learning' : 'Start with chapter 1';

  return (
    <div className="lp" id="lesson">
      <Hero startHref={startHref} startLabel={startLabel} chapterCount={open.length} />
      <ZoomStory isAvailable={isAvailable} />
      <Staircase records={records} isAvailable={isAvailable} />
      <Principles />
      <section className="lp-final">
        <h2 className="lp-final__title">
          Your first circuit is <em>one click away.</em>
        </h2>
        <p>{done ? `You have finished ${done} of ${open.length} chapters. Next: ${next.title}.` : `Chapter 1 maps the whole journey in drawings you can play with. Chapter ${chapterNumber('voltage-current-resistance')} puts a battery, a resistor and an LED in your hands.`}</p>
        <a className="lp-btn lp-btn--solid" href={startHref}>{startLabel}</a>
      </section>
    </div>
  );
}
