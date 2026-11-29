import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { OVERLAP, ROLES } from './startModel.js';

// The roles on a chip team, arranged by how much of an AI engineer's existing skill carries over.
// Pick a role to see what it does.

const TONE = ['#d6bb93', '#b38600', '#d9621f', '#2a6b43'];

export default function RolesOverlap() {
  const [sel, setSel] = useState(ROLES[0].name);
  const role = ROLES.find((r) => r.name === sel);
  const columns = [3, 2, 1, 0];

  return (
    <FigureFrame
      title="Who builds a chip, and where you already fit"
      kind="interactive"
      hint="Pick any role to see what it does."
      caption="Real teams split and merge these jobs differently. The closer a role is to the right-hand column, the more of what you already know carries over."
      description={`Roles by overlap with AI-engineering skills. Direct: compiler and kernel engineer. Strong: architect and performance modeller. Moderate: verification, firmware and driver, product and test, CAD and EDA. Little: RTL designer, physical design, DFT, analog and mixed-signal, packaging and thermal.`}
    >
      <div className="fk-roles">
        {columns.map((level) => (
          <div key={level} className="fk-roles__col" style={{ '--tone': TONE[level] }}>
            <p className="fk-roles__head">
              <span className="fk-roles__bar" style={{ width: `${25 * (level + 1)}%` }} />
              {OVERLAP[level]} overlap
            </p>
            {ROLES.filter((r) => r.overlap === level).map((r) => (
              <button
                key={r.name}
                type="button"
                className={`fk-roles__tile${r.name === sel ? ' is-on' : ''}`}
                aria-pressed={r.name === sel}
                onClick={() => setSel(r.name)}
              >
                {r.name}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="fk-panel" aria-live="polite" style={{ '--c': TONE[role.overlap] }}>
        <p className="fk-panel__title">{role.name}</p>
        <p>{role.does}</p>
        <p className="fk-panel__meta">{OVERLAP[role.overlap]} overlap with AI-engineering skills</p>
      </div>
    </FigureFrame>
  );
}
