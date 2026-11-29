import { useEffect, useRef, useState } from 'react';

// "Zoom into a chip": four drawings (board, package, die, transistors), each one the inside of a spot
// on the one before. Scrolling the steps on the left dives the stage into that spot. The drawings are
// illustrative; the numbers in the text are real:
// - Reticle limit 26 mm × 33 mm: the largest field a lithography scanner exposes in one shot.
// - Gate (contacted poly) pitch about 50 nm in 5 nm-class processes (TSMC N5 is reported at 51 nm).

export const STEPS = [
  {
    id: 'board',
    size: 'about 25 cm across',
    title: 'A board',
    text: 'A graphics card. The power stages, memory traces and connector all exist to serve one part in the middle.',
    chapter: 'pcb-design-and-reading',
    lens: [50, 47],
  },
  {
    id: 'package',
    size: 'a few centimetres',
    title: 'The package',
    text: 'Lift the lid: the processor die sits beside stacks of memory, all on a sliver of silicon that wires them together.',
    chapter: 'advanced-packaging-chiplets',
    lens: [50, 50],
  },
  {
    id: 'die',
    size: 'about 25 mm',
    title: 'The die',
    text: 'One piece of silicon, close to the largest a factory can print in one shot (26 × 33 mm). Repeated compute cores, on-chip memory, and interfaces round the edge.',
    chapter: 'physical-design-reading-layouts',
    lens: [35, 42],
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

const SILVER = '#c9ccd1';
const GREEN = '#1d5c3a';
const TRACE = '#3f8f60';
const GOLD = '#d8b04c';

export function Board() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      <rect x="24" y="70" width="352" height="250" rx="10" fill={GREEN} />
      {/* traces from the package out to memory and power */}
      <g stroke={TRACE} strokeWidth="2" fill="none" opacity="0.9">
        {Array.from({ length: 9 }, (_, i) => <path key={`l${i}`} d={`M150 ${150 + i * 8} H${92 - (i % 3) * 6} V${110 + i * 4}`} />)}
        {Array.from({ length: 9 }, (_, i) => <path key={`r${i}`} d={`M250 ${150 + i * 8} H${308 + (i % 3) * 6} V${110 + i * 4}`} />)}
        {Array.from({ length: 14 }, (_, i) => <path key={`b${i}`} d={`M${158 + i * 6} 238 V${276 + (i % 4) * 4} H${60 + i * 20} V320`} />)}
      </g>
      {/* memory chips */}
      {[[56, 92], [56, 178], [314, 92], [314, 178]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="34" height="44" rx="3" fill="#2b2b2e" />
      ))}
      {/* power stages */}
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i}>
          <rect x={112 + i * 30} y="86" width="18" height="18" rx="2" fill="#3a3a3e" />
          <rect x={114 + i * 30} y="110" width="14" height="10" rx="2" fill="#8f949b" />
        </g>
      ))}
      {/* the package */}
      <rect x="150" y="138" width="100" height="100" rx="6" fill="#2b2b2e" />
      <rect x="162" y="150" width="76" height="76" rx="4" fill={SILVER} />
      <rect x="162" y="150" width="76" height="76" rx="4" fill="url(#zs-sheen)" />
      {/* edge connector */}
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={90 + i * 9} y="320" width="6" height="22" rx="1" fill={GOLD} />
      ))}
      {[[40, 86], [360, 86], [40, 304], [360, 304]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill="#0f2f1e" stroke={GOLD} strokeWidth="1.5" />
      ))}
      <defs>
        <linearGradient id="zs-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.15" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Package() {
  const hbm = [[78, 104], [78, 206], [282, 104], [282, 206]];
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      <rect x="20" y="20" width="360" height="360" rx="10" fill={GREEN} />
      <g stroke={TRACE} strokeWidth="1.4" opacity="0.8">
        {Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * Math.PI * 2;
          return <line key={i} x1={200 + Math.cos(a) * 150} y1={200 + Math.sin(a) * 150} x2={200 + Math.cos(a) * 178} y2={200 + Math.sin(a) * 178} />;
        })}
      </g>
      {/* interposer */}
      <rect x="64" y="90" width="272" height="220" rx="4" fill="#8aa0c0" />
      <rect x="64" y="90" width="272" height="220" rx="4" fill="url(#zs-wafer)" />
      {/* HBM stacks */}
      {hbm.map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="40" height="90" rx="3" fill="#4d5766" />
          {Array.from({ length: 6 }, (_, i) => <line key={i} x1={x + 4} x2={x + 36} y1={y + 12 + i * 13} y2={y + 12 + i * 13} stroke="#6c7b92" />)}
          <text x={x + 20} y={y + 50} textAnchor="middle" fontSize="11" fontWeight="700" fill="#dfe6f0" fontFamily="var(--label)">HBM</text>
        </g>
      ))}
      {/* the processor die */}
      <rect x="132" y="104" width="136" height="192" rx="3" fill="#3d4a5e" />
      <rect x="132" y="104" width="136" height="192" rx="3" fill="url(#zs-wafer)" />
      {Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => (
        <rect key={`${r}${c}`} x={142 + c * 40} y={116 + r * 44} width="34" height="36" rx="2" fill="#56657c" opacity="0.8" />
      )))}
      <defs>
        <linearGradient id="zs-wafer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#c7a6ff" stopOpacity="0.18" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Die() {
  const cores = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) cores.push([84 + c * 40, 84 + r * 58 + (r > 1 ? 52 : 0)]);
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      <rect x="24" y="24" width="352" height="352" rx="4" fill="#2f3a4b" />
      {/* I/O pads round the edge */}
      {Array.from({ length: 30 }, (_, i) => (
        <g key={i} fill="#8f949b">
          <rect x={36 + i * 11.2} y="30" width="6" height="8" />
          <rect x={36 + i * 11.2} y="362" width="6" height="8" />
        </g>
      ))}
      {/* memory interfaces on the left and right edges */}
      {[34, 344].map((x) => (
        <g key={x}>
          <rect x={x} y="60" width="22" height="280" rx="2" fill="#4a3b5c" />
          {Array.from({ length: 14 }, (_, i) => <line key={i} x1={x + 3} x2={x + 19} y1={70 + i * 19} y2={70 + i * 19} stroke="#7d6a8f" strokeWidth="2" />)}
        </g>
      ))}
      {/* compute cores */}
      {cores.map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="34" height="50" rx="2" fill="#41506a" />
          <rect x={x + 4} y={y + 4} width="26" height="18" rx="1" fill="#5d7090" />
          <g stroke="#7f93b3" strokeWidth="1">
            {[0, 1, 2, 3].map((k) => <line key={k} x1={x + 4} x2={x + 30} y1={y + 28 + k * 5} y2={y + 28 + k * 5} />)}
          </g>
        </g>
      ))}
      {/* shared on-chip memory band across the middle */}
      <rect x="84" y="200" width="232" height="44" rx="2" fill="#6c7b92" />
      <g stroke="#8aa0c0" strokeWidth="1.2">
        {Array.from({ length: 46 }, (_, i) => <line key={i} x1={88 + i * 5} x2={88 + i * 5} y1="204" y2="240" />)}
      </g>
    </svg>
  );
}

export function Transistors() {
  const fins = [96, 128, 232, 264];
  const gates = [70, 120, 170, 220, 270, 320];
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      {/* fins */}
      {fins.map((y) => (
        <rect key={y} x="30" y={y} width="340" height="12" rx="2" fill="#8aa0c0" />
      ))}
      {/* gates */}
      {gates.map((x) => (
        <rect key={x} x={x - 9} y="62" width="18" height="276" rx="2" fill="#9a84b0" opacity="0.92" />
      ))}
      {/* contacts between gates, on the fins */}
      {gates.slice(0, -1).map((x) => [112, 248].map((y) => (
        <rect key={`${x}${y}`} x={x + 17} y={y - 10} width="16" height="20" rx="2" fill={GOLD} opacity="0.9" />
      )))}
      {/* one transistor ringed */}
      <rect x="157" y="84" width="26" height="56" rx="6" fill="none" stroke="#f0b323" strokeWidth="2.5" className="zs-ring" />
      {/* gate pitch dimension */}
      <g stroke="#fbeed6" strokeWidth="1.5" fill="#fbeed6" fontFamily="var(--label)">
        <line x1="170" x2="220" y1="360" y2="360" />
        <line x1="170" x2="170" y1="352" y2="368" />
        <line x1="220" x2="220" y1="352" y2="368" />
        <text x="195" y="386" textAnchor="middle" fontSize="13" stroke="none">≈ 50 nm</text>
      </g>
      <g fontFamily="var(--label)" fontSize="12" fill="#fbeed6">
        <text x="30" y="88">fin</text>
        <text x="320" y="48" textAnchor="middle">gate</text>
        <text x="170" y="48" textAnchor="middle" fill="#f0b323">transistor</text>
      </g>
    </svg>
  );
}

const DRAWINGS = { board: Board, package: Package, die: Die, transistor: Transistors };

export default function ZoomStory({ isAvailable }) {
  const [active, setActive] = useState(0);
  const stepRefs = useRef([]);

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
          <div className="zs__frame">
            {STEPS.map((step, i) => {
              const Drawing = DRAWINGS[step.id];
              let style;
              if (i < active) {
                const [lx, ly] = step.lens;
                style = { transformOrigin: `${lx}% ${ly}%`, transform: `translate(${50 - lx}%, ${50 - ly}%) scale(9)`, opacity: 0 };
              } else if (i > active) {
                style = { transform: 'scale(0.12)', opacity: 0 };
              } else {
                style = { transform: 'none', opacity: 1 };
              }
              return (
                <div key={step.id} className="zs__layer" style={style}>
                  <Drawing />
                  {step.lens && i === active && (
                    <span className="zs__lens" style={{ left: `${step.lens[0]}%`, top: `${step.lens[1]}%` }} />
                  )}
                </div>
              );
            })}
          </div>
          <div className="zs__scale">
            <span className="zs__scale-bar" />
            <span>{STEPS[active].size}</span>
          </div>
          <p className="zs__note">Illustrative drawings</p>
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
