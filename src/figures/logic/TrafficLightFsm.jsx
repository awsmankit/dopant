import { useEffect, useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { KitStyle, ValueTag } from './circuitKit.jsx';
import { CYCLE, STATES, simulateTraffic, stateStart } from './trafficModel.js';

// Traffic-light controller: a 4-state Moore machine plus a tick counter, simulated at gate level
// (trafficModel.js). The learner clicks the tick button in the timer box to advance one second, clicks
// a state circle to jump to the start of that state, or clicks a second on the timeline.

const W = 720;
const H = 500;
const R = 46;
const POS = { NSG: [104, 118], NSY: [336, 118], EWG: [336, 310], EWY: [104, 310] };
const LAMP = { red: '#c8202f', yellow: '#e2a400', green: '#23874a' };
const STRIP_Y = 448;

function act(fn) {
  return {
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}

export default function TrafficLightFsm() {
  const snaps = useMemo(() => simulateTraffic(CYCLE), []);
  const [k, setK] = useState(0); // seconds since reset
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const s = snaps[k % CYCLE];
  const st = s.state;
  const prev = snaps[(k + CYCLE - 1) % CYCLE];
  const justMoved = k > 0 && prev.state.name !== st.name;

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => setK((x) => x + 1), reduced ? 1200 : 750);
    return () => clearInterval(id);
  }, [playing, reduced]);

  const tick = () => setK((x) => x + 1);
  const jump = (name) => {
    setPlaying(false);
    setK(stateStart(name));
  };
  const second = (k % CYCLE) + 1;
  const left = s.t + 1;

  return (
    <FigureFrame
      title="A traffic light is a state machine plus a counter"
      kind="interactive"
      hint="Click tick in the counter box to let one second pass; watch the counter run down to 0 and the state move on. Click a state circle to jump to it."
      caption="The counter measures time and the state machine decides what comes next: the state only changes on a tick where the counter has reached 0 (expired), and at that moment the counter is reloaded with the new state's duration − 1. One full cycle is 5 + 2 + 5 + 2 = 14 seconds."
      description={`Four-state Moore state machine NSG (00), NSY (01), EWG (11), EWY (10), each moving to the next on 'expired' and staying put otherwise, for 5, 2, 5 and 2 ticks of a 1 Hz tick. Now at second ${second} of 14: state ${st.name} (a b = ${st.code}), counter ${s.t}, expired = ${s.expired}. Lights: north-south ${st.ns}, east-west ${st.ew}. The outputs depend only on the state bits: NS red = a, EW red = not a, NS green = not a and not b, NS yellow = not a and b, EW green = a and b, EW yellow = a and not b.`}
      controls={
        <>
          <Readout label="State (a b)" value={`${st.name} (${st.code})`} />
          <Readout label="Counter" value={`${s.t}${s.expired ? ' · expired' : ''}`} tone={s.expired ? 'bad' : undefined} />
          <Readout label="Second of the cycle" value={`${second} of ${CYCLE}`} />
          <Button onClick={tick} primary>
            Tick (1 s)
          </Button>
          <Button onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Run'}</Button>
          <Button
            onClick={() => {
              setPlaying(false);
              setK(0);
            }}
          >
            Reset
          </Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Traffic-light state diagram, tick counter and lights">
        <KitStyle />
        <defs>
          <marker id="tl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink} />
          </marker>
          <marker id="tl-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.accent} />
          </marker>
        </defs>

        {/* transitions on "expired" */}
        {STATES.map((from, i) => {
          const to = STATES[(i + 1) % 4];
          const [x1, y1] = POS[from.name];
          const [x2, y2] = POS[to.name];
          const dx = Math.sign(x2 - x1);
          const dy = Math.sign(y2 - y1);
          const hot = from.name === st.name && s.expired === 1;
          const taken = justMoved && to.name === st.name;
          const col = hot || taken ? ui.accent : ui.ink;
          const lx = (x1 + x2) / 2 + (dy ? (dy > 0 ? 12 : -12) : 0);
          const ly = (y1 + y2) / 2 + (dx ? (dx > 0 ? -10 : 22) : 4);
          return (
            <g key={from.name}>
              <line
                x1={x1 + dx * (R + 2)}
                y1={y1 + dy * (R + 2)}
                x2={x2 - dx * (R + 4)}
                y2={y2 - dy * (R + 4)}
                stroke={col}
                strokeWidth={hot || taken ? 3.2 : 2}
                markerEnd={`url(#${hot || taken ? 'tl-arrow-hot' : 'tl-arrow'})`}
              />
              <text x={lx} y={ly} textAnchor={dy ? (dy > 0 ? 'start' : 'end') : 'middle'} fontSize="12" fontWeight="700" fill={col}>
                expired
              </text>
            </g>
          );
        })}

        {/* states */}
        {STATES.map((x) => {
          const [cx, cy] = POS[x.name];
          const on = x.name === st.name;
          const top = cy < 200;
          const loopY = top ? cy - R - 30 : cy + R + 30;
          const loopHot = on && s.expired === 0;
          return (
            <g key={x.name} className="lg-click" role="button" tabIndex={0} aria-label={`Jump to state ${x.name} (${x.label})`} aria-pressed={on} {...act(() => jump(x.name))}>
              {/* self-loop: not expired */}
              <path
                d={top ? `M${cx - 18},${cy - R + 4} C${cx - 40},${loopY - 10} ${cx + 40},${loopY - 10} ${cx + 18},${cy - R + 3}` : `M${cx - 18},${cy + R - 4} C${cx - 40},${loopY + 10} ${cx + 40},${loopY + 10} ${cx + 18},${cy + R - 3}`}
                fill="none"
                stroke={loopHot ? ui.accent : ui.ink2}
                strokeWidth={loopHot ? 2.6 : 1.6}
                markerEnd={`url(#${loopHot ? 'tl-arrow-hot' : 'tl-arrow'})`}
              />
              <text x={cx} y={top ? loopY - 16 : loopY + 24} textAnchor="middle" fontSize="11" fill={loopHot ? ui.accent : ui.ink2} fontWeight={loopHot ? 700 : 400}>
                not expired · {x.ticks} ticks
              </text>
              <circle cx={cx} cy={cy} r={R + 6} fill={ui.accent} className="lg-click__hover" opacity="0" />
              <circle cx={cx} cy={cy} r={R} fill={on ? '#fff3df' : '#fffaf0'} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 3.4 : 1.8} />
              <circle className="lg-click__focus" cx={cx} cy={cy} r={R + 5} fill="none" stroke={ui.accent} strokeWidth="2.5" strokeDasharray="4 3" />
              <text x={cx} y={cy - 16} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>
                {x.name}
              </text>
              <text x={cx} y={cy - 1} textAnchor="middle" fontSize="11" fill={ui.ink2} className="fk-num">
                ab = {x.code}
              </text>
              {[
                ['NS', x.ns],
                ['EW', x.ew],
              ].map(([road, c], j) => (
                <g key={road}>
                  <circle cx={cx - 22 + j * 34} cy={cy + 20} r="6.5" fill={LAMP[c]} />
                  <text x={cx - 13 + j * 34} y={cy + 24} fontSize="10" fontWeight="700" fill={ui.ink2}>
                    {road}
                  </text>
                </g>
              ))}
            </g>
          );
        })}

        {/* tick counter */}
        <g>
          <rect x={158} y={176} width={124} height={92} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
          <text x={220} y={193} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
            tick counter
          </text>
          <text x={196} y={228} textAnchor="middle" fontSize="30" fontWeight="800" fill={s.expired ? ui.accent : ui.ink} className="fk-num">
            {s.t}
          </text>
          <text x={240} y={212} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>
            expired
          </text>
          <ValueTag x={240} y={225} value={s.expired} size={16} />
          <g className="lg-click" role="button" tabIndex={0} aria-label="Tick: let one second pass" {...act(tick)}>
            <rect x={174} y={240} width={92} height={22} rx="11" fill={ui.accent} />
            <rect className="lg-click__focus" x={170} y={236} width={100} height={30} rx="14" fill="none" stroke={ui.ink} strokeWidth="2" />
            <text x={220} y={255} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
              tick ▸ 1 s
            </text>
          </g>
          <text x={220} y={286} textAnchor="middle" fontSize="10" fill={ui.ink2}>
            {justMoved ? `state changed: loaded ${s.t} (${st.ticks} ticks − 1)` : s.expired ? 'expired: next tick moves on' : `moves on after ${left} more tick${left === 1 ? '' : 's'}`}
          </text>
        </g>

        {/* the lights, driven by the decoded outputs */}
        <g transform="translate(470 30)">
          <text x={0} y={10} fontSize="12" fontWeight="800" fill={ui.ink}>
            Outputs decoded from a b only (Moore)
          </text>
          <text x={0} y={34} fontSize="12" fill={ui.ink2}>
            state register
          </text>
          <text x={100} y={34} fontSize="12" fontWeight="700" fill={ui.ink}>
            a
          </text>
          <ValueTag x={122} y={30} value={s.a} size={17} />
          <text x={146} y={34} fontSize="12" fontWeight="700" fill={ui.ink}>
            b
          </text>
          <ValueTag x={168} y={30} value={s.b} size={17} />
          {[
            ['North–south', 'ns', 0],
            ['East–west', 'ew', 124],
          ].map(([name, road, ox]) => (
            <g key={road} transform={`translate(${ox} 52)`}>
              <text x={34} y={10} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ink}>
                {name}
              </text>
              <rect x={14} y={18} width={40} height={106} rx="10" fill="#3b2c20" />
              {['red', 'yellow', 'green'].map((c, j) => {
                const out = s.outs[`${road}${c[0].toUpperCase()}${c.slice(1)}`];
                return <circle key={c} cx={34} cy={38 + j * 33} r="12" fill={LAMP[c]} opacity={out ? 1 : 0.18} style={{ transition: 'opacity 200ms' }} />;
              })}
            </g>
          ))}
          {[
            ['NS red', 'a', 'nsRed'],
            ['NS yellow', '¬a·b', 'nsYellow'],
            ['NS green', '¬a·¬b', 'nsGreen'],
            ['EW red', '¬a', 'ewRed'],
            ['EW yellow', 'a·¬b', 'ewYellow'],
            ['EW green', 'a·b', 'ewGreen'],
          ].map(([name, eq, key], j) => {
            const col = j < 3 ? 0 : 124;
            const y = 206 + (j % 3) * 24;
            return (
              <g key={key}>
                <ValueTag x={col + 8} y={y - 4} value={s.outs[key]} size={16} />
                <text x={col + 22} y={y} fontSize="11.5" fill={ui.ink}>
                  {name} = <tspan fontWeight="700">{eq}</tspan>
                </text>
              </g>
            );
          })}
        </g>

        {/* timeline of one 14-second cycle */}
        <text x={20} y={STRIP_Y - 14} fontSize="12" fontWeight="800" fill={ui.ink}>
          One cycle, second by second (click a second to jump)
        </text>
        {snaps.slice(0, CYCLE).map((sn, i) => {
          const cw = (W - 40) / CYCLE;
          const x = 20 + i * cw;
          const on = i === k % CYCLE;
          const lamp = sn.state.ns !== 'red' ? sn.state.ns : sn.state.ew;
          return (
            <g key={i} className="lg-click" role="button" tabIndex={0} aria-label={`Jump to second ${i + 1}, state ${sn.state.name}`} {...act(() => { setPlaying(false); setK(i); })}>
              <rect x={x + 1} y={STRIP_Y} width={cw - 2} height={30} rx="4" fill={LAMP[lamp]} opacity={on ? 1 : 0.35} />
              <rect className="lg-click__focus" x={x - 1} y={STRIP_Y - 2} width={cw + 2} height={34} rx="5" fill="none" stroke={ui.ink} strokeWidth="2" />
              <text x={x + cw / 2} y={STRIP_Y + 13} textAnchor="middle" fontSize="10" fontWeight="800" fill={lamp === 'yellow' ? ui.ink : '#fff'}>
                {sn.state.name}
              </text>
              <text x={x + cw / 2} y={STRIP_Y + 25} textAnchor="middle" fontSize="9.5" fill={lamp === 'yellow' ? ui.ink : '#fff'} className="fk-num">
                t={sn.t}
              </text>
              {on && <path d={`M${x + cw / 2 - 6},${STRIP_Y + 44} l6,-8 l6,8 Z`} fill={ui.accent} />}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
