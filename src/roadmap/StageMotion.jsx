import { useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from '../figures/kit/hooks.js';

// One small looping motion diagram per roadmap stage. Discrete animations step with useTicker (which
// pauses off screen and holds one still frame under reduced motion); continuous ones use CSS
// animations that roadmap.css switches off under reduced motion.

const INK = '#2e1f14';
const INK2 = '#6a4a33';
const PAPER = '#fbeed6';
const GRID = '#e6cfa4';
const ACCENT = '#d9621f';

function useInView(ref) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

/** Steps 0..count-1 every `ms`, only while visible. Under reduced motion it holds `still`. */
function useTicker(ref, count, ms, still = count - 1) {
  const inView = useInView(ref);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduced || !inView) return undefined;
    const t = setInterval(() => setStep((s) => (s + 1) % count), ms);
    return () => clearInterval(t);
  }, [reduced, inView, count, ms]);
  return reduced ? still : step;
}

function Box({ x, y, w, h, on, color, children, fs = 12 }) {
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={h} rx="6"
        fill={on ? color : PAPER} stroke={on ? color : INK} strokeWidth="1.6"
        style={{ transition: 'fill 300ms, stroke 300ms' }}
      />
      <text x={x + w / 2} y={y + h / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="700" fill={on ? '#fff' : INK}>
        {children}
      </text>
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, m, color = INK2 }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="1.6" markerEnd={`url(#${m})`} />;
}

/** A unique arrowhead id per drawing, since several drawings share the page. */
function useMarker() {
  return `rm-arrow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

function Defs({ m }) {
  return (
    <defs>
      <marker id={m} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill={INK2} />
      </marker>
    </defs>
  );
}

/* Stage 0: NAND gates build up, block by block, into a computer. */
function Nand({ color }) {
  const m = useMarker();
  const ref = useRef(null);
  const steps = ['NAND', 'Gates', 'Adder', 'CPU', 'Computer'];
  const step = useTicker(ref, steps.length + 1, 900, steps.length);
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="NAND gates combine into gates, then an adder, then a CPU, then a whole computer.">
      <Defs m={m} />
      {steps.map((s, i) => {
        const x = 6 + i * 63;
        return (
          <g key={s}>
            <Box x={x} y={52} w={52} h={40} on={step > i} color={color} fs={s.length > 6 ? 9.5 : 11}>{s}</Box>
            {i < steps.length - 1 && <Arrow m={m} x1={x + 53} y1={72} x2={x + 62} y2={72} />}
          </g>
        );
      })}
      {/* The NAND symbol, drawn small above the first box. */}
      <g transform="translate(14 14)" fill="none" stroke={INK} strokeWidth="1.5">
        <path d="M0 4 h14 a12 12 0 0 1 0 24 h-14 z" />
        <circle cx="29" cy="16" r="3" />
        <path d="M-8 10 h8 M-8 22 h8 M32 16 h6" />
      </g>
      <text x="160" y="128" textAnchor="middle" fontSize="12" fill={INK2}>Every block is made only from the one before it.</text>
      <text x="160" y="150" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>
        {step >= steps.length ? 'One gate type is enough to build a computer.' : `Building: ${steps[step]}`}
      </text>
    </svg>
  );
}

/* Stage 1: current flowing round a battery, resistor and LED. */
function Current({ color }) {
  const loop = 'M60 120 V40 H150 M190 40 H260 V70 M260 100 V120 H60';
  return (
    <svg viewBox="0 0 320 170" role="img" aria-label="A battery drives current through a resistor and an LED; the LED glows.">
      <path d={loop} fill="none" stroke={INK} strokeWidth="2" />
      <path d="M60 120 V40 H260 V120 Z" fill="none" stroke={color} strokeWidth="3.5" strokeDasharray="3 15" strokeLinecap="round" className="rm-flow" />
      {/* Battery */}
      <g stroke={INK} strokeWidth="2.4">
        <line x1="44" y1="76" x2="76" y2="76" />
        <line x1="52" y1="86" x2="68" y2="86" strokeWidth="4" />
      </g>
      <rect x="40" y="72" width="40" height="18" fill="transparent" />
      <text x="22" y="85" textAnchor="middle" fontSize="11" fill={INK2}>9 V</text>
      {/* Resistor */}
      <path d="M150 40 l4 -8 l8 16 l8 -16 l8 16 l8 -16 l4 8" fill={PAPER} stroke={INK} strokeWidth="2" />
      <text x="170" y="20" textAnchor="middle" fontSize="11" fill={INK2}>resistor</text>
      {/* LED */}
      <circle cx="260" cy="85" r="18" fill={ACCENT} className="rm-glow" />
      <path d="M248 70 h24 l-12 18 z M248 100 h24" fill={PAPER} stroke={INK} strokeWidth="2" transform="translate(0 -3)" />
      <text x="296" y="89" textAnchor="middle" fontSize="11" fill={INK2}>LED</text>
      <text x="160" y="152" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>Same current everywhere in the loop</text>
    </svg>
  );
}

/* Stage 2: software runs one line at a time; hardware runs every block on every clock edge. */
function Parallel({ color }) {
  const ref = useRef(null);
  const step = useTicker(ref, 8, 650, 2);
  const line = step % 4;
  const edge = step % 2 === 0;
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="Left: software runs one line at a time. Right: in hardware every block works at once, on each clock edge.">
      <text x="78" y="16" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={INK}>Software</text>
      <text x="236" y="16" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={INK}>Hardware</text>
      {['a = x + y', 'b = a * 2', 'c = b - z', 'out = c'].map((code, i) => (
        <g key={code}>
          <rect x="10" y={26 + i * 26} width="136" height="22" rx="4" fill={i === line ? color : PAPER} stroke={INK} strokeWidth="1.2" style={{ transition: 'fill 200ms' }} />
          <text x="18" y={41 + i * 26} fontSize="11.5" fontFamily="var(--mono)" fill={i === line ? '#fff' : INK}>{code}</text>
        </g>
      ))}
      <text x="78" y="140" textAnchor="middle" fontSize="11" fill={INK2}>one line, then the next</text>
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={176 + (i % 2) * 64} y={26 + Math.floor(i / 2) * 50} width="56" height="42" rx="5"
          fill={edge ? color : PAPER} stroke={INK} strokeWidth="1.2" style={{ transition: 'fill 160ms' }}
        />
      ))}
      <path
        d="M176 140 h15 v-14 h15 v14 h15 v-14 h15 v14 h15 v-14 h15 v14 h15 v-14 h15"
        fill="none" stroke={INK} strokeWidth="1.6"
      />
      <text x="236" y="160" textAnchor="middle" fontSize="11" fill={INK2}>all blocks, every clock</text>
      <line x1="160" y1="22" x2="160" y2="160" stroke={GRID} strokeWidth="1.5" />
    </svg>
  );
}

/* Stage 3: a five-stage pipeline, one new instruction entering each cycle. */
function Pipeline({ color }) {
  const ref = useRef(null);
  const STAGES = ['IF', 'ID', 'EX', 'MEM', 'WB'];
  const N = 4;
  const CYCLES = N + STAGES.length - 1;
  const step = useTicker(ref, CYCLES + 2, 700, CYCLES - 1);
  const cw = 32;
  const x0 = 46;
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="Pipeline diagram: four instructions overlap, each one stage behind the last, so a new instruction starts every cycle.">
      {Array.from({ length: CYCLES }, (_, c) => (
        <text key={c} x={x0 + c * cw + cw / 2} y="16" textAnchor="middle" fontSize="10" fill={c === step ? ACCENT : INK2} fontWeight={c === step ? 700 : 400}>
          {c + 1}
        </text>
      ))}
      {Array.from({ length: N }, (_, i) => (
        <g key={i}>
          <text x="6" y={42 + i * 28} fontSize="11" fontFamily="var(--mono)" fill={INK}>{`i${i + 1}`}</text>
          {STAGES.map((s, k) => {
            const c = i + k;
            const shown = c <= step;
            return (
              <g key={s} opacity={shown ? 1 : 0.12} style={{ transition: 'opacity 250ms' }}>
                <rect x={x0 + c * cw + 1} y={26 + i * 28} width={cw - 2} height="22" rx="3" fill={c === step ? color : PAPER} stroke={INK} strokeWidth="1" />
                <text x={x0 + c * cw + cw / 2} y={41 + i * 28} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={c === step ? '#fff' : INK}>{s}</text>
              </g>
            );
          })}
        </g>
      ))}
      {step < CYCLES && <rect x={x0 + step * cw} y="22" width={cw} height={N * 28 + 4} fill="none" stroke={ACCENT} strokeWidth="2" rx="4" />}
      <text x="160" y="152" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>
        {step < CYCLES ? `Cycle ${step + 1}: up to five instructions in flight` : '4 instructions in 8 cycles, not 20'}
      </text>
    </svg>
  );
}

/* Stage 4: a testbench drives the design and a checker compares; coverage climbs, a bug is caught. */
function Verify({ color }) {
  const m = useMarker();
  const ref = useRef(null);
  const N = 10;
  const step = useTicker(ref, N + 2, 650, N);
  const BUG = 6;
  const results = Array.from({ length: Math.min(step, N) }, (_, i) => i !== BUG);
  const bugShown = step > BUG && step <= N;
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="A testbench sends inputs into the design, a checker compares outputs with a model, coverage climbs and one test catches a bug.">
      <Defs m={m} />
      <Box x={6} y={24} w={80} h={40} on={false} color={color} fs={11}>Stimulus</Box>
      <Box x={120} y={24} w={80} h={40} on={bugShown} color={color} fs={11}>Your design</Box>
      <Box x={234} y={24} w={80} h={40} on={false} color={color} fs={11}>Checker</Box>
      <path d="M86 44 H120 M200 44 H234" stroke={INK2} strokeWidth="2" strokeDasharray="3 7" className="rm-flow" fill="none" />
      <path d="M46 64 V82 H274 V64" fill="none" stroke={GRID} strokeWidth="1.5" />
      <text x="160" y="96" textAnchor="middle" fontSize="10.5" fill={INK2}>reference model predicts the right answer</text>
      {results.map((ok, i) => (
        <text key={i} x={30 + i * 27} y="120" textAnchor="middle" fontSize="15" fontWeight="800" fill={ok ? '#2a6b43' : color}>
          {ok ? '✓' : '✗'}
        </text>
      ))}
      <rect x="20" y="132" width="280" height="10" rx="5" fill={GRID} />
      <rect x="20" y="132" width={(280 * Math.min(step, N)) / N} height="10" rx="5" fill="#2a6b43" style={{ transition: 'width 400ms' }} />
      <text x="160" y="161" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={bugShown ? color : INK}>
        {bugShown ? 'Test 7 failed: a bug found before manufacture' : `Coverage ${Math.round((100 * Math.min(step, N)) / N)}%`}
      </text>
    </svg>
  );
}

/* Stage 5: a systolic array; the wavefront of multiply-adds crosses the grid diagonally. */
function Systolic({ color }) {
  const m = useMarker();
  const ref = useRef(null);
  const n = 4;
  const step = useTicker(ref, 2 * n + 1, 550, n - 1);
  const s = 22;
  const x0 = 124;
  const y0 = 30;
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="A four by four systolic array. Inputs enter from the left and top, and a diagonal wave of multiply-add cells lights up as data passes through.">
      <Defs m={m} />
      <text x="60" y="20" textAnchor="middle" fontSize="11" fill={INK2}>activations →</text>
      <text x={x0 + (n * (s + 5)) / 2} y="20" textAnchor="middle" fontSize="11" fill={INK2}>weights ↓</text>
      {Array.from({ length: n * n }, (_, k) => {
        const i = Math.floor(k / n);
        const j = k % n;
        const active = i + j === step;
        const done = i + j < step;
        return (
          <g key={k}>
            <rect
              x={x0 + j * (s + 5)} y={y0 + i * (s + 5)} width={s} height={s} rx="4"
              fill={active ? color : done ? '#f3dfa6' : PAPER} stroke={INK} strokeWidth="1.2"
              style={{ transition: 'fill 200ms' }}
            />
            <text x={x0 + j * (s + 5) + s / 2} y={y0 + i * (s + 5) + s / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={active ? '#fff' : INK2}>
              ×+
            </text>
          </g>
        );
      })}
      {Array.from({ length: n }, (_, i) => (
        <Arrow m={m} key={i} x1={60} y1={y0 + i * (s + 5) + s / 2} x2={x0 - 4} y2={y0 + i * (s + 5) + s / 2} />
      ))}
      <text x="160" y="160" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>Each cell: multiply, add, pass it on</text>
    </svg>
  );
}

/* Stage 6: the flow from code to a wafer. */
function Flow({ color }) {
  const m = useMarker();
  const ref = useRef(null);
  const steps = ['RTL', 'Netlist', 'Place', 'Route', 'Wafer'];
  const step = useTicker(ref, steps.length + 1, 900, steps.length - 1);
  const w = 54;
  const pics = [
    // RTL: lines of code
    <g key="rtl" stroke={INK2} strokeWidth="2">
      <path d="M8 12 h30 M12 20 h26 M12 28 h20 M8 36 h22" />
    </g>,
    // Netlist: two gates
    <g key="net" fill="none" stroke={INK2} strokeWidth="1.6">
      <path d="M8 10 h8 a7 7 0 0 1 0 14 h-8 z M28 22 h8 a7 7 0 0 1 0 14 h-8 z M23 17 h3 v10 h2" />
    </g>,
    // Place: rows of cells
    <g key="place" fill={GRID} stroke={INK2} strokeWidth="1">
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={6 + c * 10 + (r % 2) * 3} y={10 + r * 10} width="8" height="7" />))}
    </g>,
    // Route: wires between cells
    <g key="route" fill="none" strokeWidth="1.8">
      <path d="M8 14 h18 v14 h14" stroke="#2457b5" />
      <path d="M10 34 h10 v-16 h20" stroke={ACCENT} />
      <path d="M30 10 v28" stroke="#2a6b43" />
    </g>,
    // Wafer: circle of dies
    <g key="wafer">
      <circle cx="23" cy="24" r="17" fill="#8aa0c0" stroke={INK2} />
      {[-1, 0, 1].map((r) => [-1, 0, 1].map((c) => <rect key={`${r}${c}`} x={19 + c * 9} y={20 + r * 9} width="7" height="7" fill={r === 1 && c === 1 ? '#b50f27' : '#c3c8cf'} />))}
    </g>,
  ];
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="The chip flow: Verilog code becomes a netlist of gates, the gates are placed, then wired, then made on a wafer.">
      <Defs m={m} />
      {steps.map((label, i) => {
        const x = 6 + i * 63;
        const on = i <= step;
        return (
          <g key={label}>
            <rect x={x} y="30" width={w} height="56" rx="6" fill={PAPER} stroke={i === step ? color : INK} strokeWidth={i === step ? 3 : 1.4} />
            <g transform={`translate(${x + 4} ${34})`} opacity={on ? 1 : 0.18} style={{ transition: 'opacity 300ms' }}>{pics[i]}</g>
            <text x={x + w / 2} y="104" textAnchor="middle" fontSize="11" fontWeight="700" fill={i === step ? color : INK}>{label}</text>
            {i < steps.length - 1 && <Arrow m={m} x1={x + w + 1} y1={58} x2={x + 62} y2={58} />}
          </g>
        );
      })}
      <text x="160" y="140" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>
        {['Describe it in Verilog', 'Synthesis turns code into gates', 'Placement puts every gate on the die', 'Routing wires them together', 'The fab prints it on silicon'][Math.min(step, 4)]}
      </text>
    </svg>
  );
}

/* Boards: one byte leaving a microcontroller's UART pin, bit by bit. 'A' is 0x41, sent least
   significant bit first between a low start bit and a high stop bit. */
function Serial({ color }) {
  const ref = useRef(null);
  const clip = useMarker().replace('arrow', 'clip');
  const bits = [0, 1, 0, 0, 0, 0, 0, 1, 0, 1]; // start, 0x41 LSB first, stop
  const names = ['S', '1', '0', '0', '0', '0', '0', '1', '0', 'P'];
  const step = useTicker(ref, bits.length + 2, 520, bits.length + 1);
  const x0 = 30;
  const bw = 26;
  const yHi = 54;
  const yLo = 92;
  let d = `M8 ${yHi} H${x0}`;
  bits.forEach((b, i) => {
    d += ` V${b ? yHi : yLo} H${x0 + (i + 1) * bw}`;
  });
  d += ` V${yHi} H312`;
  const sent = Math.min(step, bits.length);
  const caption =
    step === 0 ? 'The line rests high'
      : step === 1 ? 'Start bit: the line drops low'
        : step <= 9 ? `Data bit ${step - 2}: ${bits[step - 1]}`
          : step === 10 ? 'Stop bit: back high'
            : "0100 0001 received: the letter 'A'";
  return (
    <svg ref={ref} viewBox="0 0 320 170" role="img" aria-label="A microcontroller sends the letter A over a UART wire: a low start bit, eight data bits least significant first, then a high stop bit.">
      <text x="8" y="22" fontSize="11.5" fontWeight="700" fill={INK}>TX pin</text>
      <text x="312" y="22" textAnchor="end" fontSize="11.5" fontWeight="700" fill={INK}>your computer</text>
      {bits.map((_, i) => (
        <rect key={i} x={x0 + i * bw} y={yHi - 8} width={bw} height={yLo - yHi + 16} fill={i < sent ? color : 'none'} opacity="0.14" />
      ))}
      <path d={d} fill="none" stroke={GRID} strokeWidth="2.5" />
      <clipPath id={clip}>
        <rect x="0" y="0" width={step > bits.length ? 320 : x0 + sent * bw} height="170" style={{ transition: 'width 400ms linear' }} />
      </clipPath>
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" clipPath={`url(#${clip})`} />
      {names.map((n, i) => (
        <text key={i} x={x0 + i * bw + bw / 2} y="116" textAnchor="middle" fontSize="11" fontFamily="var(--mono)" fontWeight="700" fill={i < sent ? INK : '#b89b78'}>{n}</text>
      ))}
      <text x="160" y="150" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>{caption}</text>
    </svg>
  );
}

/* Robotics: sense, think, act, round and round; a PID response settling on its target. */
function Robot({ color }) {
  const nodes = [
    { label: 'Sense', x: 70, y: 30 },
    { label: 'Think', x: 120, y: 112 },
    { label: 'Act', x: 20, y: 112 },
  ];
  return (
    <svg viewBox="0 0 320 170" role="img" aria-label="A loop of sense, think and act, and a PID response that overshoots and then settles on its target.">
      <circle cx="70" cy="85" r="46" fill="none" stroke={GRID} strokeWidth="2" />
      <circle cx="70" cy="85" r="46" fill="none" stroke={color} strokeWidth="3" strokeDasharray="10 279" strokeLinecap="round" className="rm-orbit" />
      {nodes.map((n) => (
        <g key={n.label}>
          <rect x={n.x - 4} y={n.y - 14} width="58" height="26" rx="13" fill={PAPER} stroke={INK} strokeWidth="1.4" />
          <text x={n.x + 25} y={n.y + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={INK}>{n.label}</text>
        </g>
      ))}
      <line x1="180" y1="60" x2="310" y2="60" stroke={INK2} strokeDasharray="4 3" />
      <text x="310" y="52" textAnchor="end" fontSize="10.5" fill={INK2}>target</text>
      <path
        d="M180 130 C200 130 205 40 220 42 S240 78 252 70 S268 56 278 61 S296 60 310 60"
        fill="none" stroke={color} strokeWidth="2.5" pathLength="100" strokeDasharray="100" className="rm-draw"
      />
      <line x1="180" y1="140" x2="310" y2="140" stroke={INK} />
      <text x="245" y="157" textAnchor="middle" fontSize="11" fill={INK2}>PID: overshoot, then settle</text>
    </svg>
  );
}

const MOTIONS = { nand: Nand, current: Current, serial: Serial, parallel: Parallel, pipeline: Pipeline, verify: Verify, systolic: Systolic, flow: Flow, robot: Robot };

export default function StageMotion({ kind, color }) {
  const M = MOTIONS[kind];
  return M ? <div className="rm-motion"><M color={color} /></div> : null;
}
