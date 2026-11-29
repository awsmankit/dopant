import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, signal } from '../kit/theme.js';
import { SchematicSvg, SplitStage, Label, CurrentArrow } from '../electronics/schematic.jsx';
import { DIODE_TYPES } from './diodesModel.js';

// Six diode types. Pick one on the left: the right shows its symbol with anode and cathode, and the
// real part. The learner clicks the end of the real part they think is the cathode. Aha: every diode
// symbol is an arrow pointing at a bar, and the bar is the end with the band (or the flat, short leg).

const TW = 300;
const TH = 250;
const DW = 340;
const DH = 250;

/** A diode symbol centred at (x, y), anode on the left, `h` = half its height. */
function Symbol({ x, y, kind, h = 13, color = ui.ink }) {
  const s = x - h * 0.9;
  const e = x + h * 0.9;
  const lead = h * 2.1;
  const bar = {
    plain: `M${e},${y - h} L${e},${y + h}`,
    schottky: `M${e + 6},${y - h + 5} L${e + 6},${y - h} L${e},${y - h} L${e},${y + h} L${e - 6},${y + h} L${e - 6},${y + h - 5}`,
    zener: `M${e + 6},${y - h - 5} L${e},${y - h} L${e},${y + h} L${e - 6},${y + h + 5}`,
  };
  const arrows = (out) => {
    const k = h / 13;
    const base = `translate(${x - 2 * k} ${y - h - 3 * k}) scale(${k})`;
    return (
      <g transform={base} stroke={color} strokeWidth={1.6 / k} fill="none" strokeLinecap="round">
        {out ? (
          <>
            <path d="M-2,0 L6,-10 M4,2 L12,-8" />
            <path d="M6,-10 l-4.5,1.2 M6,-10 l-1,4.4 M12,-8 l-4.5,1.2 M12,-8 l-1,4.4" />
          </>
        ) : (
          <>
            <path d="M-2,0 L6,-10 M4,2 L12,-8" />
            <path d="M-2,0 l1,-4.4 M-2,0 l4.5,-1.2 M4,2 l1,-4.4 M4,2 l4.5,-1.2" />
          </>
        )}
      </g>
    );
  };
  return (
    <g>
      <path d={`M${x - lead},${y} L${s},${y} M${e},${y} L${x + lead},${y}`} stroke={color} strokeWidth="2.2" />
      <path d={`M${s},${y - h} L${e},${y} L${s},${y + h}Z`} fill={ui.paper} stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
      <path d={bar[kind] ?? bar.plain} stroke={color} strokeWidth="3" fill="none" strokeLinejoin="round" />
      {kind === 'led' && arrows(true)}
      {kind === 'photo' && arrows(false)}
    </g>
  );
}

/** The physical part, horizontal, centred at (x, y). Returns the body only; ends are hit zones. */
function Part({ type, x, y }) {
  const right = type.cathodeRight;
  if (type.body === 'led') {
    // side view of a 5 mm LED: lens, rim with a flat on the cathode side, a short and a long leg
    const cx = right ? 1 : -1;
    return (
      <g>
        <path d={`M${x - 24},${y - 6} L${x - 24},${y - 38} A24,24 0 0 1 ${x + 24},${y - 38} L${x + 24},${y - 6}Z`} fill="#e0322b" opacity="0.75" stroke={ui.ink} strokeWidth="1.6" />
        <path d={right ? `M${x - 30},${y - 6} L${x + 26},${y - 6} L${x + 26},${y + 2} L${x - 30},${y + 2}Z` : `M${x - 26},${y - 6} L${x + 30},${y - 6} L${x + 30},${y + 2} L${x - 26},${y + 2}Z`} fill="#e0322b" stroke={ui.ink} strokeWidth="1.6" />
        <line x1={x - 10 * cx} y1={y + 2} x2={x - 10 * cx} y2={y + 58} stroke="#9aa0a6" strokeWidth="3" />
        <line x1={x + 10 * cx} y1={y + 2} x2={x + 10 * cx} y2={y + 44} stroke="#9aa0a6" strokeWidth="3" />
        <Label x={x + 34 * cx} y={y - 1} anchor={right ? 'start' : 'end'} size={11} color={ui.ink2}>flat</Label>
      </g>
    );
  }
  const glass = type.body === 'glass';
  const bandX = right ? x + 16 : x - 22;
  return (
    <g>
      <line x1={x - 90} y1={y} x2={x + 90} y2={y} stroke="#9aa0a6" strokeWidth="3" strokeLinecap="round" />
      <rect x={x - 30} y={y - 12} width={60} height={24} rx={8} fill={glass ? '#e9a35a' : '#2b2b2e'} opacity={glass ? 0.8 : 1} stroke={ui.ink} strokeWidth="1.4" />
      <rect x={bandX} y={y - 12} width={6} height={24} fill={glass ? '#1d1d1f' : '#c9ccd1'} />
    </g>
  );
}

export default function DiodeSymbols() {
  const tilesRef = useRef(null);
  const detailRef = useRef(null);
  const [sel, setSel] = useState('signal');
  const [answers, setAnswers] = useState({});
  const type = DIODE_TYPES.find((t) => t.id === sel);
  const answer = answers[sel];
  const answered = answer != null;

  const pick = (side) => setAnswers((a) => ({ ...a, [sel]: (side === 'right') === type.cathodeRight ? 'right' : 'wrong' }));
  const key = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const isLed = type.body === 'led';
  const PX = DW / 2;
  const PY = isLed ? 156 : 182;
  const ends = isLed
    ? [{ side: 'left', x: PX - 34, y: PY + 4, w: 34, h: 58 }, { side: 'right', x: PX, y: PY + 4, w: 34, h: 58 }]
    : [{ side: 'left', x: PX - 96, y: PY - 22, w: 96, h: 44 }, { side: 'right', x: PX, y: PY - 22, w: 96, h: 44 }];
  const cathodeSide = type.cathodeRight ? 'right' : 'left';

  return (
    <FigureFrame
      title="Six diodes: the symbol, and which end is the cathode"
      kind="interactive"
      hint="Pick a diode on the left, then click the end of the real part that you think is the cathode."
      caption="Every diode symbol is an arrow pointing at a bar. Current flows the way the arrow points, from anode to cathode, and the bar is the cathode. On a real part the band marks the cathode; on an LED it is the flat on the rim and the shorter leg."
      illustrative="parts are drawn roughly, not to scale. The LED's flat and short leg are a convention, not a guarantee, and trimmed leads lose the clue."
      description={`${type.name} diode${type.part ? `, for example the ${type.part}` : ''}. ${type.facts.join('; ')}. Used for: ${type.use}. Cathode marking: ${type.mark}.`}
    >
      <SplitStage>
        <SchematicSvg svgRef={tilesRef} width={TW} height={TH} label="Diode types" inSplit>
          {DIODE_TYPES.map((t, i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const x = 10 + col * 96;
            const y = 12 + row * 116;
            const active = t.id === sel;
            return (
              <g
                key={t.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${t.name} diode`}
                onClick={() => setSel(t.id)}
                onKeyDown={key(() => setSel(t.id))}
                style={{ cursor: 'pointer' }}
                className="fk-drag"
              >
                <rect x={x} y={y} width={88} height={104} rx={10} fill={active ? '#fde3cc' : ui.paper} stroke={active ? ui.accent : ui.grid} strokeWidth={active ? 2.5 : 1.5} />
                <Symbol x={x + 44} y={y + 50} kind={t.symbol} h={11} color={active ? ui.accent : ui.ink} />
                <Label x={x + 44} y={y + 92} anchor="middle" size={12.5} weight={active ? 800 : 600} color={ui.ink}>{t.name}</Label>
                {answers[t.id] === 'right' && <circle cx={x + 76} cy={y + 12} r={5} fill={ui.ok} />}
              </g>
            );
          })}
        </SchematicSvg>

        <SchematicSvg svgRef={detailRef} width={DW} height={DH} label={`${type.name} diode: symbol and real part`} inSplit>
          <Label x={DW / 2} y={22} anchor="middle" size={14} weight={800} color={ui.ink}>
            {type.name}{type.part ? `, e.g. ${type.part}` : ''}
          </Label>
          <Symbol x={DW / 2} y={70} kind={type.symbol} h={16} />
          <Label x={DW / 2 - 40} y={104} anchor="end" size={12.5} weight={700} color={signal.hole}>anode (+)</Label>
          <Label x={DW / 2 + 40} y={104} size={12.5} weight={700} color={signal.electron}>cathode</Label>
          <CurrentArrow x1={DW / 2 - 104} y1={52} x2={DW / 2 - 64} y2={52} color={signal.current} />
          <Label x={DW / 2 - 84} y={42} anchor="middle" size={11} color={ui.ink2}>current</Label>

          {type.body ? (
            <>
              <Part type={type} x={PX} y={PY} />
              {ends.map((z) => {
                const isC = z.side === cathodeSide;
                const show = answered && isC;
                return (
                  <g
                    key={z.side}
                    role="button"
                    tabIndex={0}
                    aria-label={`The ${z.side} end`}
                    onClick={() => pick(z.side)}
                    onKeyDown={key(() => pick(z.side))}
                    style={{ cursor: 'pointer' }}
                    className="fk-drag"
                  >
                    <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={8} fill={show ? ui.ok : ui.accent} opacity={show ? 0.16 : 0.06} stroke={show ? ui.ok : ui.accent} strokeDasharray="4 3" strokeOpacity="0.6" />
                  </g>
                );
              })}
              {answered && (
                <Label
                  x={cathodeSide === 'right' ? (isLed ? PX + 40 : PX + 92) : isLed ? PX - 40 : PX - 92}
                  y={isLed ? PY + 44 : PY - 28}
                  anchor={cathodeSide === 'right' ? (isLed ? 'start' : 'end') : isLed ? 'end' : 'start'}
                  size={12.5}
                  weight={800}
                  color={ui.ok}
                >
                  cathode
                </Label>
              )}
              <Label x={DW / 2} y={DH - 10} anchor="middle" size={12.5} weight={700} color={answer === 'right' ? ui.ok : answer === 'wrong' ? ui.bad : ui.accent}>
                {answer === 'right' ? 'Yes: that end is the cathode.' : answer === 'wrong' ? 'Not that end. Look for the mark.' : 'Which end is the cathode? Click it.'}
              </Label>
            </>
          ) : (
            <Label x={DW / 2} y={PY} anchor="middle" size={12.5} color={ui.ink2}>Packages vary: check the datasheet drawing.</Label>
          )}
        </SchematicSvg>
      </SplitStage>
      <div className="fk-panel">
        <p className="fk-panel__title">{type.name}: {type.use.toLowerCase()}</p>
        <p>{type.facts.join(' · ')}</p>
        <p className="fk-panel__meta">Cathode mark: {type.mark.charAt(0).toLowerCase() + type.mark.slice(1)}.</p>
      </div>
    </FigureFrame>
  );
}
