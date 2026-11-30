import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow, useWideScreen } from './useNarrow.js';
import { initialSystem, access, describe, coherentValue, CHAPTER_TRACE, STATE_INFO, BUS_WORDS } from './mesiModel.js';

// MESI for one line (variable A) shared by three cores. The learner clicks Read or Write on a core;
// the caches, the bus and the state diagram show which transitions that access caused, using the
// tested stable-state model in mesiModel.js.

const CORES = 3;
const STATE_COLOR = { M: '#8e1f6b', E: '#2a6b43', S: '#b38600', I: '#8a7a68' };
const LOCAL = ui.accent;
const REMOTE = ui.blue;

// State diagram geometry (its own viewBox so the two panels can stack on a phone).
const NODE = { M: [320, 134], I: [348, 372], S: [92, 500], E: [548, 500] };
const R = 30;
const ARCS = [
  { id: 'I-E-local', from: 'I', to: 'E', kind: 'local', bend: 20, label: ['read,', 'no other copy'] },
  { id: 'I-S-local', from: 'I', to: 'S', kind: 'local', bend: 20, label: ['read,', 'others have it'] },
  { id: 'I-M-local', from: 'I', to: 'M', kind: 'local', bend: 20, label: ['write: read', 'for ownership'], pos: [322, 300, 'end'] },
  { id: 'E-M-local', from: 'E', to: 'M', kind: 'local', bend: -22, label: ['write, silent', '(no bus)'] },
  { id: 'S-M-local', from: 'S', to: 'M', kind: 'local', bend: 20, label: ['write:', 'upgrade'], pos: [150, 372, 'end'] },
  { id: 'E-S-remote', from: 'E', to: 'S', kind: 'remote', bend: 0, label: ['remote read'] },
  { id: 'E-I-remote', from: 'E', to: 'I', kind: 'remote', bend: 20, label: ['remote', 'write'] },
  { id: 'S-I-remote', from: 'S', to: 'I', kind: 'remote', bend: 20, label: ['remote', 'write'], pos: [232, 404, 'middle'] },
  { id: 'M-S-remote', from: 'M', to: 'S', kind: 'remote', bend: 8, label: ['remote read:', 'write back'], pos: [226, 214, 'end'] },
  { id: 'M-I-remote', from: 'M', to: 'I', kind: 'remote', bend: 20, label: ['remote write:', 'supply data'] },
];
// Self loops: direction (unit vector) the loop sticks out of the node.
const LOOPS = [
  { id: 'M-M-local', node: 'M', kind: 'local', dir: [0, -1], label: ['read or write (hit)'] },
  { id: 'E-E-local', node: 'E', kind: 'local', dir: [0.3, 1], label: ['read (hit)'] },
  { id: 'S-S-local', node: 'S', kind: 'local', dir: [0.3, 1], label: ['read (hit)'] },
  { id: 'S-S-remote', node: 'S', kind: 'remote', dir: [-0.6, -0.8], label: ['remote', 'read'] },
];

function arcGeometry({ from, to, bend }) {
  const [ax, ay] = NODE[from];
  const [bx, by] = NODE[to];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  const nx = dy / len;
  const ny = -dx / len; // left of the direction of travel
  const cx = (ax + bx) / 2 + nx * bend * 2;
  const cy = (ay + by) / 2 + ny * bend * 2;
  const trim = (px, py, r) => {
    const l = Math.hypot(cx - px, cy - py);
    return [px + ((cx - px) / l) * r, py + ((cy - py) / l) * r];
  };
  const [sx, sy] = trim(ax, ay, R + 2);
  const [ex, ey] = trim(bx, by, R + 7);
  const at = (t) => [(1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t * t * ex, (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t * t * ey];
  return { d: `M${sx},${sy} Q${cx},${cy} ${ex},${ey}`, at, nx, ny };
}

function loopGeometry({ node, dir }) {
  const [x, y] = NODE[node];
  const [ux, uy] = dir;
  const px = -uy;
  const py = ux;
  const s = [x + (ux * 0.7 + px * 0.7) * R, y + (uy * 0.7 + py * 0.7) * R];
  const e = [x + (ux * 0.7 - px * 0.7) * (R + 6), y + (uy * 0.7 - py * 0.7) * (R + 6)];
  const c1 = [x + (ux * 2.2 + px * 1.1) * R, y + (uy * 2.2 + py * 1.1) * R];
  const c2 = [x + (ux * 2.2 - px * 1.1) * R, y + (uy * 2.2 - py * 1.1) * R];
  return { d: `M${s[0]},${s[1]} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${e[0]},${e[1]}`, lx: x + ux * 2.45 * R, ly: y + uy * 2.45 * R + (uy > 0 ? 6 : -4), ux };
}

function activeArcs(step) {
  const map = new Map();
  if (!step) return map;
  for (const m of step.moves) {
    const id = `${m.from}-${m.to}-${m.kind}`;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(m.core);
  }
  return map;
}

function Label({ x, y, lines, anchor, on, color, cores, big }) {
  if (big && !on) return null;
  const fs = big ? 21 : 15;
  const all = on ? [...lines, `(${cores.map((c) => `core ${c}`).join(', ')})`] : lines;
  const y0 = y - ((all.length - 1) * fs) / 2 + 4;
  return (
    <text
      x={x}
      y={y0}
      textAnchor={anchor}
      fontSize={fs}
      fontWeight={on ? 800 : 600}
      fill={on ? color : ui.ink2}
      stroke={ui.paper}
      strokeWidth="4"
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {all.map((t, i) => (
        <tspan key={i} x={x} dy={i ? fs : 0}>
          {t}
        </tspan>
      ))}
    </text>
  );
}

function StateDiagram({ step, states, narrow }) {
  const active = activeArcs(step);
  const arcColor = (kind, on) => (on ? (kind === 'local' ? LOCAL : REMOTE) : '#b9a487');
  const anchorFor = (nx) => (Math.abs(nx) < 0.35 ? 'middle' : nx > 0 ? 'start' : 'end');
  return (
    <svg className="fk-svg" viewBox="0 0 640 622" role="img" aria-label="MESI state diagram with the transitions of the last access highlighted" style={{ flex: '1 1 340px', minWidth: 0, maxWidth: 640 }}>
      <defs>
        {[['l', LOCAL], ['r', REMOTE], ['o', '#b9a487']].map(([k, c]) => (
          <marker key={k} id={`mesi-arrow-${k}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={c} />
          </marker>
        ))}
      </defs>
      <text x="12" y={narrow ? 24 : 20} fontSize={narrow ? 22 : 17} fontWeight="800" fill={ui.ink}>The line's state in one cache</text>
      {ARCS.map((a) => {
        const g = arcGeometry(a);
        const cores = active.get(a.id);
        const on = !!cores;
        const sgn = (a.bend < 0 ? -1 : 1) * (a.side ?? 1);
        const nx = g.nx * sgn;
        const ny = g.ny * sgn;
        const [px, py] = g.at(a.t ?? 0.5);
        const push = a.push ?? 14;
        return (
          <g key={a.id} opacity={step && !on ? 0.5 : 1} style={{ transition: 'opacity 200ms' }}>
            <path
              d={g.d}
              fill="none"
              stroke={arcColor(a.kind, on)}
              strokeWidth={on ? 3.5 : 1.7}
              strokeDasharray={a.kind === 'remote' ? '6 4' : undefined}
              markerEnd={`url(#mesi-arrow-${on ? (a.kind === 'local' ? 'l' : 'r') : 'o'})`}
            />
            <Label
              x={a.pos ? a.pos[0] : px + nx * (push - 6)}
              y={a.pos ? a.pos[1] : py + ny * push}
              lines={a.label}
              anchor={a.pos ? a.pos[2] : anchorFor(nx)} on={on} color={arcColor(a.kind, true)} cores={cores} big={narrow} />
          </g>
        );
      })}
      {LOOPS.map((l) => {
        const g = loopGeometry(l);
        const cores = active.get(l.id);
        const on = !!cores;
        return (
          <g key={l.id} opacity={step && !on ? 0.5 : 1}>
            <path
              d={g.d}
              fill="none"
              stroke={arcColor(l.kind, on)}
              strokeWidth={on ? 3.5 : 1.7}
              strokeDasharray={l.kind === 'remote' ? '6 4' : undefined}
              markerEnd={`url(#mesi-arrow-${on ? (l.kind === 'local' ? 'l' : 'r') : 'o'})`}
            />
            <Label x={g.lx} y={g.ly} lines={l.label} anchor={anchorFor(l.dir[0])} on={on} color={arcColor(l.kind, true)} cores={cores} big={narrow} />
          </g>
        );
      })}
      {Object.entries(NODE).map(([s, [x, y]]) => {
        const holders = states.map((st, i) => (st === s ? i : null)).filter((v) => v !== null);
        return (
          <g key={s}>
            <title>{STATE_INFO[s]}</title>
            <circle cx={x} cy={y} r={R} fill={STATE_COLOR[s]} stroke={ui.ink} strokeWidth="1.5" />
            <text x={x} y={y + 9} textAnchor="middle" fontSize="26" fontWeight="800" fill="#fff">
              {s}
            </text>
            {holders.map((c, k) => (
              <g key={c} transform={`translate(${x + R * 0.95 + k * 21} ${y - R * 0.95})`}>
                <circle r="10" fill="#fffaf0" stroke={STATE_COLOR[s]} strokeWidth="2" />
                <text y="4" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink}>
                  C{c}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      <g fontSize={narrow ? 17 : 14} transform="translate(12 610)">
        <line x1="0" x2="24" y1="0" y2="0" stroke={LOCAL} strokeWidth="3" />
        <text x="30" y={narrow ? 6 : 4} fill={ui.ink2}>this core reads or writes</text>
        <line x1={250} x2={274} y1="0" y2="0" stroke={REMOTE} strokeWidth="3" strokeDasharray="6 4" />
        <text x={280} y={narrow ? 6 : 4} fill={ui.ink2}>another core's request, snooped</text>
      </g>
      {!narrow && (
        <text x="12" y="42" fontSize="13" fill={ui.ink2}>
          C0, C1, C2 mark which cores hold the line in each state now.
        </text>
      )}
    </svg>
  );
}

// Cores, caches, bus and memory.
const CX = (i) => 14 + i * 150;
const CW = 138;

function SvgButton({ x, y, w, h, label, onClick, ariaLabel, tone }) {
  const onKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };
  return (
    <g role="button" tabIndex={0} aria-label={ariaLabel} onClick={onClick} onKeyDown={onKey} style={{ cursor: 'pointer' }} className="fk-drag">
      <rect x={x} y={y} width={w} height={h} rx="7" fill={tone} stroke={ui.ink} strokeWidth="1.2" />
      <text x={x + w / 2} y={y + h / 2 + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">
        {label}
      </text>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="9" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
    </g>
  );
}

function CoresPanel({ sys, step, onAccess, narrow }) {
  const sm = narrow ? 14 : 11; // small labels: larger on a phone, where the panel is drawn at about 0.7 scale
  const md = narrow ? 15 : 12;
  const busY = 262;
  const dirty = sys.states.includes('M');
  const involved = new Set(step ? step.moves.filter((m) => m.kind === 'remote' || !step.hit).map((m) => m.core) : []);
  const busOn = !!step?.bus;
  return (
    <svg className="fk-svg" viewBox="0 0 460 450" role="group" aria-label="Three cores with private caches on a shared bus" style={{ flex: '1 1 320px', minWidth: 0, maxWidth: 540 }}>
      <text x="12" y="20" fontSize="13" fontWeight="800" fill={ui.ink}>Three cores share variable A</text>
      {sys.states.map((s, i) => {
        const x = CX(i);
        const mine = step?.core === i;
        const stubOn = busOn && (mine || involved.has(i));
        return (
          <g key={i}>
            <rect x={x} y={34} width={CW} height={176} rx="10" fill={mine ? '#fff3df' : '#fffaf0'} stroke={mine ? ui.accent : ui.ink2} strokeWidth={mine ? 2.5 : 1.3} />
            <text x={x + CW / 2} y={54} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
              Core {i}
            </text>
            <SvgButton x={x + 8} y={64} w={58} h={32} label="Read" tone="#4a6fb0" ariaLabel={`Core ${i} reads A`} onClick={() => onAccess(i, 'read')} />
            <SvgButton x={x + 72} y={64} w={58} h={32} label="Write" tone={ui.accent} ariaLabel={`Core ${i} writes A`} onClick={() => onAccess(i, 'write')} />
            <text x={x + 10} y={120} fontSize={sm} fill={ui.ink2}>
              L1 copy of A
            </text>
            <rect x={x + 8} y={126} width={CW - 16} height={74} rx="7" fill={ui.paper} stroke={ui.ink2} />
            <circle cx={x + 38} cy={163} r={23} fill={STATE_COLOR[s]} style={{ transition: 'fill 250ms' }} />
            <text x={x + 38} y={171} textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">
              {s}
            </text>
            <text x={x + 70} y={160} fontSize={md} fill={ui.ink2}>
              value
            </text>
            <text x={x + 70} y={180} fontSize="17" fontWeight="800" fill={sys.values[i] === null ? ui.ink2 : ui.ink} className="fk-num">
              {sys.values[i] === null ? '—' : sys.values[i]}
            </text>
            <line x1={x + CW / 2} x2={x + CW / 2} y1={210} y2={busY} stroke={stubOn ? (mine ? LOCAL : REMOTE) : '#b9a487'} strokeWidth={stubOn ? 4 : 2} />
            {step?.source === i && (
              <text x={x + CW / 2} y={230} textAnchor="middle" fontSize={sm} fontWeight="800" fill={ui.ok} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
                supplies data
              </text>
            )}
            {stubOn && step.moves.some((m) => m.core === i && m.kind === 'remote' && m.to === 'I') && (
              <text x={x + CW / 2} y={248} textAnchor="middle" fontSize={sm} fontWeight="800" fill={REMOTE} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
                invalidated
              </text>
            )}
          </g>
        );
      })}
      <rect x={10} y={busY - 5} width={440} height={10} rx="5" fill={busOn ? '#2457b533' : '#e6cfa4'} stroke={busOn ? REMOTE : '#b9a487'} />
      <text x={14} y={busY + 26} fontSize={md} fontWeight="800" fill={busOn ? REMOTE : ui.ink2}>
        Bus: {step ? (step.bus ? `${step.bus} from core ${step.core}${narrow ? '' : ` (${BUS_WORDS[step.bus]})`}` : 'quiet (a hit, no message)') : 'quiet'}
      </text>
      <line x1={230} x2={230} y1={busY + 5} y2={330} stroke={busOn && (step.source === 'memory' || step.writeback) ? ui.ok : '#b9a487'} strokeWidth={busOn && (step.source === 'memory' || step.writeback) ? 4 : 2} />
      <rect x={150} y={330} width={160} height={70} rx="8" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.3" />
      <text x={230} y={350} textAnchor="middle" fontSize={md} fontWeight="800" fill={ui.ink}>
        Memory
      </text>
      <text x={230} y={378} textAnchor="middle" fontSize="17" fontWeight="800" className="fk-num" fill={dirty ? ui.bad : ui.ink}>
        A = {sys.mem}
      </text>
      <text x={230} y={394} textAnchor="middle" fontSize={sm} fill={dirty ? ui.bad : ui.ink2}>
        {dirty ? 'stale: a cache holds it in M' : 'up to date'}
      </text>
      {step?.writeback && (
        <text x={318} y={360} fontSize={sm} fontWeight="800" fill={ui.ok}>
          written back
        </text>
      )}
      {step?.source === 'memory' && (
        <text x={318} y={360} fontSize={sm} fontWeight="800" fill={ui.ok}>
          supplies data
        </text>
      )}
      <text x={12} y={430} fontSize={sm} fill={ui.ink2}>
        {narrow ? 'Each write stores the next number: 5, 6, 7 …' : "Each write stores the next number (5, 6, 7 …), as in the chapter's trace."}
      </text>
    </svg>
  );
}

export default function MesiStateDiagram() {
  const [sys, setSys] = useState(() => initialSystem(CORES));
  const [step, setStep] = useState(null);
  const [busCount, setBusCount] = useState(0);
  const [accesses, setAccesses] = useState(0);
  const [traceIdx, setTraceIdx] = useState(0);
  const [wrapRef, narrow] = useNarrow(600);
  const wideScreen = useWideScreen();

  const run = (base, counts, core, op) => {
    const value = op === 'write' ? coherentValue(base) + 1 : undefined;
    const r = access(base, core, op, value);
    setSys(r.sys);
    setStep(r.step);
    setBusCount(counts.bus + (r.step.bus ? 1 : 0));
    setAccesses(counts.n + 1);
  };
  const onAccess = (core, op) => {
    setTraceIdx(0);
    run(sys, { bus: busCount, n: accesses }, core, op);
  };
  const reset = () => {
    setSys(initialSystem(CORES));
    setStep(null);
    setBusCount(0);
    setAccesses(0);
    setTraceIdx(0);
  };
  const traceStep = () => {
    const fresh = traceIdx === 0 || traceIdx >= CHAPTER_TRACE.length;
    const base = fresh ? initialSystem(CORES) : sys;
    const counts = fresh ? { bus: 0, n: 0 } : { bus: busCount, n: accesses };
    const k = fresh ? 0 : traceIdx;
    const t = CHAPTER_TRACE[k];
    run(base, counts, t.core, t.op);
    setTraceIdx(k + 1);
  };

  const text = step ? describe(step) : 'All three caches start Invalid; memory holds A = 4. Click Read on core 0.';
  const stateList = sys.states.map((s, i) => `core ${i} ${s}`).join(', ');

  return (
    <FigureFrame
      wide={wideScreen}
      title="MESI: how reads and writes move a line between states"
      kind="interactive"
      hint="Click Read or Write on a core, then watch which arrows light up: orange for that core, blue for the cores that snoop it."
      caption="Only misses and upgrades put a message on the bus. A core that already holds the line in E or M can write it again and again for free, while one write by another core sends every other copy to I."
      illustrative="Stable states of one line only, with no evictions: the snooping MESI protocol of Sorin, Hill and Wood's Primer (section 7.3), where a cache in E or M supplies the data, plus its Upgrade request for S to M. Real controllers add in-between (transient) states."
      description={`Left: three cores, each with a private copy of variable A in state M, E, S or I, joined by a bus to memory. Right: the MESI state diagram. From I, a read goes to E if no one else has the line or S if someone does, and a write goes to M with a read for ownership. E goes to M silently on a write. S goes to M with an upgrade. Remote reads move E and M to S (M writes back); remote writes move E, S and M to I. Current states: ${stateList}; memory A = ${sys.mem}. ${accesses} accesses so far used the bus ${busCount} times. Last event: ${text}`}
      controls={
        <>
          <Button onClick={traceStep} primary>
            {traceIdx === 0 || traceIdx >= CHAPTER_TRACE.length ? "Replay the chapter's trace" : `Trace step ${traceIdx + 1} of ${CHAPTER_TRACE.length}`}
          </Button>
          <Button onClick={reset}>Reset</Button>
          <Readout label="Accesses" value={accesses} />
          <Readout label="Bus messages" value={busCount} />
          <Readout label="Free (no bus)" value={accesses - busCount} tone={accesses - busCount > 0 ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', padding: '8px 6px 0' }}>
        <CoresPanel sys={sys} step={step} onAccess={onAccess} narrow={narrow} />
        <StateDiagram step={step} states={sys.states} narrow={narrow} />
      </div>
      <p aria-live="polite" style={{ margin: 0, padding: '6px 16px 12px', fontSize: '0.95rem', fontWeight: 700, color: ui.ink, minHeight: '3em' }}>
        {text}
      </p>
    </FigureFrame>
  );
}
