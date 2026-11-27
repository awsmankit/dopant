import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion, useStepper } from '../kit/hooks.js';
import { materials, ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { G, STEPS, profile, progressFromY, handleY, copperOnField } from './damasceneModel.js';

const C = {
  below: '#b9ab95',
  diel: '#efe2c8',
  dielEdge: '#c9b48e',
  resist: '#b5477a',
  barrier: '#3a2f2a',
  copper: materials.copper.color,
  copperHi: '#e09a62',
  pad: '#5d6b7a',
  cap: '#7f93ad',
  air: ui.paper,
};
const TB = G.dielTop + G.trenchDepth;

function Section({ s, labels = true, small = false, big = false }) {
  const fs = small ? 0 : big ? 26 : 15;
  const X0 = G.trenchX0;
  const X1 = G.trenchX1;
  const cu = s.copperTop;
  return (
    <g>
      {/* layer below and the dielectric with its trench */}
      <rect x={0} y={G.belowTop} width={G.width} height={44} fill={C.below} />
      {s.dielTop < G.belowTop && <rect x={0} y={s.dielTop} width={G.width} height={G.belowTop - s.dielTop} fill={C.diel} stroke={C.dielEdge} />}
      {s.trenchDepth > 0 && <rect x={X0} y={G.dielTop - 0.5} width={X1 - X0} height={s.trenchDepth + 0.5} fill={C.air} />}
      {/* copper: in the trench, plus a blanket over the field when overfilled */}
      {cu !== null && (
        <>
          <rect x={X0} y={Math.max(cu, G.dielTop)} width={X1 - X0} height={TB - Math.max(cu, G.dielTop)} fill={C.copper} />
          {cu < G.dielTop && <rect x={0} y={cu} width={G.width} height={G.dielTop - cu} fill={C.copper} />}
          <line x1={cu < G.dielTop ? 0 : X0} x2={cu < G.dielTop ? G.width : X1} y1={cu + 1.5} y2={cu + 1.5} stroke={C.copperHi} strokeWidth="3" />
        </>
      )}
      {/* barrier liner: trench walls and floor, plus the field until CMP */}
      {s.barrier && (
        <>
          <polyline points={`${X0},${G.dielTop} ${X0},${TB} ${X1},${TB} ${X1},${G.dielTop}`} fill="none" stroke={C.barrier} strokeWidth="5" />
          {s.barrierTop && (
            <>
              <line x1={0} x2={X0 + 2.5} y1={G.dielTop - 2} y2={G.dielTop - 2} stroke={C.barrier} strokeWidth="4" />
              <line x1={X1 - 2.5} x2={G.width} y1={G.dielTop - 2} y2={G.dielTop - 2} stroke={C.barrier} strokeWidth="4" />
            </>
          )}
        </>
      )}
      {s.cap && <rect x={0} y={G.dielTop - G.cap} width={G.width} height={G.cap} fill={C.cap} />}
      {s.resist && (
        <>
          <rect x={0} y={s.dielTop - G.resist} width={X0} height={G.resist} fill={C.resist} />
          <rect x={X1} y={s.dielTop - G.resist} width={G.width - X1} height={G.resist} fill={C.resist} />
        </>
      )}
      {s.padY !== null && !s.cap && (
        <g>
          <rect x={30} y={s.padY - 40} width={G.width - 60} height={40} rx={6} fill={C.pad} />
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cx={44 + i * 22.5} cy={s.padY - 4} r={2.5} fill="#e9eef3" />
          ))}
        </g>
      )}
      {labels && fs > 0 && (
        <g fontSize={fs} fill={ui.ink}>
          <text x={14} y={G.belowTop + 28}>layer below</text>
          {G.belowTop - s.dielTop > 40 && <text x={14} y={Math.min(G.belowTop - 14, s.dielTop + 52)}>low-k dielectric</text>}
          {s.resist && <text x={14} y={s.dielTop - G.resist - 8} fill={C.resist} fontWeight="700">photoresist</text>}
          {s.trenchDepth > 24 && cu === null && <text x={(X0 + X1) / 2} y={G.dielTop + s.trenchDepth / 2 + 5} textAnchor="middle" fill={ui.ink2}>trench</text>}
          {s.barrier && (
            <>
              <line x1={X1 + 4} y1={TB - 4} x2={X1 + 30} y2={TB + 12} stroke={ui.ink} />
              <text x={X1 + 34} y={TB + 20}>barrier liner</text>
            </>
          )}
          {cu !== null && cu < TB - 22 && <text x={(X0 + X1) / 2} y={Math.max(cu, G.dielTop) + (TB - Math.max(cu, G.dielTop)) / 2 + 5} textAnchor="middle" fill="#fff" fontWeight="700">copper</text>}
          {cu !== null && cu < G.dielTop - 12 && s.padY === null && <text x={G.width - 14} y={cu - 8} textAnchor="end" fill={C.copper} fontWeight="700">excess copper on the field</text>}
          {s.padY !== null && !s.cap && <text x={G.width / 2} y={s.padY - 15} textAnchor="middle" fill="#fff" fontWeight="700">polishing pad + slurry</text>}
          {s.cap && <text x={14} y={G.dielTop - G.cap - 8} fill={C.cap} fontWeight="700">cap layer</text>}
          {/* trench marker in the first panel: where the wire will go */}
          {s.resist && s.trenchDepth === 0 && <text x={(X0 + X1) / 2} y={s.dielTop - 4} textAnchor="middle" fill={ui.ink2} fontSize="12">opening</text>}
        </g>
      )}
    </g>
  );
}

const handleX = (step) => (step === 0 ? 110 : step === 3 ? 480 : (G.trenchX0 + G.trenchX1) / 2);

export default function DamasceneSequence() {
  const stepper = useStepper(STEPS.length, { intervalMs: 1600 });
  const { step } = stepper;
  const reduced = useReducedMotion();
  // Progress belongs to one step; entering another step starts it at 0 (or finished while playing).
  const [stored, setStored] = useState({ step: 0, p: 0 });
  const progress = stored.step === step ? stored.p : stepper.playing ? 1 : 0;
  const setProgress = (p) => setStored({ step, p });
  const svgRef = useRef(null);
  const raf = useRef(0);
  const [boxRef, width] = useWidth();

  const animateTo = (target, from) => {
    cancelAnimationFrame(raf.current);
    if (reduced) {
      setProgress(target);
      return;
    }
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 700);
      setProgress(from + (target - from) * (1 - (1 - k) ** 2));
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const s = profile(step, progress);
  const done = progress >= 1;
  const info = STEPS[step];
  const caption = done ? `${step + 1}. ${info.label}: ${info.done}` : `${step + 1}. ${info.label}: ${info.action}`;

  const jump = (i) => {
    cancelAnimationFrame(raf.current);
    stepper.pause();
    stepper.setStep(i);
    setStored({ step: i, p: 1 });
  };

  return (
    <FigureFrame
      title="Copper damascene: fill a groove, then polish"
      kind="animation"
      hint="Drag the orange handle in the drawing to do each step (deposit, etch, plate, polish); click the drawing to finish a step, or use Next."
      caption="Copper is never etched. The groove is cut into the insulator, lined, overfilled with copper, and the excess is polished off, leaving a wire exactly the shape of the groove. Every metal layer repeats this loop."
      illustrative="layer thicknesses and the trench shape are drawn schematically, not to any process's dimensions."
      description={`Four-step cross-section of a copper damascene layer, now at step ${step + 1} of 4 (${info.label}), ${Math.round(progress * 100)} % done. ${info.done} ${copperOnField(s) ? 'Copper currently covers the field outside the trench.' : ''}`}
      controls={<StepControls stepper={stepper} count={STEPS.length} caption={caption} />}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '10px 12px 0' }} role="group" aria-label="Jump to a finished step">
        {STEPS.map((st, i) => (
          <button
            key={st.id}
            type="button"
            onClick={() => jump(i)}
            aria-pressed={i === step}
            style={{
              flex: '1 1 120px',
              maxWidth: 190,
              padding: 4,
              border: `2px solid ${i === step ? ui.accent : ui.grid}`,
              borderRadius: 8,
              background: i === step ? '#fde6cf' : ui.paper,
              cursor: 'pointer',
              font: '700 12px/1.3 var(--sans)',
              color: ui.ink,
            }}
          >
            <svg viewBox="0 60 600 220" style={{ display: 'block', width: '100%', height: 'auto' }} aria-hidden="true">
              <Section s={profile(i, 1)} labels={false} small />
            </svg>
            {i + 1}. {st.label}
          </button>
        ))}
      </div>
      <div ref={boxRef}>
      <svg
        ref={svgRef}
        className="fk-svg"
        viewBox="0 52 600 228"
        role="group"
        aria-label={`Cross-section, step ${step + 1}: ${info.label}`}
        style={{ userSelect: 'none', cursor: 'pointer', maxWidth: 760, margin: '0 auto' }}
        onClick={(e) => {
          if (e.target.closest?.('.fk-drag')) return;
          if (!done) animateTo(1, progress);
          else if (step < STEPS.length - 1) stepper.next();
        }}
      >
        <Section s={s} big={width < 560} />
        <DragHandle
          svgRef={svgRef}
          x={handleX(step)}
          y={handleY(step, progress)}
          axis="y"
          label={info.action}
          valueText={`${Math.round(progress * 100)} percent`}
          onDrag={(p) => {
            cancelAnimationFrame(raf.current);
            setProgress(progressFromY(step, p.y));
          }}
          onStep={(dir, big) => setProgress(Math.min(1, Math.max(0, progress + dir * (step === 0 || step === 2 ? 1 : -1) * (big ? 0.25 : 0.1))))}
        />
      </svg>
      </div>
    </FigureFrame>
  );
}
