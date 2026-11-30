import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { Board, Package, Die, Transistors, STEPS } from '../../landing/ZoomStory.jsx';

// Zoom into a chip, one click at a time: a board, the package on it, the silicon die inside, and the
// transistors on the die. Click the glowing ring (or "Zoom in") to dive into that spot.
// The same pictures as the landing page: real photos of a board, package and die, and a rendered transistor grid.

const DRAWINGS = [Board, Package, Die, Transistors];
const SAYS = [
  'A circuit board, about 25 cm across. Everything on it serves the one big part in the middle.',
  'Lift the lid: the chip itself is a slice of silicon a few centimetres across, sitting beside its memory.',
  'The slice of silicon, about 25 mm across. It is divided into blocks that each do one job.',
  'About 100,000 times closer: a grid of transistors, tiny switches about 50 nm apart. A big chip holds billions.',
];

export default function ChipZoom() {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  const last = DRAWINGS.length - 1;

  return (
    <FigureFrame
      title="Zoom into a chip"
      kind="interactive"
      hint="Click the glowing ring to zoom into that spot, four times."
      caption="A chip is a slice of silicon covered in billions of tiny switches called transistors. This course starts with one switch-sized idea at a time and works up to the whole chip."
      illustrative="real photos of a board, a package and a die from two different GPUs (NVIDIA GeForce GTX 780 board, NVIDIA, CC BY 2.0; AMD Vega 10 package and die, Fritzchens Fritz, CC0); the transistor grid is rendered. Sizes in the text are typical for a modern graphics card and its processor."
      description={`Step ${step + 1} of 4: ${STEPS[step].title}, ${STEPS[step].size}. ${SAYS[step]}`}
      controls={
        <>
          <Button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Zoom out</Button>
          <Button primary onClick={() => setStep((s) => Math.min(last, s + 1))} disabled={step === last}>Zoom in</Button>
          <span className="fk-num" style={{ alignSelf: 'center', color: '#6a4a33' }}>{step + 1} / 4 · {STEPS[step].size}</span>
        </>
      }
    >
      <div style={{ display: 'grid', placeItems: 'center', padding: 12 }}>
        <div
          style={{ position: 'relative', width: 'min(100%, 420px)', aspectRatio: '1', borderRadius: 22, overflow: 'hidden', background: '#141a24' }}
        >
          {DRAWINGS.map((Drawing, i) => {
            const lens = STEPS[i].lens;
            let style;
            if (i < step) style = { transformOrigin: `${lens[0]}% ${lens[1]}%`, transform: `translate(${50 - lens[0]}%, ${50 - lens[1]}%) scale(9)`, opacity: 0 };
            else if (i > step) style = { transform: 'scale(0.12)', opacity: 0 };
            else style = { transform: 'none', opacity: 1 };
            return (
              <div
                key={STEPS[i].id}
                aria-hidden={i !== step}
                style={{
                  position: 'absolute',
                  inset: '6%',
                  transition: reduced ? 'opacity 200ms' : 'transform 900ms cubic-bezier(.65,0,.25,1), opacity 600ms ease',
                  pointerEvents: i === step ? 'auto' : 'none',
                  ...style,
                }}
              >
                <Drawing />
                {lens && i === step && (
                  <button
                    type="button"
                    aria-label="Zoom into this spot"
                    onClick={() => setStep(i + 1)}
                    style={{
                      position: 'absolute', left: `${lens[0]}%`, top: `${lens[1]}%`, width: '20%', aspectRatio: '1',
                      transform: 'translate(-50%, -50%)', borderRadius: '50%', border: '2.5px solid #f0b323',
                      background: 'rgba(240,179,35,0.08)', boxShadow: '0 0 18px rgba(240,179,35,0.6)', cursor: 'zoom-in',
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{STEPS[step].title}</p>
        <p>{SAYS[step]}</p>
      </div>
    </FigureFrame>
  );
}
