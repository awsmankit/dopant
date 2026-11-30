import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { CodeLine, CodePanel, FlipFlopBox, LineStyle } from './hdlParts.jsx';
import { MONO } from './hdlStyle.js';
import { LATCH_EVENTS, LATCH_START, latchTrace } from './hdlModel.js';

// always @* with and without its else branch. With it, y = en AND d (a gate). Without it, y must keep
// its old value whenever en is 0, so the hardware is a latch. Both versions see the same input history.

const KEEP = 10;
const GATE = { x: 150, y: 52, w: 40, h: 36 };
const LATCH = { x: 146, y: 44, w: 52, h: 54 };

export default function MissingElse() {
  const [hasElse, setHasElse] = useState(false);
  const [hist, setHist] = useState({ base: LATCH_START, held: 0, events: LATCH_EVENTS });
  const { waves, end, rows } = latchTrace(hist.events, hist.base, hist.held);
  const now = rows[rows.length - 1];
  const y = hasElse ? now.withElse : now.noElse;
  const remembering = !hasElse && now.en === 0 && now.noElse !== now.withElse;

  const act = (ev) =>
    setHist((h) => {
      const events = [...h.events, ev];
      if (events.length <= KEEP) return { ...h, events };
      const first = latchTrace([events[0]], h.base, h.held).rows[1];
      return { base: { d: first.d, en: first.en }, held: first.noElse, events: events.slice(1) };
    });
  const toggleElse = () => setHasElse((v) => !v);

  const code = [
    { t: 'reg y;' },
    { t: 'always @* begin' },
    { t: '  if (en)' },
    { t: '    y = d;' },
    { t: '  else', els: true },
    { t: "    y = 1'b0;", els: true },
    { t: 'end' },
  ];

  const pins = gatePins('AND', GATE.x, GATE.y, GATE.w, GATE.h);
  const dY = hasElse ? pins.ins[0][1] : LATCH.y + 13;
  const enY = hasElse ? pins.ins[1][1] : LATCH.y + LATCH.h - 13;
  const inX = hasElse ? GATE.x : LATCH.x;
  const outP = hasElse ? pins.out : [LATCH.x + LATCH.w, LATCH.y + 13];

  const waveRows = [
    { label: 'en', wave: waves.en },
    { label: 'd', wave: waves.d },
    { label: 'y, with else', wave: waves.withElse },
    { label: 'y, no else', wave: waves.noElse },
  ];

  const text = hasElse
    ? 'Every path sets y, so this is plain logic: y = en AND d, one gate. When en is 0, y is 0.'
    : remembering
      ? `en is 0 and no line sets y, so y keeps its old value, ${now.noElse}. Keeping a value needs storage: the tool builds a latch you did not ask for.`
      : 'With no else, nothing sets y when en is 0, so y must keep its old value. Keeping a value needs storage: a latch. Click en to 0 after d is 1 to see it remember.';

  return (
    <FigureFrame
      title="A missing else builds a latch"
      kind="interactive"
      hint="Click the else lines to put them back or take them out, and click d and en to change the inputs."
      caption="In always @*, an output that is not set on every path must remember its old value, and remembering needs a latch. Setting y in every branch (or giving it a default first) keeps the block plain logic."
      illustrative="the latch starts at 0 here; in a simulator an unset latch starts as X."
      description={`The code is always @* begin if (en) y = d; ${hasElse ? "else y = 1'b0; " : ''}end. ${hasElse ? 'With the else this is an AND gate of en and d.' : 'Without the else this is a latch: y follows d while en is 1 and holds while en is 0.'} Now en = ${now.en}, d = ${now.d}, y = ${y}. Over the recorded inputs, y with else is ${rows.map((r) => r.withElse).join(', ')} and y without else is ${rows.map((r) => r.noElse).join(', ')}.`}
      controls={<Button onClick={() => setHist({ base: LATCH_START, held: 0, events: LATCH_EVENTS })}>Back to the start</Button>}
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'center' }}>
        <CodePanel label="An always @* block; the two else lines are buttons" title={hasElse ? 'Every path sets y' : 'No else: one path sets nothing'} style={{ flex: '1 1 220px' }}>
          {code.map((l, i) =>
            l.els ? (
              <CodeLine
                key={i}
                n={i + 1}
                struck={!hasElse}
                onClick={toggleElse}
                label={hasElse ? `Line ${i + 1}: ${l.t.trim()}. Click to take the else branch out.` : `Line ${i + 1}, removed: ${l.t.trim()}. Click to put the else branch back.`}
                note={i === 4 ? (hasElse ? 'click to remove' : 'click to restore') : undefined}
              >
                {l.t}
              </CodeLine>
            ) : (
              <CodeLine key={i} n={i + 1}>
                {l.t}
              </CodeLine>
            ),
          )}
        </CodePanel>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox="0 0 300 150" role="group" aria-label={hasElse ? 'The hardware: an AND gate' : 'The hardware: a latch'} style={{ maxWidth: 420 }}>
            <KitStyle />
            <Wire points={[[49, 40], [110, 40], [110, dY], [inX, dY]]} value={now.d} />
            <Wire points={[[49, 104], [120, 104], [120, enY], [inX, enY]]} value={now.en} />
            {hasElse ? (
              <Gate type="AND" {...GATE} value={y} />
            ) : (
              <>
                <FlipFlopBox x={LATCH.x} y={LATCH.y} w={LATCH.w} h={LATCH.h} latch highlight={remembering} />
                <text x={LATCH.x + LATCH.w / 2} y={LATCH.y + LATCH.h + 16} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.bad}>
                  latch
                </text>
              </>
            )}
            <Wire points={[outP, [250, outP[1]]]} value={y} />
            <ValueTag x={262} y={outP[1]} value={y} size={20} />
            <text x={262} y={outP[1] - 16} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
              y
            </text>
            {remembering && (
              <text x={262} y={outP[1] + 28} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.bad}>
                held
              </text>
            )}
            <InputSwitch x={38} y={40} size={22} value={now.d} label="d" name="Input d" onToggle={() => act('d')} />
            <InputSwitch x={38} y={104} size={22} value={now.en} label="en" name="Input en" onToggle={() => act('en')} />
          </svg>
        </div>
      </div>
      <div className={`fk-panel ${hasElse ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{hasElse ? 'Plain logic: an AND gate' : 'An accidental latch'}</p>
        <p>{text}</p>
      </div>
      <svg className="fk-svg" viewBox="0 0 400 160" role="img" aria-label={`Waveform of the recorded inputs. y with else: ${rows.map((r) => r.withElse).join(', ')}. y without else: ${rows.map((r) => r.noElse).join(', ')}.`} style={{ marginTop: 4, maxWidth: 620, display: 'block', marginInline: 'auto' }}>
        <text x={8} y={16} fontSize="12" fontWeight="800" fill={ui.ink}>
          The same inputs, both versions
        </text>
        <LevelLegend x={256} y={16} />
        <WaveStrip rows={waveRows} t0={0} t1={Math.max(end, 8)} x0={8} x1={392} y0={30} rowH={29} traceH={15} labelW={92} tick={2} highlightRows={[hasElse ? 2 : 3]} />
      </svg>
    </FigureFrame>
  );
}
