import { lazy, Suspense, useEffect, useState } from 'react';
import { LAYERS } from '../three/packageLayers.js';

// three.js is large, so the 3D scene only downloads when this page opens.
const ChipPackageScene = lazy(() => import('../three/ChipPackageScene.jsx'));

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

const TOP_TO_BOTTOM = [...LAYERS].reverse();

export default function PackageTrial() {
  const [explode, setExplode] = useState(0.6);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(hasWebGL);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  return (
    <div className="workspace" id="lesson">
      <article className="pad" aria-labelledby="trial-title">
        <h2 id="trial-title" className="pad__title">Inside a chip package</h2>
        <div className="pad__body">
          <p>
            The chip you hold is not one piece of silicon. It's a stack of six layers, each doing a
            different job: carrying signals, spreading stress, moving heat. Pull this one apart and
            see how they fit together.
          </p>
          <p className="small">
            This is a representative model, not a specific product. Shapes are simplified and layer
            thicknesses are exaggerated so everything is visible.
          </p>
        </div>

        <section className="task" aria-label="Controls">
          <h3 className="pad__subhead">Pull it apart</h3>
          <div className="explode">
            <label htmlFor="explode-range" className="explode__label">
              Layer spacing
            </label>
            <input
              id="explode-range"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={explode}
              onChange={(e) => setExplode(Number(e.target.value))}
            />
            <div className="explode__buttons">
              <button type="button" className="btn btn--small" onClick={() => setExplode(0)}>
                Assemble
              </button>
              <button type="button" className="btn btn--small" onClick={() => setExplode(1)}>
                Pull apart fully
              </button>
            </div>
          </div>
          <p className="small">Drag the model to rotate it. Scroll or pinch to zoom.</p>
        </section>

        <section className="layers" aria-labelledby="layers-title">
          <h3 id="layers-title" className="pad__subhead">Layers, top to bottom</h3>
          <ul className="layers__list">
            {TOP_TO_BOTTOM.map((l) => {
              const open = selected === l.id;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    className={`layers__item${open ? ' is-selected' : ''}`}
                    aria-expanded={open}
                    aria-controls={`layer-${l.id}`}
                    onClick={() => setSelected(open ? null : l.id)}
                    onMouseEnter={() => setHovered(l.id)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(l.id)}
                    onBlur={() => setHovered(null)}
                  >
                    <span className="layers__name">{l.name}</span>
                    <span className="layers__role">{l.role}</span>
                  </button>
                  <div id={`layer-${l.id}`} className="layers__detail" hidden={!open}>
                    <p>{l.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="small">Select a layer, here or on the model, to read about it.</p>
        </section>
      </article>

      <section className="mat mat--stage" aria-label="3D model">
        {webgl ? (
          <div className="stage">
            <Suspense fallback={<p className="stage__msg">Loading the 3D model…</p>}>
              <ChipPackageScene
                explode={explode}
                selected={selected}
                hovered={hovered}
                onSelect={setSelected}
                onHover={setHovered}
                reducedMotion={reducedMotion}
              />
            </Suspense>
          </div>
        ) : (
          <p className="stage__msg">
            This device can't show the 3D model because WebGL is unavailable. The layer list beside
            it has the same information.
          </p>
        )}
      </section>
    </div>
  );
}
