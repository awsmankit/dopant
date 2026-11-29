import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { TIMELINE_MS, DELAY_READS, BLINK_HALF_MS, noticePress, cyclesIn } from './mcuModel.js';

// Two sketches blink the same LED and watch the same button. One waits with delay(500), so it can only
// read the button between waits; the other checks millis() on every pass of loop(). Drag the button
// press along the time line, and stretch it, to see which sketch notices it and how late.

const DEFAULT = { start: 1150, len: 300 };
const MIN_LEN = 50;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snap10 = (v) => Math.round(v / 10) * 10;
const HALO = { stroke: ui.paper, strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round' };

export default function DelayVsMillis() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [press, setPress] = useState(DEFAULT);
  const res = noticePress(press.start, press.len);

  const W = narrow ? 420 : 680;
  const fs = narrow ? 13.5 : 12.5;
  const L = 24;
  const R = W - 24;
  const xt = (ms) => L + (ms / TIMELINE_MS) * (R - L);
  const msAt = (x) => ((x - L) / (R - L)) * TIMELINE_MS;
  const Y = { press: 46, r1: 132, r2: 236, axis: 318 };
  const lane = 40;
  const H = Y.axis + 34;
  const end = press.start + press.len;

  const setStart = (ms) => setPress((p) => ({ ...p, start: clamp(snap10(ms), 0, TIMELINE_MS - p.len) }));
  const setEnd = (ms) => setPress((p) => ({ ...p, len: clamp(snap10(ms) - p.start, MIN_LEN, TIMELINE_MS - p.start) }));
  const b = res.blocking;
  const delayText = b.noticed ? `noticed ${b.waitMs} ms late` : 'missed: never read while held';

  return (
    <FigureFrame
      title="delay() blocks everything; millis() keeps checking"
      kind="interactive"
      hint="Drag the button press along the time line, and drag its right end to make it longer or shorter."
      caption="Both sketches blink the LED the same way. The delay() sketch is stuck inside delay() for 500 ms at a time, so it can only look at the button once a second. The millis() sketch asks the time on every pass of loop() and looks at the button every pass too."
      illustrative="the delay() sketch reads the button once at the top of loop(); the millis() sketch is assumed to finish each pass of loop() in well under 1 ms."
      description={`A button is held from ${press.start} to ${end} ms. The delay() sketch reads it only at 0, 1000, 2000 and 3000 ms: ${delayText}. The millis() sketch notices it at once.`}
      controls={
        <>
          <Readout label="Button held" value={`${press.len} ms`} />
          <Readout label="delay() sketch" value={b.noticed ? `${b.waitMs} ms late` : 'missed'} tone={b.noticed && b.waitMs < 100 ? 'good' : 'bad'} />
          <Readout label="millis() sketch" value="at once" tone="good" />
          <Button onClick={() => setPress(DEFAULT)}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two timelines comparing a delay() sketch and a millis() sketch">
        {/* time grid */}
        {[0, 500, 1000, 1500, 2000, 2500, 3000].map((ms) => (
          <g key={ms}>
            <line x1={xt(ms)} x2={xt(ms)} y1={Y.press - 8} y2={Y.axis} stroke={ui.grid} />
            {(!narrow || ms % 1000 === 0) && (
              <text x={xt(ms)} y={Y.axis + 16} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{ms}</text>
            )}
          </g>
        ))}
        <text x={R} y={Y.axis + 32} textAnchor="end" fontSize={fs} fill={ui.ink2}>time (ms)</text>

        {/* the button press */}
        <text x={L} y={Y.press - 14} fontSize={fs} fontWeight="700" fill={ui.ink}>button held</text>
        <rect x={xt(press.start)} y={Y.press} width={xt(end) - xt(press.start)} height="24" rx="5" fill={ui.accent} opacity="0.85" />
        {[res.blocking.noticed && res.blocking.at, press.start].map((at, i) =>
          at === false ? null : (
            <line key={i} x1={xt(at)} x2={xt(at)} y1={Y.press + 24} y2={(i === 0 ? Y.r1 : Y.r2) + lane / 2} stroke={ui.ok} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
          ),
        )}

        {/* lane 1: delay() */}
        <text x={L} y={Y.r1 - 12} fontSize={fs} fontWeight="700" fill={ui.ink} {...HALO}>
          delay() sketch
          <tspan fontWeight="400" fill={b.noticed ? ui.ok : ui.bad} dx="10">{delayText}</tspan>
        </text>
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <g key={k}>
            <rect x={xt(k * BLINK_HALF_MS) + 1.5} y={Y.r1} width={xt(BLINK_HALF_MS) - L - 3} height={lane} rx="4" fill="#c9b48e" opacity="0.55" />
            <text x={xt(k * BLINK_HALF_MS + BLINK_HALF_MS / 2)} y={Y.r1 + lane / 2 + 4} textAnchor="middle" fontSize={narrow ? 11 : 12} fill={ui.ink2}>
              {narrow ? 'wait' : 'delay(500)'}
            </text>
          </g>
        ))}
        {DELAY_READS.map((ms) => {
          const hit = b.noticed && b.at === ms;
          return (
            <g key={ms} transform={`translate(${xt(ms)} ${Y.r1 + lane / 2})`}>
              <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)" fill={hit ? ui.ok : signal.low} stroke="#fff" strokeWidth="1.5" />
            </g>
          );
        })}
        <text x={L} y={Y.r1 + lane + 18} fontSize={fs - 1} fill={ui.ink2} {...HALO}>
          {narrow ? `◆ reads the button. Each wait: ${cyclesIn(BLINK_HALF_MS) / 1e6} million cycles.` : `◆ reads the button. Each wait is ${cyclesIn(BLINK_HALF_MS) / 1e6} million clock cycles doing nothing else.`}
        </text>

        {/* lane 2: millis() */}
        <text x={L} y={Y.r2 - 12} fontSize={fs} fontWeight="700" fill={ui.ink} {...HALO}>
          millis() sketch
          <tspan fontWeight="400" fill={ui.ok} dx="10">noticed at once</tspan>
        </text>
        <rect x={L} y={Y.r2} width={R - L} height={lane} rx="4" fill="#fffaf0" stroke={ui.grid} />
        {Array.from({ length: Math.floor((R - L) / 6) }, (_, i) => (
          <line key={i} x1={L + 3 + i * 6} x2={L + 3 + i * 6} y1={Y.r2 + 8} y2={Y.r2 + lane - 8} stroke={signal.low} strokeWidth="1.5" opacity="0.6" />
        ))}
        <circle cx={xt(press.start)} cy={Y.r2 + lane / 2} r="8" fill={ui.ok} stroke="#fff" strokeWidth="2" />
        <text x={L} y={Y.r2 + lane + 18} fontSize={fs - 1} fill={ui.ink2} {...HALO}>
          {narrow ? 'each tick: one pass of loop()' : 'each tick is one pass of loop(): check millis(), read the button, toggle the LED when 500 ms are up'}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={xt(press.start)}
          y={Y.press + 12}
          axis="x"
          label="Button press start"
          valueText={`${press.start} ms`}
          onDrag={({ x }) => setStart(msAt(x))}
          onStep={(dir, big) => setStart(press.start + dir * (big ? 250 : 50))}
        />
        <DragHandle
          svgRef={svgRef}
          x={xt(end)}
          y={Y.press + 12}
          axis="x"
          label="Button press end"
          valueText={`held ${press.len} ms`}
          onDrag={({ x }) => setEnd(msAt(x))}
          onStep={(dir, big) => setEnd(end + dir * (big ? 250 : 50))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-10" width="10" height="20" rx="3" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
