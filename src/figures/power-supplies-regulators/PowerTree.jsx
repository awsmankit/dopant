import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { railSchedule, railState, T_IN } from './powerModel.js';

// Aha: a board's rails do not just "come on". Each regulator starts when its enable (EN) pin goes high,
// and wiring one regulator's power-good (PG) output to the next one's EN forces the order. Drag time
// forward and watch the rails come up one after another; unchain them and they all start at once.
const W = 640;
const H = 440;
const T_MAX = 0.9;
const TL = { l: 92, r: 620, t: 236, row: 46 };
const tx = linear([0, T_MAX], [TL.l, TL.r]);

const PARTS = {
  input: { title: '12 V input connector', text: 'Where the adapter plugs in. Everything after it is protected and regulated.' },
  fuse: { title: 'Fuse', text: 'A deliberately weak link that melts above its rated current, so a short circuit cannot overheat the wiring or the source.' },
  reverse: { title: 'Reverse-polarity protection', text: 'Stops damage if the supply is plugged in backwards. A series diode is simplest but drops up to about 1 V; a transistor circuit drops far less.' },
  tvs: { title: 'TVS (transient voltage suppressor)', text: 'A diode-like part across the input that clamps short voltage spikes, for example from a long cable, before they reach the regulator.' },
  v5: { title: 'Buck converter, 12 V to 5 V', text: 'Takes the big drop efficiently. Its PG output goes high once 5 V is in range.' },
  v33: { title: 'Buck converter, 5 V to 3.3 V', text: 'With the chain wired, its EN is driven by the 5 V converter\'s PG, so it waits for 5 V, and its own PG enables the 1.8 V LDO.' },
  v18: { title: 'LDO, 5 V to 1.8 V', text: 'A quiet linear regulator for a sensitive supply. With the chain wired, its EN waits for the 3.3 V rail\'s PG, so 1.8 V comes up last.' },
};

function Block({ x, y, w, h, id, sel, onPick, fill, children }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={sel === id}
      aria-label={PARTS[id].title}
      onClick={() => onPick(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPick(id);
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={h} rx="7" fill={fill ?? ui.paper} stroke={sel === id ? ui.accent : ui.ink} strokeWidth={sel === id ? 3 : 1.5} style={{ transition: 'fill 200ms' }} />
      {children}
    </g>
  );
}

export default function PowerTree() {
  const svgRef = useRef(null);
  const [t, setT] = useState(0.5);
  const [chained, setChained] = useState(true);
  const [sel, setSel] = useState('v33');
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const rails = railSchedule(chained);
  const st = Object.fromEntries(rails.map((r) => [r.id, { ...r, ...railState(r, t) }]));
  const inputOn = t >= T_IN;

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setT((v) => {
        if (v >= T_MAX - 0.005) {
          setPlaying(false);
          return T_MAX;
        }
        return Math.min(T_MAX, v + 0.01);
      });
    }, 40);
    return () => clearInterval(id);
  }, [playing]);

  const railFill = (s) => (s.good ? '#cfe6d4' : s.enabled ? '#f6d2b3' : ui.paper);
  const wire = (on) => (on ? ui.accent : ui.ink2);
  const order = rails
    .filter((r) => st[r.id].good)
    .map((r) => r.label)
    .join(', ');
  const pgEn = chained ? ui.blue : ui.grid;

  return (
    <FigureFrame
      title="A power tree, and the order its rails start"
      kind="interactive"
      hint="Drag the orange time marker from left to right, or press Power on. Then switch to “All enabled at once”. Click any block to see what it does."
      caption="Power flows left to right through protection and regulators. Each regulator's power-good (PG) output drives the next one's enable (EN), so 5 V, 3.3 V and 1.8 V come up in that order. Without that chain they all start together."
      illustrative="timing is not to scale; how fast each rail rises is set by its regulator's soft start."
      description={`Power tree: 12 V input, fuse, reverse-polarity protection and TVS, a buck to 5 V, and from 5 V a buck to 3.3 V and an LDO to 1.8 V. ${chained ? 'The 5 V PG drives the 3.3 V EN, and the 3.3 V PG drives the 1.8 V EN.' : 'Every EN is tied to the input.'} At the marked time: ${rails.map((r) => `${r.label} rail at ${st[r.id].v.toFixed(2)} V${st[r.id].good ? ' (PG high)' : ''}`).join('; ')}. Selected: ${PARTS[sel].title}. ${PARTS[sel].text}`}
      controls={
        <>
          <Button primary onClick={() => { if (reduced) setT(T_MAX); else { setT(0); setPlaying(true); } }}>Power on</Button>
          <Segmented label="Enables" value={chained} onChange={setChained} options={[{ value: true, label: 'PG → EN chain' }, { value: false, label: 'All enabled at once' }]} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Power tree and start-up timing">
        {/* power path */}
        <path d="M70,96 H264" stroke={wire(inputOn)} strokeWidth="3" fill="none" />
        <path d="M238,96 V128" stroke={wire(inputOn)} strokeWidth="2" fill="none" />
        <path d={`M344,96 H380 M380,52 V146 M380,52 H412 M380,146 H412`} stroke={wire(st.v5.v > 0.1)} strokeWidth="3" fill="none" />
        <path d="M492,52 H632" stroke={wire(st.v33.v > 0.1)} strokeWidth="3" fill="none" />
        <path d="M492,146 H632" stroke={wire(st.v18.v > 0.1)} strokeWidth="3" fill="none" />
        <Label x={366} y={88} anchor="middle" size={12} color={ui.ink} weight={700}>5 V</Label>
        <Label x={628} y={42} anchor="end" size={12} color={ui.ink} weight={700}>3.3 V rail</Label>
        <Label x={628} y={136} anchor="end" size={12} color={ui.ink} weight={700}>1.8 V rail</Label>

        <Block id="input" x={8} y={76} w={62} h={40} sel={sel} onPick={setSel} fill={inputOn ? '#f6d2b3' : ui.paper}>
          <Label x={39} y={101} anchor="middle" size={12.5} color={ui.ink} weight={700}>12 V in</Label>
        </Block>
        <Block id="fuse" x={86} y={80} w={50} h={32} sel={sel} onPick={setSel}>
          <Label x={111} y={101} anchor="middle" size={12}>fuse</Label>
        </Block>
        <Block id="reverse" x={150} y={76} w={72} h={40} sel={sel} onPick={setSel}>
          <Label x={186} y={93} anchor="middle" size={11}>reverse</Label>
          <Label x={186} y={107} anchor="middle" size={11}>protection</Label>
        </Block>
        <Block id="tvs" x={218} y={128} w={40} h={28} sel={sel} onPick={setSel}>
          <Label x={238} y={147} anchor="middle" size={11.5}>TVS</Label>
        </Block>
        <Block id="v5" x={264} y={72} w={80} h={48} sel={sel} onPick={setSel} fill={railFill(st.v5)}>
          <Label x={304} y={92} anchor="middle" size={12} color={ui.ink} weight={700}>buck</Label>
          <Label x={304} y={108} anchor="middle" size={11.5}>{st.v5.v.toFixed(1)} V</Label>
        </Block>
        <Block id="v33" x={412} y={28} w={80} h={48} sel={sel} onPick={setSel} fill={railFill(st.v33)}>
          <Label x={452} y={48} anchor="middle" size={12} color={ui.ink} weight={700}>buck</Label>
          <Label x={452} y={64} anchor="middle" size={11.5}>{st.v33.v.toFixed(2)} V</Label>
        </Block>
        <Block id="v18" x={412} y={122} w={80} h={48} sel={sel} onPick={setSel} fill={railFill(st.v18)}>
          <Label x={452} y={142} anchor="middle" size={12} color={ui.ink} weight={700}>LDO</Label>
          <Label x={452} y={158} anchor="middle" size={11.5}>{st.v18.v.toFixed(2)} V</Label>
        </Block>

        {/* PG → EN wiring */}
        <path d="M324,72 V20 H436 V28" fill="none" stroke={pgEn} strokeWidth="2" strokeDasharray="5 4" />
        <path d="M472,76 V100 H436 V122" fill="none" stroke={pgEn} strokeWidth="2" strokeDasharray="5 4" />
        {chained ? (
          <>
            <Label x={330} y={16} size={10.5} color={ui.blue} weight={700}>PG</Label>
            <Label x={442} y={22} size={10.5} color={ui.blue} weight={700}>EN</Label>
            <Label x={478} y={92} size={10.5} color={ui.blue} weight={700}>PG</Label>
            <Label x={442} y={116} size={10.5} color={ui.blue} weight={700}>EN</Label>
          </>
        ) : (
          <Label x={632} y={100} anchor="end" size={11} color={ui.ink2}>every EN tied to the input</Label>
        )}
        <Label x={8} y={188} size={11} color={ui.ink2}>Coloured: orange = starting, green = power good.</Label>

        {/* start-up timing */}
        <Label x={8} y={TL.t - 14} size={12.5} color={ui.ink} weight={700}>start-up, voltage against time</Label>
        {[{ id: 'in', label: '12 V in', volts: 12 }, ...rails].map((r, k) => {
          const y0 = TL.t + k * TL.row + TL.row - 8;
          const amp = TL.row - 18;
          const pts =
            r.id === 'in'
              ? `M${tx(0)},${y0} H${tx(T_IN)} V${y0 - amp} H${tx(T_MAX)}`
              : `M${tx(0)},${y0} H${tx(r.start)} L${tx(r.end)},${y0 - amp} H${tx(T_MAX)}`;
          return (
            <g key={r.id}>
              <line x1={TL.l} x2={TL.r} y1={y0} y2={y0} stroke={ui.grid} />
              <Label x={TL.l - 8} y={y0 - amp / 2 + 4} anchor="end" size={12} color={ui.ink} weight={700}>{r.label}</Label>
              <path d={pts} fill="none" stroke={r.id === 'in' ? ui.ink : ui.accent} strokeWidth="2.4" />
              {r.id !== 'in' && <circle cx={tx(r.end)} cy={y0 - amp} r="4.5" fill={ui.ok} />}
              {r.id !== 'in' && k === 1 && <Label x={tx(r.end) + 6} y={y0 - amp - 4} size={10.5} color={ui.ok} weight={700}>PG</Label>}
            </g>
          );
        })}
        <Label x={(TL.l + TL.r) / 2} y={TL.t + 4 * TL.row + 14} anchor="middle" size={11.5}>time →</Label>
        <line x1={tx(t)} x2={tx(t)} y1={TL.t - 4} y2={TL.t + 4 * TL.row} stroke={ui.accent} strokeWidth="2" />
        <DragHandle
          svgRef={svgRef}
          x={tx(t)}
          y={TL.t - 4}
          axis="x"
          label="Time since the adapter is plugged in"
          valueText={order ? `rails up: ${order}` : 'no rail up yet'}
          onDrag={({ x }) => { setPlaying(false); setT(Math.min(T_MAX, Math.max(0, tx.invert(x)))); }}
          onStep={(dir, big) => { setPlaying(false); setT((v) => Math.min(T_MAX, Math.max(0, v + dir * (big ? 0.1 : 0.02)))); }}
        />
      </SchematicSvg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{PARTS[sel].title}</p>
        <p>{PARTS[sel].text}</p>
      </div>
    </FigureFrame>
  );
}
