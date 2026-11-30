import { useEffect, useRef, useState } from 'react';
import boardPhoto from './assets/zoom-board-gtx780.webp';
import packagePhoto from './assets/zoom-package-vega10.webp';
import diePhoto from './assets/zoom-die-vega10.webp';
import finfetRender from './assets/zoom-finfet-render.webp';

// "Zoom into a chip": four real views (board, package, die, transistors), each one the inside of a spot
// on the one before. Scrolling the steps on the left dives the stage into that spot. The numbers in the
// text are real:
// - Reticle limit 26 mm × 33 mm: the largest field a lithography scanner exposes in one shot.
// - Gate (contacted poly) pitch about 50 nm in 5 nm-class processes (TSMC N5 is reported at 51 nm).
// The photos (credits in docs/asset-credits.md) are of two different GPUs, so the board's chip is not
// the package shown next:
// - Board: NVIDIA GeForce GTX 780, heatsink removed (26.7 cm long). NVIDIA / Raymond Yuen, CC BY 2.0.
// - Package and die: AMD Vega 10 (Radeon RX Vega 64), the die beside two HBM2 stacks on a silicon
//   interposer; die 26.10 × 19.53 mm, etched to the polysilicon layer. Fritzchens Fritz, CC0.
// - Transistors: a still rendered with the materials of the silicon3d figures (realismSiliconKit.js):
//   fins 6 nm wide and 40 nm tall, gates 50 nm apart; fin pitch and gate length typical, not a foundry's.
//
// lens: the centre of the next view on this one, in % of the layer; zoom: how many times larger the
// next view is (the next layer starts at 1/zoom size on the lens and grows to fill the frame while this
// one grows by the same factor, so the two stay locked together); box: the footprint the next view
// covers here, in % of the layer (width, height), outlined while the step is active.

export const STEPS = [
  {
    id: 'board',
    size: 'about 25 cm across',
    title: 'A board',
    text: 'A graphics card. The power stages, memory traces and connector all exist to serve one part in the middle.',
    chapter: 'pcb-design-and-reading',
    lens: [41.1, 47.45],
    zoom: 6.2,
    box: [16.1, 16.1],
  },
  {
    id: 'package',
    size: 'a few centimetres',
    title: 'The package',
    text: 'Lift the lid: the processor die sits beside stacks of memory, all on a sliver of silicon that wires them together.',
    chapter: 'advanced-packaging-chiplets',
    lens: [48.95, 40.15],
    zoom: 1.77,
    box: [56.5, 42.3],
  },
  {
    id: 'die',
    size: 'about 25 mm',
    title: 'The die',
    text: 'One piece of silicon: this one is about 26 × 19 mm, and the biggest AI dies come close to the most a factory can print in one shot (26 × 33 mm). Repeated compute cores, on-chip memory, and interfaces round the edge.',
    chapter: 'physical-design-reading-layouts',
    lens: [30, 38.6],
    zoom: 9,
    box: [11.1, 11.1],
  },
  {
    id: 'transistor',
    size: 'a fraction of a micrometre',
    title: 'Transistors',
    text: 'About 100,000 times closer, the die becomes a grid. Wherever a gate crosses the silicon fins there is a transistor, and the gates are about 50 nm apart.',
    chapter: 'transistor-scaling-devices',
    lens: null,
  },
];

const CREDIT = 'Photos: NVIDIA (CC BY 2.0), Fritzchens Fritz (CC0)';

const FILL = { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' };

/** A photo filling its layer (`contain` keeps all of it). `load={false}` holds the download back. */
function Photo({ src, width, height, load = true, children }) {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {load && (
        <img src={src} width={width} height={height} alt="" loading="lazy" decoding="async" draggable={false} style={{ ...FILL, objectFit: 'contain' }} />
      )}
      {children}
    </div>
  );
}

export function Board({ load }) {
  return <Photo src={boardPhoto} width={1100} height={524} load={load} />;
}

export function Package({ load }) {
  return <Photo src={packagePhoto} width={1000} height={1000} load={load} />;
}

export function Die({ load }) {
  return <Photo src={diePhoto} width={1000} height={748} load={load} />;
}

// Label positions come from projecting the render's 3D points into this 400 × 400 box.
function Tag({ x, y, children, color = '#fbeed6' }) {
  const w = children.length * 7.4 + 14;
  return (
    <g>
      <rect x={x - w / 2} y={y - 11} width={w} height={20} rx={10} fill="rgba(20,26,36,0.82)" />
      <text x={x} y={y + 4} textAnchor="middle" fontSize="12.5" fill={color}>{children}</text>
    </g>
  );
}

export function Transistors({ load }) {
  return (
    <Photo src={finfetRender} width={900} height={900} load={load}>
      <svg viewBox="0 0 400 400" style={FILL} aria-hidden="true">
        <g fontFamily="var(--label)">
          {/* one transistor: the gate crossing a pair of fins */}
          <path d="M162 111 L199 112 L198 179 L158 178 Z" fill="none" stroke="#f0b323" strokeWidth="2.5" strokeLinejoin="round" className="zs-ring" />
          <line x1="180" x2="180" y1="93" y2="111" stroke="#f0b323" strokeWidth="1.5" />
          <Tag x={180} y={84} color="#f0b323">transistor</Tag>
          {/* a bare fin, before the first gate */}
          <line x1="34" x2="38" y1="111" y2="128" stroke="#fbeed6" strokeWidth="1.5" />
          <Tag x={32} y={102}>fin</Tag>
          <Tag x={306} y={30}>gate</Tag>
          {/* gate pitch, centre to centre */}
          <g stroke="#fbeed6" strokeWidth="1.5">
            <line x1="163.7" y1="371.7" x2="226.7" y2="374.6" />
            <line x1="163.7" x2="163.7" y1="363" y2="380" />
            <line x1="226.7" x2="226.7" y1="366" y2="383" />
          </g>
          <Tag x={195} y={389}>≈ 50 nm</Tag>
        </g>
      </svg>
    </Photo>
  );
}

const DRAWINGS = { board: Board, package: Package, die: Die, transistor: Transistors };

// Opacity timing per layer, by zoom direction, so the views cross-fade as one zoom instead of cutting:
// zooming in, the incoming (upper) view fades in as it grows and the one it came from stays opaque
// underneath until it is covered; zooming out, the lower view is back at once and the upper one shrinks
// into its spot and fades.
function layerStyle(i, active, dir) {
  if (i === active) {
    return { transform: 'none', opacity: 1, '--zs-fade': dir > 0 ? '650ms' : '120ms', '--zs-wait': dir > 0 ? '120ms' : '0ms' };
  }
  if (i < active) {
    const { lens: [lx, ly], zoom } = STEPS[i];
    return {
      transformOrigin: `${lx}% ${ly}%`,
      transform: `translate(${50 - lx}%, ${50 - ly}%) scale(${zoom})`,
      opacity: 0,
      '--zs-fade': '300ms',
      '--zs-wait': '760ms',
    };
  }
  const { lens: [lx, ly], zoom } = STEPS[i - 1];
  return {
    transformOrigin: '50% 50%',
    transform: `translate(${lx - 50}%, ${ly - 50}%) scale(${1 / zoom})`,
    opacity: 0,
    '--zs-fade': '600ms',
    '--zs-wait': '280ms',
  };
}

export default function ZoomStory({ isAvailable }) {
  const [{ active, dir }, setView] = useState({ active: 0, dir: 1 });
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined');
  const stepRefs = useRef([]);
  const frameRef = useRef(null);
  const setActive = (i) => setView((v) => (v.active === i ? v : { active: i, dir: i > v.active ? 1 : -1 }));

  // The photos load only once the stage is within a quarter of a screen of the viewport.
  useEffect(() => {
    if (near) return undefined;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '0px 0px 25% 0px' });
    io.observe(frameRef.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number(e.target.dataset.index));
      },
      { rootMargin: '-50% 0px -45% 0px' },
    );
    stepRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="zs" aria-labelledby="zs-title">
      <div className="zs__intro">
        <p className="lp-eyebrow">Zoom in</p>
        <h2 id="zs-title" className="lp-h2">
          From the board in your computer <em>to a single transistor.</em>
        </h2>
      </div>
      <div className="zs__grid">
        <div className="zs__sticky">
        <div className="zs__stage" aria-hidden="true">
          <div className="zs__frame" ref={frameRef}>
            {STEPS.map((step, i) => {
              const Drawing = DRAWINGS[step.id];
              return (
                <div key={step.id} className="zs__layer" style={layerStyle(i, active, dir)}>
                  <Drawing load={near} />
                  {step.lens && i === active && (
                    <span
                      className="zs__lens"
                      style={{ left: `${step.lens[0]}%`, top: `${step.lens[1]}%`, width: `${step.box[0]}%`, height: `${step.box[1]}%` }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="zs__scale">
            <span className="zs__scale-bar" />
            <span>{STEPS[active].size}</span>
          </div>
          <p className="zs__note">Real board, package and die (two different GPUs); transistors rendered</p>
          <p className="zs__credit">{CREDIT}</p>
        </div>

        {/* Small screens: the active step's words ride along under the sticky drawing. */}
        <div className="zs__mobile" aria-live="polite">
          <p className="zs__num">
            <span>{String(active + 1).padStart(2, '0')}</span> {STEPS[active].size}
          </p>
          <h3 className="zs__title">{STEPS[active].title}</h3>
          <p className="zs__text">{STEPS[active].text}</p>
          {isAvailable(STEPS[active].chapter) && (
            <a className="zs__link" href={`#/chapter/${STEPS[active].chapter}`}>
              Learn how it works <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
        </div>

        <ol className="zs__steps">
          {STEPS.map((step, i) => (
            <li
              key={step.id}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              data-index={i}
              className={`zs__step${i === active ? ' is-active' : ''}`}
            >
              <p className="zs__num">
                <span>{String(i + 1).padStart(2, '0')}</span> {step.size}
              </p>
              <h3 className="zs__title">{step.title}</h3>
              <p className="zs__text">{step.text}</p>
              {isAvailable(step.chapter) && (
                <a className="zs__link" href={`#/chapter/${step.chapter}`}>
                  Learn how it works <span aria-hidden="true">→</span>
                </a>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
