import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { DESIGN_LUT, GRID, PINS, STAGES, bestPlacement, bitstream, lut2Init, lut2Inputs, routeDesign } from './fpgaModel.js';

// One tiny design (the LED lights when both buttons are pressed, updated on each clock tick) taken
// through the whole flow: code, synthesis, place, route, bitstream and programming. The learner clicks
// the stages; in Place they drag the design's block around the grid; in Program they load the board.

const INFO = {
  code: ['You write two files.', 'The code says what the circuit does; the constraint file says which package pin each signal uses and how fast the clock is. These pins are real ones on an Arty A7-100T board.'],
  synth: ['Synthesis turns code into a netlist.', 'A netlist is a list of parts and the wires between them. This design needs one LUT holding the AND pattern and one flip-flop.'],
  place: ['Place picks a block for every part.', 'Drag the orange block, or click any block. Parts far from their pins need longer wires, and every hop through a switch adds delay.'],
  route: ['Route picks the wires.', 'For every connection the tool turns on switches in the switch boxes (the small squares) to join pin, LUT and flip-flop.'],
  bits: ['The bitstream is one long list of bits.', 'Every LUT bit, every flip-flop setting and every switch gets a bit. A real AMD 7-series chip needs between 17 and 450 million of them.'],
  program: ['Program loads the bits into the chip.', 'The chip keeps its configuration in SRAM, which forgets at power-off. Load over USB to test; write to the flash chip to keep it.'],
};

const CODE = ['module both (input  logic clk, btn0, btn1,', '             output logic led);', '  always_ff @(posedge clk)', '    led <= btn0 & btn1;', 'endmodule'];
const PINS_TEXT = ['btn0 → pin D9', 'btn1 → pin C9', 'led  → pin H5', 'clk  → pin E3, period 10 ns (100 MHz)'];

// the toy fabric, in the stage's local coordinates
const P = 68;
const GX = 64;
const GY = 34;
const sx = (c) => GX + c * P;
const sy = (r) => GY + r * P;

function activate(e, fn) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
}

function ClickBox({ x, y, w, h, label, onClick, on = false, children }) {
  return (
    <g className="lg-click" role="button" tabIndex={0} aria-label={label} aria-pressed={on} onClick={onClick} onKeyDown={(e) => activate(e, onClick)}>
      <rect x={x} y={y} width={w} height={h} rx="8" fill={on ? '#fbe2cf' : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.2 : 1.2} />
      {children}
      <rect className="lg-click__focus" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="10" fill="none" stroke={ui.accent} strokeWidth="2" />
    </g>
  );
}

function Mono({ x, y, lines, size = 12, color = ui.ink }) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} style={{ fontFamily: 'var(--mono, ui-monospace, monospace)', whiteSpace: 'pre' }}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i ? size * 1.45 : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

function CodeView() {
  return (
    <g>
      <rect x={0} y={0} width={400} height={118} rx="8" fill="#fffaf0" stroke={ui.ink2} />
      <text x={10} y={18} fontSize="11.5" fontWeight="800" fill={ui.ink2}>
        both.sv (the design)
      </text>
      <Mono x={10} y={40} lines={CODE} size={11.5} />
      <rect x={0} y={132} width={400} height={104} rx="8" fill="#fffaf0" stroke={ui.ink2} />
      <text x={10} y={150} fontSize="11.5" fontWeight="800" fill={ui.ink2}>
        constraints (pins and clock)
      </text>
      <Mono x={10} y={172} lines={PINS_TEXT} size={11.5} />
    </g>
  );
}

function NetlistView() {
  const rowY = (i) => 60 + i * 26;
  const outY = 99;
  return (
    <g>
      {[
        ['btn0', 73],
        ['btn1', 125],
      ].map(([n, y]) => (
        <g key={n}>
          <text x={44} y={y + 4} textAnchor="end" fontSize="12.5" fontWeight="800" fill={ui.ink}>
            {n}
          </text>
          <path d={`M50,${y} H110`} stroke={ui.ink2} strokeWidth="2" />
        </g>
      ))}
      <rect x={110} y={34} width={120} height={130} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
      <text x={118} y={50} fontSize="12" fontWeight="800" fill={ui.ink}>
        LUT
      </text>
      {DESIGN_LUT.map((v, i) => {
        const { a, b } = lut2Inputs(i);
        return (
          <g key={i}>
            <text x={156} y={rowY(i) + 18} textAnchor="middle" fontSize="11.5" fill={ui.ink2} className="fk-num">
              {b} {a}
            </text>
            <ValueTag x={200} y={rowY(i) + 14} value={v} size={16} />
          </g>
        );
      })}
      <text x={170} y={182} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.accent}>
        AND: INIT = {lut2Init(DESIGN_LUT)}
      </text>
      <path d={`M230,${outY} H280`} stroke={ui.ink2} strokeWidth="2" />
      <rect x={280} y={72} width={56} height={60} rx="5" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
      <text x={286} y={outY + 4} fontSize="11" fontWeight="700" fill={ui.ink}>
        D
      </text>
      <text x={330} y={outY + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink}>
        Q
      </text>
      <path d="M280,114 L289,120 L280,126" fill="none" stroke={ui.ink} strokeWidth="1.4" />
      <path d="M250,120 H280 M250,120 V214" stroke={ui.ink2} strokeWidth="1.6" fill="none" />
      <text x={256} y={210} fontSize="12" fontWeight="800" fill={ui.ink}>
        clk
      </text>
      <text x={308} y={150} textAnchor="middle" fontSize="11" fill={ui.ink2}>
        flip-flop
      </text>
      <path d={`M336,${outY} H370`} stroke={ui.ink2} strokeWidth="2" />
      <text x={374} y={outY + 4} fontSize="12.5" fontWeight="800" fill={ui.ink}>
        led
      </text>
      <text x={0} y={236} fontSize="11.5" fill={ui.ink2}>
        netlist: 1 LUT, 1 flip-flop, and the wires that join them
      </text>
    </g>
  );
}

// The toy grid: blocks, switch boxes, pins, and (optionally) the routed nets.
function GridView({ place, setPlace, showRoutes, dragRef, offset }) {
  const { nets, hops, switches } = routeDesign(place);
  const best = bestPlacement();
  const pinXY = (k) => {
    const [c, r] = PINS[k].at;
    return [c === 0 ? sx(c) - 34 : sx(c) + 34, sy(r)];
  };
  // a net drawn as: pin → switch boxes → the block
  const netPoints = (n) => {
    const pts = n.path.map(([c, r]) => [sx(c), sy(r)]);
    const [bc, br] = place;
    const inside = n.name === 'btn0' ? [sx(bc) + 22, sy(br) + 22] : n.name === 'btn1' ? [sx(bc) + 22, sy(br + 1) - 22] : [sx(bc + 1) - 22, sy(br) + 22];
    return n.name === 'led' ? [inside, ...pts, pinXY('led')] : [pinXY(n.name), ...pts, inside];
  };
  const onDrag = ({ x, y }) => {
    const c = Math.min(GRID.cols - 1, Math.max(0, Math.floor((x - offset.x - GX) / P)));
    const r = Math.min(GRID.rows - 1, Math.max(0, Math.floor((y - offset.y - GY) / P)));
    if (c !== place[0] || r !== place[1]) setPlace([c, r]);
  };
  const step = (dir) => {
    const n = GRID.cols * GRID.rows;
    const i = (place[1] * GRID.cols + place[0] + dir + n) % n;
    setPlace([i % GRID.cols, Math.floor(i / GRID.cols)]);
  };
  return (
    <g>
      {/* routing channels */}
      {Array.from({ length: GRID.rows + 1 }, (_, r) => (
        <line key={`h${r}`} x1={sx(0)} x2={sx(GRID.cols)} y1={sy(r)} y2={sy(r)} stroke="#d8c39d" strokeWidth="2" />
      ))}
      {Array.from({ length: GRID.cols + 1 }, (_, c) => (
        <line key={`v${c}`} x1={sx(c)} x2={sx(c)} y1={sy(0)} y2={sy(GRID.rows)} stroke="#d8c39d" strokeWidth="2" />
      ))}
      {/* blocks: click to place the design there */}
      {Array.from({ length: GRID.rows }, (_, r) =>
        Array.from({ length: GRID.cols }, (_, c) => {
          const here = place[0] === c && place[1] === r;
          const go = () => setPlace([c, r]);
          return (
            <g key={`${c},${r}`} className={showRoutes ? undefined : 'lg-click'} role={showRoutes ? undefined : 'button'} tabIndex={showRoutes ? undefined : 0} aria-label={showRoutes ? undefined : `Place the design in block column ${c + 1}, row ${r + 1}`} onClick={showRoutes ? undefined : go} onKeyDown={showRoutes ? undefined : (e) => activate(e, go)}>
              <rect x={sx(c) + 10} y={sy(r) + 10} width={P - 20} height={P - 20} rx="5" fill={here ? '#fbe2cf' : '#efe2c8'} stroke={here ? ui.accent : ui.ink2} strokeWidth={here ? 2 : 0.8} />
              {!showRoutes && <rect className="lg-click__focus" x={sx(c) + 7} y={sy(r) + 7} width={P - 14} height={P - 14} rx="7" fill="none" stroke={ui.accent} strokeWidth="2" />}
            </g>
          );
        }),
      )}
      {/* nets: faint while placing, bold once routed */}
      {nets.map((n) => (
        <Wire key={n.name} points={netPoints(n)} value={1} width={showRoutes ? 3.2 : 1.8} opacity={showRoutes ? 1 : 0.45} dashed={!showRoutes} />
      ))}
      {/* switch boxes */}
      {Array.from({ length: GRID.rows + 1 }, (_, r) =>
        Array.from({ length: GRID.cols + 1 }, (_, c) => {
          const on = showRoutes && switches.has(`${c},${r}`);
          return <rect key={`s${c},${r}`} x={sx(c) - 6} y={sy(r) - 6} width="12" height="12" rx="2" fill={on ? signal.high : '#fffaf0'} stroke={on ? ui.ink : ui.ink2} strokeWidth="1.2" />;
        }),
      )}
      {/* pins */}
      {Object.entries(PINS).map(([k, p]) => {
        const [x, y] = pinXY(k);
        const left = p.at[0] === 0;
        return (
          <g key={k}>
            <rect x={x - 7} y={y - 7} width="14" height="14" fill="#f6d9c8" stroke={ui.ink} />
            <path d={`M${left ? x + 7 : x - 7},${y} H${sx(p.at[0])}`} stroke="#d8c39d" strokeWidth="2" />
            <text x={x} y={y - 12} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink}>
              {k}
            </text>
            <text x={x} y={y + 22} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
              pin {p.pin}
            </text>
          </g>
        );
      })}
      {/* the placed design */}
      <g style={{ pointerEvents: 'none' }}>
        <rect x={sx(place[0]) + 16} y={sy(place[1]) + 18} width={22} height={18} rx="2" fill="#fffaf0" stroke={ui.ink} />
        <text x={sx(place[0]) + 27} y={sy(place[1]) + 31} textAnchor="middle" fontSize="8.5" fontWeight="800" fill={ui.ink}>
          LUT
        </text>
        <rect x={sx(place[0]) + 42} y={sy(place[1]) + 20} width={14} height={14} rx="2" fill="#fffaf0" stroke={ui.ink} />
        <text x={sx(place[0]) + 49} y={sy(place[1]) + 30} textAnchor="middle" fontSize="7.5" fontWeight="800" fill={ui.ink}>
          FF
        </text>
      </g>
      {!showRoutes && (
        <DragHandle
          svgRef={dragRef}
          x={sx(place[0]) + P / 2}
          y={sy(place[1]) + P / 2 + 10}
          onDrag={onDrag}
          onStep={step}
          label="The design's block: drag it to another spot"
          valueText={`column ${place[0] + 1}, row ${place[1] + 1}, ${hops} wire hops`}
          hitRadius={26}
        >
          <circle r="9" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <circle r="5.5" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>
      )}
      <text x={6} y={sy(GRID.rows) + 30} fontSize="12" fontWeight="700" fill={hops === best.hops ? ui.ok : ui.ink}>
        {showRoutes ? `switches turned on: ${switches.size}, wire hops: ${hops}` : `wire hops: ${hops}${hops === best.hops ? ' (the shortest possible)' : ` (best spot: ${best.hops})`}`}
      </text>
    </g>
  );
}

function BitsView({ place }) {
  const bits = bitstream(place);
  const cols = 16;
  const cell = 22;
  const color = { lut: ui.accent, ff: '#8e1f6b', switch: '#b38600' };
  const tone = { lut: '#f6d9c8', ff: '#ead2e2', switch: '#f6ecc8' };
  const ones = bits.filter((b) => b.bit).length;
  return (
    <g>
      <text x={0} y={12} fontSize="11.5" fontWeight="700" fill={ui.ink2}>
        the toy chip's whole bitstream: {bits.length} bits, {ones} of them 1
      </text>
      {bits.map((b, i) => {
        const x = (i % cols) * (cell + 2) + 4;
        const y = 24 + Math.floor(i / cols) * (cell + 2);
        return (
          <g key={i}>
            <rect x={x} y={y} width={cell} height={cell} rx="3" fill={b.bit ? color[b.kind] : tone[b.kind]} stroke={ui.ink2} strokeWidth="0.6" />
            <text x={x + cell / 2} y={y + 15} textAnchor="middle" fontSize="11" fontWeight={b.bit ? 800 : 400} fill={b.bit ? '#fff' : ui.ink2} className="fk-num">
              {b.bit}
            </text>
          </g>
        );
      })}
      {[
        ['lut', 'LUT bits (4 per block)'],
        ['ff', 'flip-flop used (1 per block)'],
        ['switch', 'switch on or off (1 per switch box)'],
      ].map(([k, label], i) => (
        <g key={k} transform={`translate(4 ${160 + i * 20})`}>
          <rect width="14" height="14" rx="3" fill={tone[k]} stroke={color[k]} strokeWidth="2" />
          <text x={22} y={11.5} fontSize="11.5" fill={ui.ink}>
            {label}
          </text>
        </g>
      ))}
      <text x={4} y={236} fontSize="11.5" fill={ui.ink2}>
        Your block's LUT bits read 0 0 0 1: the AND from synthesis.
      </text>
    </g>
  );
}

function BoardView({ cfg, setCfg, btn, setBtn }) {
  const led = cfg.loaded && btn[0] && btn[1] ? 1 : 0;
  return (
    <g>
      <rect x={0} y={0} width={400} height={190} rx="12" fill="#dcefe0" stroke={ui.ink2} />
      <text x={12} y={18} fontSize="11.5" fontWeight="800" fill={ui.ink2}>
        the board (drawn simply)
      </text>
      {/* USB */}
      <rect x={0} y={74} width={24} height={30} rx="3" fill="#c3c8cf" stroke={ui.ink} />
      <text x={30} y={68} fontSize="10.5" fill={ui.ink2}>
        USB
      </text>
      <path d="M24,89 H140" stroke={cfg.lastAction === 'usb' ? ui.accent : ui.ink2} strokeWidth={cfg.lastAction === 'usb' ? 3 : 1.6} strokeDasharray="5 4" />
      {/* flash */}
      <rect x={250} y={28} width={64} height={34} rx="4" fill="#2b2b2e" />
      <text x={282} y={50} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
        flash
      </text>
      <text x={322} y={42} fontSize="10.5" fill={ui.ink2}>
        {cfg.flash ? 'holds the bits' : 'empty'}
      </text>
      <path d="M250,45 H220 V60" stroke={cfg.lastAction === 'power' && cfg.flash ? ui.accent : ui.ink2} strokeWidth={cfg.lastAction === 'power' && cfg.flash ? 3 : 1.6} strokeDasharray="5 4" fill="none" />
      {/* FPGA */}
      <rect x={140} y={60} width={110} height={74} rx="6" fill="#2b2b2e" />
      <text x={195} y={82} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
        FPGA
      </text>
      <text x={195} y={102} textAnchor="middle" fontSize="10.5" fill={cfg.loaded ? '#f6d9c8' : '#c3c8cf'}>
        {cfg.loaded ? 'configured:' : 'blank: no design'}
      </text>
      {cfg.loaded && (
        <text x={195} y={118} textAnchor="middle" fontSize="10.5" fill="#f6d9c8">
          AND + flip-flop
        </text>
      )}
      {/* buttons and LED */}
      <InputSwitch x={60} y={160} size={24} value={btn[0]} label="btn0" labelSide="right" name="Button btn0 (pin D9)" onToggle={() => setBtn([1 - btn[0], btn[1]])} />
      <InputSwitch x={150} y={160} size={24} value={btn[1]} label="btn1" labelSide="right" name="Button btn1 (pin C9)" onToggle={() => setBtn([btn[0], 1 - btn[1]])} />
      <circle cx={300} cy={160} r="11" fill={led ? '#2ecc40' : '#7c8a7f'} stroke={ui.ink} />
      {led ? <circle cx={300} cy={160} r="18" fill="#2ecc40" opacity="0.35" /> : null}
      <text x={318} y={164} fontSize="11.5" fontWeight="800" fill={ui.ink}>
        led {led ? 'on' : 'off'}
      </text>
      {/* actions */}
      {[
        ['usb', 'Load over USB', () => setCfg({ ...cfg, loaded: true, lastAction: 'usb' })],
        ['flash', 'Write to flash', () => setCfg({ loaded: true, flash: true, lastAction: 'flash' })],
        ['power', 'Power off, on', () => setCfg({ ...cfg, loaded: cfg.flash, lastAction: 'power' })],
      ].map(([k, label, fn], i) => (
        <ClickBox key={k} x={i * 136} y={202} w={128} h={34} label={label} onClick={fn} on={cfg.lastAction === k}>
          <text x={i * 136 + 64} y={224} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.ink}>
            {label}
          </text>
        </ClickBox>
      ))}
    </g>
  );
}

export default function FpgaToolflow() {
  const [stage, setStage] = useState(0);
  const [place, setPlace] = useState([3, 0]);
  const [cfg, setCfg] = useState({ loaded: false, flash: false, lastAction: null });
  const [btn, setBtn] = useState([1, 0]);
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;

  const key = STAGES[stage].key;
  const [head, body] = INFO[key];
  const { hops, switches } = routeDesign(place);

  // chips: a column on the left (wide) or two rows of three on top (narrow)
  const chipW = narrow ? 128 : 150;
  const chipH = narrow ? 44 : 48;
  const chipPos = (i) => (narrow ? [6 + (i % 3) * (chipW + 6), 6 + Math.floor(i / 3) * (chipH + 8)] : [6, 6 + i * (chipH + 10)]);
  const stageOff = narrow ? { x: 0, y: 2 * (chipH + 8) + 20 } : { x: chipW + 34, y: 14 };
  const W = narrow ? 410 : chipW + 34 + 410;
  const H = Math.max(stageOff.y + 280, narrow ? 0 : STAGES.length * (chipH + 10) + 6);

  const led = cfg.loaded && btn[0] && btn[1] ? 1 : 0;
  const desc = {
    code: 'The design file says led takes the value of btn0 AND btn1 at every rising clock edge; the constraint file puts btn0 on pin D9, btn1 on C9, led on H5 and a 100 MHz clock on E3.',
    synth: `Synthesis gives one LUT holding 0, 0, 0, 1 (an AND, INIT ${lut2Init(DESIGN_LUT)}) feeding one flip-flop clocked by clk, whose output drives led.`,
    place: `The design's LUT and flip-flop sit in block column ${place[0] + 1}, row ${place[1] + 1} of a 4 by 3 grid; the connections to the pins need ${hops} wire hops.`,
    route: `The router turns on ${switches.size} switch boxes to join the pins to the block, using ${hops} wire hops.`,
    bits: `The toy bitstream has ${bitstream(place).length} bits: 4 LUT bits and 1 flip-flop bit per block and 1 bit per switch box.`,
    program: `The FPGA is ${cfg.loaded ? 'configured' : 'blank'}; the flash ${cfg.flash ? 'holds the bitstream' : 'is empty'}. Buttons btn0 = ${btn[0]}, btn1 = ${btn[1]}; the LED is ${led ? 'on' : 'off'}.`,
  }[key];

  return (
    <FigureFrame
      title="From code to a configured chip, one small design"
      kind="interactive"
      hint="Click each step in turn. In Place, drag the orange dot to move the design's block; in Program, load the board, press both buttons, then power it off and on."
      caption="The same four jobs happen in every FPGA flow: synthesis turns code into LUTs and flip-flops, place and route choose where they sit and which wires join them, and the bitstream sets every configuration bit. Programming loads those bits into the chip."
      illustrative="the grid, wires and bitstream are a toy with 12 blocks; a real chip has thousands of blocks and millions of bits. The pins and clock are the Arty A7-100T's, from Digilent's constraint file."
      description={`Step ${stage + 1} of 6, ${STAGES[stage].name} (${STAGES[stage].tools}). ${desc}`}
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: narrow ? undefined : 760, margin: '0 auto' }} role="group" aria-label="FPGA toolflow on one small design">
          <KitStyle />
          {STAGES.map((s, i) => {
            const [x, y] = chipPos(i);
            const on = i === stage;
            const done = i < stage;
            return (
              <g key={s.key}>
                {!narrow && i > 0 && <path d={`M${x + chipW / 2},${y - 9} v7 m-4,-4 l4,4 l4,-4`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />}
                <ClickBox x={x} y={y} w={chipW} h={chipH} label={`Step ${i + 1}: ${s.name}`} onClick={() => setStage(i)} on={on}>
                  <text x={x + 10} y={y + 19} fontSize="13" fontWeight="800" fill={on ? ui.accent : done ? ui.ink : ui.ink2}>
                    {i + 1}. {s.name}
                  </text>
                  <text x={x + 10} y={y + 36} fontSize="10.5" fill={ui.ink2}>
                    {s.tools}
                  </text>
                </ClickBox>
              </g>
            );
          })}
          <g transform={`translate(${stageOff.x} ${stageOff.y})`}>
            {key === 'code' && <CodeView />}
            {key === 'synth' && <NetlistView />}
            {(key === 'place' || key === 'route') && <GridView place={place} setPlace={setPlace} showRoutes={key === 'route'} dragRef={svgRef} offset={stageOff} />}
            {key === 'bits' && <BitsView place={place} />}
            {key === 'program' && <BoardView cfg={cfg} setCfg={setCfg} btn={btn} setBtn={setBtn} />}
          </g>
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{head}</p>
        <p>{body}</p>
      </div>
    </FigureFrame>
  );
}
