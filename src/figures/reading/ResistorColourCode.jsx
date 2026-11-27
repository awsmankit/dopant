import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { COLOURS, TABLE_ORDER, roles, ROLE_NAME, allowed, decode, decodeLine, formatOhms, range, EXAMPLES } from './colourCode.js';

const BODY = '#e9d3a6';
const W = 600;

/** Band x positions and widths (unflipped) for a 3-, 4- or 5-band body spanning x 130..470. */
function layout(n) {
  if (n === 3) return [168, 214, 260].map((x) => ({ x, w: 18 }));
  if (n === 4) return [...[168, 214, 260].map((x) => ({ x, w: 18 })), { x: 418, w: 26 }];
  return [...[160, 200, 240, 280].map((x) => ({ x, w: 16 })), { x: 418, w: 26 }];
}
const SHORT = { digit: 'digit', mult: '×10ⁿ', tol: '±' };
const MULT_TEXT = { '-3': '×0.001', '-2': '×0.01', '-1': '×0.1', 0: '×1', 1: '×10', 2: '×100', 3: '×1 k', 4: '×10 k', 5: '×100 k', 6: '×1 M', 7: '×10 M', 8: '×100 M', 9: '×1 G' };
function bandMeaning(role, c) {
  if (role === 'digit') return c.digit === null ? '?' : String(c.digit);
  if (role === 'mult') return c.exp === null ? '?' : MULT_TEXT[c.exp];
  return c.tol === null ? '?' : `±${c.tol} %`;
}

export default function ResistorColourCode() {
  const [bands, setBands] = useState(EXAMPLES[0].bands);
  const [active, setActive] = useState(2);
  const [flipped, setFlipped] = useState(false);

  const n = bands.length;
  const role = roles(n);
  const pos = layout(n);
  // What a reader sees from left to right, and the decode of that reading.
  const shown = flipped ? [...bands].reverse() : bands;
  const shownPos = flipped ? [...pos].reverse().map((p) => ({ ...p, x: W - p.x })) : pos;
  const d = decode(shown);
  const right = decode(bands);
  const activeRole = role[active];

  const setColour = (c) => setBands((b) => b.map((x, i) => (i === active ? c : x)));
  const cycle = (dir) => {
    const opts = allowed(activeRole);
    const i = opts.indexOf(bands[active]);
    setColour(opts[(i + dir + opts.length) % opts.length]);
  };
  const load = (ex) => {
    setBands(ex.bands);
    setActive(ex.bands.length === 3 ? 2 : ex.bands.length - 2);
    setFlipped(false);
  };

  const line = d.ok ? decodeLine(d) : null;
  const [lo, hi] = d.ok ? range(d) : [0, 0];
  const bandIdxShown = (k) => (flipped ? n - 1 - k : k); // band index in `bands` for drawn position k

  const description = `A ${n}-band resistor with bands ${bands.join(', ')}${flipped ? ', turned round so it reads ' + shown.join(', ') : ''}. ${
    d.ok ? `Read left to right: ${line.digits} × 10^${line.exp} = ${line.value} ${line.tol}.` : `Read left to right it does not decode: ${d.error}.`
  } Read from the correct end it is ${formatOhms(right.ohms)} ±${right.tol} %.`;

  return (
    <FigureFrame
      title="Reading a resistor colour code"
      hint="Click a band, then pick its colour from the table. Then press “Turn it round” and read it from the wrong end."
      caption="Start at the band nearest an end: two (or three) digits, then the multiplier, then the wider tolerance band set apart at the far end. Read from the wrong end and you get nonsense, or worse, a believable wrong value."
      description={description}
      controls={
        <>
          <Segmented
            label="Bands"
            value={n}
            options={[
              { value: 3, label: '3' },
              { value: 4, label: '4' },
              { value: 5, label: '5' },
            ]}
            onChange={(v) => load(v === 3 ? EXAMPLES[4] : v === 5 ? EXAMPLES[3] : EXAMPLES[1])}
          />
          <Button primary={flipped} onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>
            {flipped ? 'Turn it back' : 'Turn it round'}
          </Button>
          <div className="fk-seg">
            <span className="fk-seg__label">Chapter examples</span>
            <div className="fk-seg__row">
              {EXAMPLES.map((e) => (
                <button key={e.id} type="button" className="fk-seg__btn" aria-pressed={!flipped && e.bands.join() === bands.join()} onClick={() => load(e)}>
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0 }}>
        <div style={{ flex: '1 1 420px', minWidth: 0, padding: '8px 10px' }}>
          <svg className="fk-svg" viewBox={`0 0 ${W} 196`} role="group" aria-label="Resistor with clickable colour bands">
            <line x1="14" x2="132" y1="78" y2="78" stroke="#9aa0a6" strokeWidth="5" strokeLinecap="round" />
            <line x1="468" x2="586" y1="78" y2="78" stroke="#9aa0a6" strokeWidth="5" strokeLinecap="round" />
            <path
              d="M130,48 Q130,30 152,30 L190,30 Q204,38 220,38 L380,38 Q396,38 410,30 L448,30 Q470,30 470,48 L470,108 Q470,126 448,126 L410,126 Q396,118 380,118 L220,118 Q204,118 190,126 L152,126 Q130,126 130,108 Z"
              fill={BODY}
              stroke="#b99a62"
              strokeWidth="2"
            />
            {shownPos.map((p, k) => {
              const i = bandIdxShown(k);
              const c = COLOURS[bands[i]];
              const isActive = i === active;
              const top = p.x < 200 || p.x > 400 ? 31 : 39;
              const h = p.x < 200 || p.x > 400 ? 94 : 78;
              const r = role[i];
              return (
                <g
                  key={k}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isActive}
                  aria-label={`Band ${i + 1}, ${ROLE_NAME[r]}: ${c.label}. Press to select; arrow keys change the colour.`}
                  style={{ cursor: 'pointer', outline: 'none' }}
                  onClick={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      cycle(1);
                    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      cycle(-1);
                    }
                  }}
                >
                  <rect x={p.x - p.w / 2 - 8} y="20" width={p.w + 16} height="118" fill="transparent" />
                  <rect x={p.x - p.w / 2} y={top} width={p.w} height={h} fill={c.hex ?? BODY} stroke={c.label === 'white' ? '#bbb' : 'none'} />
                  {isActive && <rect x={p.x - p.w / 2 - 5} y={top - 6} width={p.w + 10} height={h + 12} rx="5" fill="none" stroke={ui.accent} strokeWidth="3" />}
                  <text x={p.x} y="152" textAnchor="middle" fontSize="12" fontWeight={isActive ? 800 : 600} fill={isActive ? ui.accent : ui.ink2}>
                    {flipped ? '?' : SHORT[r]}
                  </text>
                  <text x={p.x} y="168" textAnchor="middle" fontSize="11" fill={isActive ? ui.accent : ui.ink2}>
                    {c.label}
                  </text>
                </g>
              );
            })}
            <g fill={ui.ink2}>
              <text x="20" y="188" fontSize="12" fontWeight="700">
                read this way →
              </text>
              {!flipped && n > 3 && (
                <text x="580" y="188" textAnchor="end" fontSize="12">
                  wider band, set apart: tolerance
                </text>
              )}
            </g>
          </svg>

          <div aria-live="polite" style={{ margin: '4px 4px 8px', padding: '10px 12px', borderRadius: 10, border: `1.5px solid ${d.ok && !flipped ? ui.ok : ui.bad}`, background: '#fffaf0' }}>
            {d.ok ? (
              <div style={{ fontSize: '1.25rem', fontWeight: 800 }} className="fk-num">
                {line.digits} × 10<sup>{line.exp}</sup> = {line.value} {line.tol}
              </div>
            ) : (
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: ui.bad }}>Does not decode: {d.error}.</div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '6px 0 2px' }}>
              {shown.map((name, k) => {
                const r = roles(n)[k];
                return (
                  <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 8px', borderRadius: 999, border: '1px solid #dfc59a', fontSize: '0.8rem', background: '#fff' }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: COLOURS[name].hex ?? BODY, border: '1px solid #8a7a68' }} />
                    {name} → <b className="fk-num">{bandMeaning(r, COLOURS[name])}</b>
                    <span style={{ color: ui.ink2 }}>({ROLE_NAME[r]})</span>
                  </span>
                );
              })}
            </div>
            <div style={{ fontSize: '0.88rem', color: ui.ink2, marginTop: 4 }}>
              {flipped
                ? d.ok
                  ? `Read from the wrong end this still looks valid, but the real value is ${formatOhms(right.ohms)} ±${right.tol} %. This is why the tolerance band is wider and set apart, and why you measure when it matters.`
                  : `You are reading from the wrong end. From the band nearest an end, it is ${formatOhms(right.ohms)} ±${right.tol} %.`
                : `Band ${active + 1} is the ${ROLE_NAME[activeRole]}${activeRole === 'digit' ? '' : ' band'}. Any part from ${formatOhms(lo)} to ${formatOhms(hi)} meets the ${line ? line.tol : ''} tolerance.`}
            </div>
          </div>
        </div>

        <div style={{ flex: '1 1 250px', maxWidth: 420, padding: '8px 12px 12px', borderLeft: '1px solid #dfc59a' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: ui.ink2, marginBottom: 4 }}>
            IEC 60062:2016 colour table · picking for band {active + 1} ({ROLE_NAME[activeRole]})
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: ui.ink2 }}>
                <th style={{ padding: '2px 4px' }}>Colour</th>
                {['digit', 'mult', 'tol'].map((r) => (
                  <th key={r} style={{ padding: '2px 4px', color: r === activeRole ? ui.accent : ui.ink2, borderBottom: r === activeRole ? `2px solid ${ui.accent}` : 'none' }}>
                    {r === 'digit' ? 'Digit' : r === 'mult' ? 'Multiplier' : 'Tolerance'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TABLE_ORDER.filter((c) => c !== 'none').map((name) => {
                const c = COLOURS[name];
                const ok = allowed(activeRole).includes(name);
                const current = bands[active] === name;
                return (
                  <tr
                    key={name}
                    onClick={() => ok && setColour(name)}
                    style={{ cursor: ok ? 'pointer' : 'default', opacity: ok ? 1 : 0.38, background: current ? '#fde3cc' : 'transparent' }}
                  >
                    <td style={{ padding: '1px 4px' }}>
                      <button
                        type="button"
                        disabled={!ok}
                        onClick={(e) => {
                          e.stopPropagation();
                          setColour(name);
                        }}
                        aria-label={`Set band ${active + 1} to ${name}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: 'inherit', fontWeight: current ? 800 : 600, background: 'none', border: 0, padding: '3px 0', minHeight: 26, cursor: ok ? 'pointer' : 'default', color: ui.ink }}
                      >
                        <span style={{ width: 16, height: 16, borderRadius: 4, background: c.hex, border: '1px solid #8a7a68', flex: 'none' }} />
                        {name}
                      </button>
                    </td>
                    <td className="fk-num" style={cell(activeRole === 'digit')}>{c.digit ?? '–'}</td>
                    <td className="fk-num" style={cell(activeRole === 'mult')}>{c.exp === null ? '–' : MULT_TEXT[c.exp]}</td>
                    <td className="fk-num" style={cell(activeRole === 'tol')}>{c.tol === null ? '–' : `±${c.tol} %`}</td>
                  </tr>
                );
              })}
              <tr style={{ opacity: 0.7 }}>
                <td style={{ padding: '3px 4px' }}>no band</td>
                <td style={cell(false)}>–</td>
                <td style={cell(false)}>–</td>
                <td className="fk-num" style={cell(false)}>±20 %</td>
              </tr>
            </tbody>
          </table>
          <div style={{ fontSize: '0.76rem', color: ui.ink2, marginTop: 6 }}>Pink (×10⁻³) was added in the 2016 edition. Web charts often get orange, yellow and grey tolerances wrong; this is the standard&apos;s table.</div>
        </div>
      </div>
    </FigureFrame>
  );
}

function cell(on) {
  return { padding: '1px 4px', fontWeight: on ? 800 : 400, color: on ? ui.ink : ui.ink2 };
}
