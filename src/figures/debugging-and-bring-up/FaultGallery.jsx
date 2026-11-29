import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Toggle } from '../kit/controls.jsx';
import { ui, materials } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { FAULTS } from './debugModel.js';

// Six common assembly and design faults, drawn magnified. Pick one to see what it looks like, what it
// does to the circuit and which bring-up step catches it; switch on "done right" to compare.

const BOARD = '#2a6b43';
const COPPER = materials.copper.color;
const SHINY = '#d7dade';
const DULL = '#9b9a93';
const BODY = '#232326';

function Sketch({ id, good }) {
  switch (id) {
    case 'cold':
      return (
        <g>
          <rect x="10" y="80" width="180" height="14" fill={BOARD} />
          <rect x="62" y="75" width="76" height="5" fill={COPPER} />
          <rect x="96" y="6" width="8" height="94" fill="#b9bcc2" />
          {good ? (
            <>
              <path d="M62,76 Q95,74 96,34 L104,34 Q105,74 138,76 Z" fill={SHINY} stroke="#8d939b" />
              <path d="M78,70 Q92,64 93,46" stroke="#fff" strokeWidth="2.5" fill="none" opacity="0.9" />
            </>
          ) : (
            <>
              <path d="M70,76 C58,70 70,52 82,56 C84,40 96,42 100,48 C108,38 122,46 116,58 C132,58 138,70 128,76 Z" fill={DULL} stroke="#6f6e68" />
              <path d="M84,62 l6,6 l-3,5" stroke="#5a5954" strokeWidth="1.5" fill="none" />
            </>
          )}
          <text x="100" y="114" textAnchor="middle" fontSize="13" fill={ui.ink2}>one lead, side view</text>
        </g>
      );
    case 'bridge':
      return (
        <g>
          <rect x="10" y="8" width="180" height="92" rx="4" fill={BOARD} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={32 + i * 38} y="30" width="20" height="56" rx="3" fill={SHINY} />
              <rect x={37 + i * 38} y="14" width="10" height="58" fill="#b9bcc2" />
            </g>
          ))}
          <rect x="30" y="8" width="140" height="12" fill={BODY} />
          {!good && <path d="M68,50 C78,42 100,44 112,50 C114,60 110,70 100,68 C88,72 74,70 68,62 Z" fill={SHINY} stroke="#8d939b" />}
          <text x="100" y="114" textAnchor="middle" fontSize="13" fill={ui.ink2}>chip pins, from above</text>
        </g>
      );
    case 'tomb':
      return (
        <g>
          <rect x="10" y="84" width="180" height="12" fill={BOARD} />
          <rect x="44" y="80" width="36" height="4" fill={COPPER} />
          <rect x="120" y="80" width="36" height="4" fill={COPPER} />
          {good ? (
            <>
              <rect x="56" y="64" width="88" height="16" fill="#2a2a2c" />
              <rect x="56" y="64" width="10" height="16" fill="#b9bcc2" />
              <rect x="134" y="64" width="10" height="16" fill="#b9bcc2" />
              <path d="M44,80 Q54,78 56,66 L56,80 Z M156,80 Q146,78 144,66 L144,80 Z" fill={SHINY} />
            </>
          ) : (
            <>
              <rect x="128" y="10" width="16" height="70" fill="#2a2a2c" />
              <rect x="128" y="70" width="16" height="10" fill="#b9bcc2" />
              <rect x="128" y="10" width="16" height="10" fill="#b9bcc2" />
              <path d="M120,80 Q124,78 128,70 L128,80 Z M156,80 Q150,78 144,70 L144,80 Z" fill={SHINY} />
              <text x="62" y="74" textAnchor="middle" fontSize="11" fill={ui.bad} fontWeight="700">open</text>
            </>
          )}
          <text x="100" y="114" textAnchor="middle" fontSize="13" fill={ui.ink2}>resistor, side view</text>
        </g>
      );
    case 'reversed':
      return (
        <g>
          <rect x="10" y="8" width="180" height="92" rx="4" fill={BOARD} />
          <rect x="34" y="30" width="132" height="46" fill="none" stroke="#f4f1e6" strokeWidth="2" />
          <rect x="150" y="30" width="7" height="46" fill="#f4f1e6" />
          <rect x="26" y="44" width="16" height="18" fill={SHINY} />
          <rect x="158" y="44" width="16" height="18" fill={SHINY} />
          <rect x="42" y="38" width="116" height="30" rx="4" fill={BODY} />
          <rect x={good ? 140 : 48} y="38" width="10" height="30" fill="#cfd2d6" />
          <text x="153" y="24" textAnchor="middle" fontSize="11" fill="#f4f1e6">band</text>
          <text x="100" y="114" textAnchor="middle" fontSize="13" fill={ui.ink2}>diode on its outline</text>
        </g>
      );
    case 'footprint':
      return (
        <g>
          <rect x="10" y="8" width="180" height="92" rx="4" fill={BOARD} />
          {(good ? [56, 128] : [22, 162]).map((x) => (
            <rect key={x} x={x} y="34" width="18" height="38" rx="2" fill={COPPER} />
          ))}
          <rect x="72" y="40" width="56" height="26" rx="3" fill={BODY} />
          <rect x="60" y="45" width="12" height="16" fill="#b9bcc2" />
          <rect x="128" y="45" width="12" height="16" fill="#b9bcc2" />
          {!good && <text x="100" y="88" textAnchor="middle" fontSize="11" fill="#ffd0c4" fontWeight="700">pads too far apart</text>}
          <text x="100" y="114" textAnchor="middle" fontSize="13" fill={ui.ink2}>part on its pads</text>
        </g>
      );
    default:
      return (
        <g>
          <rect x="8" y="34" width="40" height="34" rx="3" fill="#fffaf0" stroke={ui.ink} />
          <text x="28" y="56" textAnchor="middle" fontSize="11" fill={ui.ink}>MCU</text>
          <rect x="152" y="34" width="40" height="34" rx="3" fill="#fffaf0" stroke={ui.ink} />
          <text x="172" y="56" textAnchor="middle" fontSize="10" fill={ui.ink}>sensor</text>
          <line x1="48" x2="152" y1="51" y2="51" stroke={ui.ink} strokeWidth="1.8" />
          <text x="66" y="46" fontSize="11" fill={ui.ink}>SDA</text>
          <line x1="80" x2="120" y1="6" y2="6" stroke={ui.ink} strokeWidth="1.8" />
          <text x="124" y="10" fontSize="10" fill={ui.ink}>3.3 V</text>
          {good ? (
            <path d="M100,6 V14 l6,3 l-12,5 l12,5 l-12,5 l12,5 l-6,3 V51" fill="none" stroke={ui.ink} strokeWidth="1.8" />
          ) : (
            <>
              <rect x="93" y="14" width="14" height="28" fill="none" stroke={ui.bad} strokeDasharray="3 3" />
              <text x="112" y="32" fontSize="10" fill={ui.bad} fontWeight="700">not fitted</text>
            </>
          )}
          <circle cx="100" cy="51" r="3" fill={ui.ink} />
          <rect x="40" y="74" width="120" height="30" rx="3" fill="#fffaf0" stroke={ui.grid} />
          <path
            d={good ? 'M44,98 H64 Q66,80 76,80 H94 V98 H112 Q114,80 124,80 H156' : 'M44,98 H156'}
            fill="none" stroke={good ? ui.ok : ui.bad} strokeWidth="2"
          />
          <text x="100" y="116" textAnchor="middle" fontSize="13" fill={ui.ink2}>SDA on a scope</text>
        </g>
      );
  }
}

export default function FaultGallery() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [sel, setSel] = useState('bridge');
  const [good, setGood] = useState(false);
  const cols = narrow ? 2 : 3;
  const tw = narrow ? 196 : 248;
  const th = narrow ? 150 : 178;
  const gap = 8;
  const W = cols * tw + (cols + 1) * gap;
  const H = Math.ceil(FAULTS.length / cols) * (th + gap) + gap;
  const f = FAULTS.find((x) => x.id === sel);
  const k = (tw - 16) / 200;

  return (
    <FigureFrame
      title="What the common faults look like"
      kind="interactive"
      hint="Click a fault to see its signature, then switch on the done-right version to compare."
      caption="Most faults are physical, so the cheapest tool is a magnifier and the second is a meter. Reversed parts and bridges between a rail and ground do the most damage once power is applied."
      illustrative="Sketches, magnified and simplified."
      description={`Six faults: ${FAULTS.map((x) => x.name).join(', ')}. Selected: ${f.name}. ${f.what} Signature: ${f.sign} Caught at: ${f.caught}`}
      controls={<Toggle label="Show it done right" checked={good} onChange={setGood} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Six faults; each one is a button">
        {FAULTS.map((x, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          const tx = gap + c * (tw + gap);
          const ty = gap + r * (th + gap);
          const on = x.id === sel;
          return (
            <g
              key={x.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={x.name}
              onClick={() => setSel(x.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSel(x.id);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect x={tx} y={ty} width={tw} height={th} rx="10" fill={on ? '#fff3df' : '#fffaf0'} stroke={on ? ui.accent : '#dfc59a'} strokeWidth={on ? 3 : 1.5} />
              <text x={tx + 12} y={ty + 22} fontSize={narrow ? 15 : 14} fontWeight="800" fill={on ? ui.accent : ui.ink}>{x.name}</text>
              {on && (
                <text x={tx + tw - 12} y={ty + 22} textAnchor="end" fontSize="12" fontWeight="800" fill={good ? ui.ok : ui.bad}>{good ? 'done right' : 'fault'}</text>
              )}
              <g transform={`translate(${tx + 8} ${ty + 30}) scale(${k})`}>
                <Sketch id={x.id} good={on && good} />
              </g>
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{f.name}</p>
        <p>{f.what}</p>
        <p><strong>Signature:</strong> {f.sign}</p>
        <p><strong>Caught at:</strong> {f.caught}</p>
      </div>
    </FigureFrame>
  );
}
