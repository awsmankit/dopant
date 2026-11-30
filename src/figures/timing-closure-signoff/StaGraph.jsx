import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { GATE_STEPS, GRAPH, countPaths, propagate } from './signoffModel.js';
import { Flop } from './parts.jsx';
import { signedPs, useWidth } from './format.js';

// Aha: STA never runs a test. One pass through the netlist gives every gate an arrival time (latest input
// plus its own delay), so every path is covered, and the worst path into a flip-flop is found by walking
// back along the latest inputs.

const ROWS = { A: 44, B: 126, C: 208, g1: 69, g2: 151, g3: 233, g4: 110, g5: 192, g6: 139, X: 139, Y: 221 };
const COL = { A: 0, B: 0, C: 0, g1: 1, g2: 1, g3: 1, g4: 2, g5: 2, g6: 3, X: 4, Y: 4 };
const PATH_COUNT = countPaths(GRAPH);

export default function StaGraph() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [delays, setDelays] = useState({});
  const [end, setEnd] = useState('X');
  const res = propagate(GRAPH, delays);
  const sel = res.ends.find((e) => e.id === end);
  const onPath = new Set(sel.path);

  const W = narrow ? 380 : 720;
  const H = 276;
  const fw = narrow ? 34 : 44; // flop width
  const gw = narrow ? 48 : 64; // gate width
  const gh = 34;
  const left = 4;
  const right = W - fw - 4;
  const colX = (c) => (c === 0 ? left : c === 4 ? right : left + fw + ((right - left - fw - gw) * c) / 4 + (c === 3 ? 0 : 0));
  const box = (id) => {
    const c = COL[id];
    const isFlop = c === 0 || c === 4;
    const w = isFlop ? fw : gw;
    const h = isFlop ? 46 : gh;
    const x = colX(c);
    return { x, y: ROWS[id] - h / 2, w, h, cx: x + w / 2, cy: ROWS[id] };
  };
  const wires = [];
  for (const g of GRAPH.gates) for (const i of g.ins) wires.push([i, g.id]);
  for (const e of GRAPH.ends) for (const i of GRAPH.endIns[e]) wires.push([i, e]);
  const delayOf = (g) => delays[g.id] ?? g.delay;
  const bump = (g, dir = 1) => {
    const d = delayOf(g);
    const next =
      dir > 0
        ? (GATE_STEPS.find((s) => s > d) ?? GATE_STEPS[0])
        : (GATE_STEPS.findLast((s) => s < d) ?? GATE_STEPS.at(-1));
    setDelays((d) => ({ ...d, [g.id]: next }));
  };
  const fs = narrow ? 10.5 : 11.5;

  return (
    <FigureFrame
      title="Static timing: one pass covers every path"
      kind="interactive"
      hint="Click a gate to make it slower (it wraps back to fast). Click X or Y to trace the worst path into it."
      caption="Each gate's output arrives at its latest input's arrival plus its own delay. One pass through the netlist gives every point its arrival time, so all paths are checked without a single test pattern. The worst path into a flip-flop is found by walking back along the latest inputs."
      illustrative="a toy netlist with round delays in picoseconds; clock-to-Q 200 ps, setup time 70 ps, a 1,000 ps clock and no clock skew."
      description={`Three launch flip-flops A, B, C feed six gates into capture flip-flops X and Y. Gate delays: ${GRAPH.gates.map((g) => `${g.id} ${delayOf(g)} ps`).join(', ')}. Arrival at X ${res.ends[0].arrival} ps, slack ${signedPs(res.ends[0].slack)}; at Y ${res.ends[1].arrival} ps, slack ${signedPs(res.ends[1].slack)}. Worst path into ${end}: ${sel.path.join(' → ')}. The netlist has ${PATH_COUNT} start-to-end paths.`}
      controls={
        <>
          <Readout label="Required at X and Y" value="1000 − 70 = 930 ps" />
          {res.ends.map((e) => (
            <Readout key={e.id} label={`Slack at ${e.id}`} value={signedPs(e.slack)} tone={e.slack >= 0 ? 'good' : 'bad'} />
          ))}
          <Readout label="Paths covered" value={`all ${PATH_COUNT}, in one pass`} />
          <Button onClick={() => setDelays({})}>Reset delays</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A small netlist with the arrival time at every gate">
          {wires.map(([a, b]) => {
            const s = box(a);
            const d = box(b);
            const hot = onPath.has(a) && (onPath.has(b) || b === end) && (b === end ? sel.path.at(-1) === a : sel.path.indexOf(b) === sel.path.indexOf(a) + 1);
            const x1 = s.x + s.w;
            const x2 = d.x;
            const mx = (x1 + x2) / 2;
            return (
              <path key={`${a}-${b}`} d={`M${x1},${s.cy} C${mx},${s.cy} ${mx},${d.cy} ${x2},${d.cy}`} fill="none" stroke={hot ? ui.accent : ui.ink2} strokeWidth={hot ? 3 : 1.4} opacity={hot ? 1 : 0.7} />
            );
          })}
          {GRAPH.starts.map((s) => {
            const b = box(s);
            return (
              <g key={s}>
                <Flop x={b.x} y={b.y} w={b.w} h={b.h} label={s} fs={fs + 1} hot={onPath.has(s)} />
                <text x={b.x + b.w + 3} y={b.y - 3} fontSize={fs - 1} fill={ui.ink2} className="fk-num">{narrow ? res.at[s] : `at ${res.at[s]}`}</text>
              </g>
            );
          })}
          {GRAPH.gates.map((g) => {
            const b = box(g.id);
            const hot = onPath.has(g.id);
            return (
              <g
                key={g.id}
                role="button"
                tabIndex={0}
                aria-label={`Gate ${g.id}, delay ${delayOf(g)} ps, output arrives at ${res.at[g.id]} ps. Press to make it slower.`}
                onClick={() => bump(g)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); bump(g); }
                  if (e.key === 'ArrowDown') { e.preventDefault(); bump(g, -1); }
                }}
                style={{ cursor: 'pointer' }}
                className="fk-drag"
              >
                <rect x={b.x - 3} y={b.y - 3} width={b.w + 6} height={b.h + 6} rx="9" fill={ui.accent} opacity="0.14" className="fk-drag__halo" />
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="7" fill={hot ? '#fde3cc' : '#fffaf0'} stroke={hot ? ui.accent : ui.ink} strokeWidth={hot ? 2.4 : 1.6} />
                <text x={b.cx} y={b.cy - 2} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{g.id}</text>
                <text x={b.cx} y={b.cy + 11} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink} className="fk-num">{delayOf(g)}</text>
                <text x={b.x + b.w} y={b.y - 4} textAnchor="end" fontSize={fs - 0.5} fontWeight="700" fill={hot ? ui.accent : ui.ink2} className="fk-num">
                  {narrow ? res.at[g.id] : `at ${res.at[g.id]}`}
                </text>
              </g>
            );
          })}
          {res.ends.map((e) => {
            const b = box(e.id);
            const ok = e.slack >= 0;
            const active = e.id === end;
            return (
              <g
                key={e.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`Capture flip-flop ${e.id}: data arrives at ${e.arrival} ps, slack ${signedPs(e.slack)}. Press to trace its worst path.`}
                onClick={() => setEnd(e.id)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setEnd(e.id); } }}
                style={{ cursor: 'pointer' }}
              >
                <Flop x={b.x} y={b.y} w={b.w} h={b.h} label={e.id} fs={fs + 1} hot={active} />
                <text x={b.x + b.w} y={b.y - 5} textAnchor="end" fontSize={fs - 0.5} fontWeight="800" fill={ok ? ui.ok : ui.bad} className="fk-num">
                  {signedPs(e.slack)}
                </text>
              </g>
            );
          })}
          <text x={left} y={H - 6} fontSize={fs - 1} fill={ui.ink2}>{narrow ? 'Above: arrival time (ps). Inside: delay.' : 'Numbers above each box: arrival time in ps. Inside a gate: its delay.'}</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
