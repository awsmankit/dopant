import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Ground, RailFlag } from '../reading/symbols.jsx';
import { LABEL_STATES, NAMED_PINS, labelOf, namedNets, netKeyOf } from './schematicModel.js';

// Two chips on two sheets with no wire between them. They are joined only by names: the +3V3 and GND
// power symbols, and the SDA and SCL labels. Click a signal label to change it from a global label to a
// local one (connects only on its own sheet) or to a typo (SDA1): the net breaks, and the netlist shows
// a net with a single pin.

const PIN_Y = { VCC: 92, SDA: 138, SCL: 184, GND: 230 };
const NET_TONES = { '+3V3': ui.accent, SDA: ui.blue, SCL: ui.ok, GND: '#8e1f6b' };
const LABEL_W = (text) => text.length * 8.6 + 18;

const SIDES = {
  1: { chip: 'U1', name: 'microcontroller', box: 34, pinX: 104, dir: 1, sheetX: 8 },
  2: { chip: 'U2', name: 'sensor', box: 376, pinX: 376, dir: -1, sheetX: 244 },
};

function Label({ pin, states, colour, active, onCycle, onHover }) {
  const side = SIDES[pin.sheet];
  const l = labelOf(pin, states);
  const y = PIN_Y[pin.ref.split('.')[1]];
  const start = side.pinX + side.dir * 40;
  const w = LABEL_W(l.text);
  const far = start + side.dir * w;
  const x0 = Math.min(start, far);
  const shape =
    side.dir > 0
      ? `M${start},${y} L${start + 9},${y - 11} L${far},${y - 11} L${far},${y + 11} L${start + 9},${y + 11} Z`
      : `M${start},${y} L${start - 9},${y - 11} L${far},${y - 11} L${far},${y + 11} L${start - 9},${y + 11} Z`;
  const cycle = () => onCycle(pin.ref);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${pin.ref} label: ${l.text}, ${l.scope}. Press to change it.`}
      style={{ cursor: 'pointer', outline: 'none' }}
      onClick={cycle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          cycle();
        }
      }}
      onPointerEnter={() => onHover(pin.ref)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(pin.ref)}
      onBlur={() => onHover(null)}
    >
      <rect x={x0 - 6} y={y - 17} width={w + 12} height="34" rx="7" fill={active ? '#fde3cc' : 'transparent'} stroke={ui.accent} strokeWidth="1.4" strokeDasharray="4 3" />
      {l.scope === 'global' ? (
        <>
          <line x1={side.pinX} x2={start} y1={y} y2={y} stroke={colour} strokeWidth="2.5" />
          <path d={shape} fill="#fffaf0" stroke={colour} strokeWidth="2" />
          <text x={(start + far) / 2 + side.dir * 4} y={y + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill={colour}>{l.text}</text>
        </>
      ) : (
        <>
          <line x1={side.pinX} x2={far} y1={y} y2={y} stroke={colour} strokeWidth="2.5" />
          <text x={(start + far) / 2} y={y - 5} textAnchor="middle" fontSize="13" fontWeight="800" fill={colour}>{l.text}</text>
        </>
      )}
    </g>
  );
}

export default function NetLabelsConnect() {
  const [states, setStates] = useState({});
  const [hover, setHover] = useState(null);
  const [last, setLast] = useState(null);
  const nets = namedNets(states);
  const broken = nets.filter((n) => !n.ok);
  const tone = (key) => {
    const n = nets.find((x) => x.key === key);
    if (!n.ok) return ui.bad;
    return NET_TONES[n.name] ?? ui.ink;
  };
  const hoverKey = hover ? netKeyOf(hover, states) : null;
  const dim = (ref) => hoverKey && netKeyOf(ref, states) !== hoverKey;

  const cycle = (ref) => {
    setStates((s) => ({ ...s, [ref]: ((s[ref] ?? 0) + 1) % LABEL_STATES.length }));
    setLast(ref);
  };
  const lastState = last ? LABEL_STATES[states[last] ?? 0] : null;
  const netName = (n) => (n.scope === 'local' ? `${n.name} (sheet ${n.sheet} only)` : n.name);

  return (
    <FigureFrame
      title="Names connect, too"
      kind="interactive"
      hint="Click the SDA or SCL label on either sheet to change it, and watch the nets in the list."
      caption="No wire joins the two chips, yet they share four nets: the same name on a global label or a power symbol is the same net on every sheet. A local label, or one wrong character, breaks the connection."
      illustrative="labels drawn in the style of the KiCad schematic editor; other tools mark local and global labels differently."
      description={`Sheet 1 holds U1, a microcontroller; sheet 2 holds U2, a sensor. Their VCC pins end on +3V3 power symbols and their GND pins on ground symbols. Their SDA and SCL pins end on labels. Current nets: ${nets.map((n) => `${netName(n)} with ${n.pins.join(' and ')}${n.ok ? '' : ', a single pin, so not connected'}`).join('; ')}.`}
      controls={
        <>
          <Readout label="Nets" value={nets.length} />
          <Readout label="Nets with one pin" value={broken.length} tone={broken.length ? 'bad' : 'good'} />
          <Button onClick={() => { setStates({}); setLast(null); }}>Reset labels</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start', padding: '6px 8px' }}>
        <svg className="fk-svg" viewBox="0 0 480 300" style={{ flex: '1 1 320px', maxWidth: 600, userSelect: 'none' }} role="group" aria-label="Two chips on two sheets, joined by names">
          {[1, 2].map((sheet) => {
            const s = SIDES[sheet];
            return (
              <g key={sheet}>
                <rect x={s.sheetX} y="26" width="228" height="268" rx="6" fill="#fffaf0" stroke="#c9ab7c" />
                <text x={s.sheetX + 10} y="18" fontSize="12.5" fontWeight="800" fill={ui.ink2}>Sheet {sheet}</text>
                <rect x={s.box} y="66" width="70" height="190" rx="4" fill="#fff" stroke={ui.ink} strokeWidth="2" />
                <text x={s.box + 35} y="166" textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>{s.chip}</text>
                <text x={s.box + 35} y="274" textAnchor="middle" fontSize="11.5" fill={ui.ink2}>{s.name}</text>
                {Object.entries(PIN_Y).map(([name, y]) => (
                  <text key={name} x={s.dir > 0 ? s.pinX - 5 : s.pinX + 5} y={y + 4} textAnchor={s.dir > 0 ? 'end' : 'start'} fontSize="10.5" fontWeight="700" fill={ui.ink2}>{name}</text>
                ))}
              </g>
            );
          })}
          {NAMED_PINS.filter((p) => p.kind === 'power').map((p) => {
            const s = SIDES[p.sheet];
            const pinName = p.ref.split('.')[1];
            const y = PIN_Y[pinName];
            const x = s.pinX + s.dir * 60;
            const c = tone(netKeyOf(p.ref, states));
            const endY = pinName === 'VCC' ? 66 : 254;
            return (
              <g key={p.ref} opacity={dim(p.ref) ? 0.3 : 1} onPointerEnter={() => setHover(p.ref)} onPointerLeave={() => setHover(null)} style={{ transition: 'opacity 150ms' }}>
                <polyline points={`${s.pinX},${y} ${x},${y} ${x},${endY}`} fill="none" stroke={c} strokeWidth="2.5" />
                <g transform={`translate(${x} ${endY})`}>{pinName === 'VCC' ? <RailFlag name="+3V3" c={c} /> : <Ground c={c} />}</g>
              </g>
            );
          })}
          {NAMED_PINS.filter((p) => p.kind === 'signal').map((p) => (
            <g key={p.ref} opacity={dim(p.ref) ? 0.3 : 1} style={{ transition: 'opacity 150ms' }}>
              <Label pin={p} states={states} colour={tone(netKeyOf(p.ref, states))} active={hover === p.ref} onCycle={cycle} onHover={setHover} />
            </g>
          ))}
        </svg>
        <div className={`fk-panel ${broken.length ? 'fk-panel--bad' : 'fk-panel--ok'}`} style={{ flex: '1 1 200px', margin: 0 }} aria-live="polite">
          <p className="fk-panel__title">{broken.length ? `${broken.length} nets with only one pin` : 'Four nets, each joins both chips'}</p>
          <div style={{ fontFamily: 'var(--mono)', fontSize: '0.8rem', display: 'grid', gap: 3, margin: '6px 0' }}>
            {nets.map((n) => (
              <div key={n.key} style={{ color: tone(n.key), fontWeight: 700 }}>
                {netName(n)}: {n.pins.join(' ')}
              </div>
            ))}
          </div>
          <p className="fk-panel__meta">
            {lastState ? `${last} now ends on a ${lastState.note}.` : 'Power symbols and global labels join by name across sheets.'}
          </p>
        </div>
      </div>
    </FigureFrame>
  );
}
