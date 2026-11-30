import { ui } from '../kit/theme.js';
import { STAGE_COLOR } from './chartUtils.js';

// Small drawing helpers shared by this chapter's figures.

/** A switch drawn inside an SVG: a pill with a knob, and a label. */
export function SvgSwitch({ x, y, on, label, onToggle, fs = 13 }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      tabIndex={0}
      className="fk-drag"
      style={{ cursor: 'pointer' }}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <rect x={-4} y={-4} width={(label.length + 5) * fs * 0.62 + 52} height={30} rx={15} fill="#fff3df" stroke={ui.accent} strokeWidth="1.6" />
      <rect x={4} y={3} width={36} height={16} rx={8} fill={on ? ui.ok : '#b9a58c'} />
      <circle cx={on ? 32 : 12} cy={11} r={6} fill="#fff" />
      <text x={48} y={15.5} fontSize={fs} fontWeight="800" fill={ui.ink}>
        {label}: {on ? 'on' : 'off'}
      </text>
      <rect x={-7} y={-7} width={(label.length + 5) * fs * 0.62 + 58} height={36} rx={18} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
    </g>
  );
}

/** Mux drawn as a trapezoid pointing right: inputs on the long left side, output on the short right. */
export function Mux({ x, y, w = 22, h = 60, active = false, label, inputs = [], sel }) {
  const inset = h * 0.18;
  return (
    <g>
      <path
        d={`M${x},${y} L${x + w},${y + inset} L${x + w},${y + h - inset} L${x},${y + h} Z`}
        fill={active ? '#fff3df' : ui.paper}
        stroke={active ? ui.ink : ui.ink2}
        strokeWidth={active ? 2 : 1.4}
      />
      {inputs.map((t, i) => {
        const yy = y + ((i + 1) * h) / (inputs.length + 1);
        return (
          <text key={i} x={x + 3} y={yy + 3.5} fontSize="9" fill={sel === i ? ui.accent : ui.ink2} fontWeight={sel === i ? 800 : 500}>
            {t}
          </text>
        );
      })}
      {label && (
        <text x={x + w / 2} y={y - 4} textAnchor="middle" fontSize="10" fill={ui.ink2}>
          {label}
        </text>
      )}
    </g>
  );
}

/** One cell of a pipeline chart: the stage name in its colour; hatched when the instruction is held. */
export function StageCell({ x, y, w, h, stage, held, fs, faded = false }) {
  const col = STAGE_COLOR[stage];
  return (
    <g opacity={faded ? 0.45 : 1}>
      <rect x={x + 2} y={y} width={w - 4} height={h} rx={4} fill={col} fillOpacity={held ? 0.12 : 0.22} stroke={col} strokeWidth="1.3" />
      {held && <rect x={x + 2} y={y} width={w - 4} height={h} rx={4} fill="url(#ph-hatch)" />}
      <text x={x + w / 2} y={y + h / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>
        {stage}
        {held ? '*' : ''}
      </text>
    </g>
  );
}

/** A bubble: an empty slot moving down the pipeline. */
export function BubbleCell({ x, y, w, h, stage, fs }) {
  return (
    <g>
      <rect x={x + 3} y={y} width={w - 6} height={h} rx={h / 2} fill="#cfc4b6" stroke="#a89886" strokeDasharray="3 2" />
      <text x={x + w / 2} y={y + h / 2 + fs * 0.33} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
        {stage}
      </text>
    </g>
  );
}

/** Defs every pipeline chart uses: the hatch for held cells and arrow heads. */
export function ChartDefs() {
  const head = (id, fill) => (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill={fill} />
    </marker>
  );
  return (
    <defs>
      <pattern id="ph-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke={ui.ink2} strokeWidth="1.6" opacity="0.45" />
      </pattern>
      {head('ph-arrow', ui.accent)}
      {head('ph-arrow-blue', ui.blue)}
      {head('ph-arrow-bad', ui.bad)}
    </defs>
  );
}
