import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import Knob from '../signals-and-oscilloscope/Knob.jsx';
import { CHIP_CLOCKS, SCK_OPTIONS, SIGNATURE, PROG_ENABLE, minPhaseCycles, maxSck, phaseCycles, ispAnswers, hex } from './debugModel.js';

// An ISP programmer wired to an ATmega328P. The learner turns the programmer's SCK dial and picks the
// chip's clock fuses; one SCK period is drawn over the chip's CPU clock ticks. The chip only answers
// (echoes 0x53, then gives its signature) when each SCK half lasts more than 2 CPU cycles (3 at 12 MHz
// and above), and never when it has no clock at all.

const freq = (f) => (f >= 1e6 ? `${f / 1e6} MHz` : `${f / 1e3} kHz`);
const WIRES = [
  { sig: 'MOSI', pin: 'PB3', no: 17, dir: 1 },
  { sig: 'MISO', pin: 'PB4', no: 18, dir: -1 },
  { sig: 'SCK', pin: 'PB5', no: 19, dir: 1 },
  { sig: 'RESET', pin: 'RESET', no: 1, dir: 1 },
  { sig: 'VCC', pin: 'VCC', no: 7, dir: 0 },
  { sig: 'GND', pin: 'GND', no: 8, dir: 0 },
];

export default function IspFirstContact() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [sckIdx, setSckIdx] = useState(SCK_OPTIONS.indexOf(500e3));
  const [clockId, setClockId] = useState('factory');
  const clk = CHIP_CLOCKS.find((c) => c.id === clockId);
  const fsck = SCK_OPTIONS[sckIdx];
  const ok = ispAnswers(clk.fck, fsck);
  const cycles = clk.fck ? phaseCycles(clk.fck, fsck) : 0;
  const need = clk.fck ? minPhaseCycles(clk.fck) : null;

  const W = narrow ? 400 : 780;
  const fs = narrow ? 15 : 12;
  const prog = narrow ? { x: 10, y: 34, w: 120, h: 220 } : { x: 16, y: 34, w: 130, h: 220 };
  const chip = narrow ? { x: 290, y: 34, w: 100, h: 220 } : { x: 560, y: 34, w: 200, h: 220 };
  const wy = (i) => prog.y + 34 + i * 32;
  const strip = narrow ? { x: 20, y: 364, w: 360 } : { x: 220, y: 344, w: 520 };
  const H = strip.y + 130;

  // one SCK period across the strip, with the CPU clock's ticks below it
  const per = clk.fck ? clk.fck / fsck : 0;
  const tickN = Math.round(per);
  const dense = tickN > 160;
  const sx0 = strip.x;
  const sw = strip.w;
  const hiY = strip.y + 10;
  const loY = strip.y + 44;
  const sck = `M${sx0},${loY} L${sx0},${hiY} L${sx0 + sw / 2},${hiY} L${sx0 + sw / 2},${loY} L${sx0 + sw},${loY}`;
  const max = clk.fck ? maxSck(clk.fck) : 0;

  return (
    <FigureFrame
      title="First contact: read the chip's signature over ISP"
      kind="interactive"
      hint="Turn the SCK dial on the programmer, then change the chip's clock fuses."
      caption="A signature read proves power, ground, clock, reset and the wiring all work. Each half of the programmer's SCK must last more than 2 of the chip's own clock cycles, so a factory-fresh chip at 1 MHz needs SCK below 250 kHz, and a chip with no clock never answers."
      description={`ISP wiring: MOSI to PB3 pin 17, MISO from PB4 pin 18, SCK to PB5 pin 19, RESET to pin 1 held low, VCC pin 7, GND pin 8. Chip clock: ${clk.label}. Programmer SCK ${freq(fsck)}. ${clk.fck ? `Each SCK half lasts ${cycles.toFixed(cycles < 10 ? 1 : 0)} CPU cycles; more than ${need} are needed, so SCK must stay below ${freq(Math.round(max))}.` : 'There is no CPU clock.'} ${ok ? 'The chip echoes 0x53 and returns the signature 0x1E 0x95 0x0F.' : 'The chip does not echo 0x53.'}`}
      controls={
        <>
          <Segmented label="Chip clock (fuses)" value={clockId} options={CHIP_CLOCKS.map((c) => ({ value: c.id, label: c.label }))} onChange={setClockId} />
          <Readout label="SCK must stay below" value={clk.fck ? freq(Math.round(max / 1000) * 1000) : 'no clock'} />
          <Readout label="Signature" value={ok ? SIGNATURE.map(hex).join(' ') : 'no answer'} tone={ok ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="ISP programmer wired to an ATmega328P, and one SCK period over the chip clock">
        {/* programmer */}
        <rect x={prog.x} y={prog.y} width={prog.w} height={prog.h} rx="10" fill="#d9d3c5" stroke={ui.ink} strokeWidth="1.5" />
        <text x={prog.x + 10} y={prog.y - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>ISP programmer</text>
        {!narrow && <text x={prog.x + 12} y={prog.y + 20} fontSize={fs - 2} fill={ui.ink2}>USB to the PC</text>}
        {/* chip */}
        <rect x={chip.x} y={chip.y} width={chip.w} height={chip.h} rx="6" fill="#232326" />
        <text x={chip.x + chip.w / 2} y={chip.y - 10} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>ATmega328P</text>
        <text x={chip.x + chip.w - 8} y={chip.y + chip.h - 30} textAnchor="end" fontSize={fs - 1} fill="#d9d9de">clock:</text>
        <text x={chip.x + chip.w - 8} y={chip.y + chip.h - 12} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={clk.fck ? '#9df0a8' : '#ff8a7a'}>{clk.fck ? freq(clk.fck) : 'none'}</text>
        {WIRES.map((w, i) => {
          const y = wy(i);
          const active = w.sig === 'MISO' ? ok : true;
          const col = w.sig === 'SCK' ? ui.accent : w.sig === 'MISO' ? (ok ? ui.ok : '#b9a585') : ui.ink;
          const xa = prog.x + prog.w;
          const xb = chip.x;
          return (
            <g key={w.sig}>
              <line x1={xa} x2={xb} y1={y} y2={y} stroke={col} strokeWidth={w.sig === 'SCK' ? 3 : 2} strokeDasharray={active ? undefined : '5 4'} />
              {w.dir !== 0 && (
                <path d={w.dir > 0 ? `M${xb - 12},${y - 5} l10,5 l-10,5` : `M${xa + 12},${y - 5} l-10,5 l10,5`} fill="none" stroke={col} strokeWidth="2" />
              )}
              <text x={xa - 8} y={y + 4} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>{w.sig}</text>
              <text x={xb + 8} y={y + 4} fontSize={fs - 1} fill="#d9d9de">{narrow ? w.pin : `${w.pin}, pin ${w.no}`}</text>
              {!narrow && w.sig === 'RESET' && <text x={(xa + xb) / 2} y={y - 6} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>held low while programming</text>}
            </g>
          );
        })}
        <Knob
          x={narrow ? prog.x + prog.w / 2 + 150 : (prog.x + prog.w + chip.x) / 2}
          y={narrow ? 292 : 272}
          label="SCK"
          options={SCK_OPTIONS}
          index={sckIdx}
          onChange={setSckIdx}
          format={freq}
          fs={fs}
          r={18}
        />
        {!narrow && (
          <text x={(prog.x + prog.w + chip.x) / 2} y={prog.y - 10} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
            {`sends ${PROG_ENABLE.map(hex).join(' ')}`}
          </text>
        )}
        {/* result on MISO */}
        <text x={narrow ? chip.x - 8 : (prog.x + prog.w + chip.x) / 2} y={wy(1) + (narrow ? 22 : 20)} textAnchor={narrow ? 'end' : 'middle'} fontSize={fs} fontWeight="800" fill={ok ? ui.ok : ui.bad}>
          {ok ? (narrow ? 'echo 0x53' : 'echoes 0x53: in sync') : 'no echo'}
        </text>

        {/* one SCK period over the CPU clock */}
        <text x={strip.x} y={strip.y - 14} fontSize={fs} fontWeight="800" fill={ui.ink}>{narrow ? 'One SCK period' : 'One SCK period, over the chip clock'}</text>
        <path d={sck} fill="none" stroke={ui.accent} strokeWidth="2.6" />
        {clk.fck ? (
          dense ? (
            <rect x={sx0} y={loY + 12} width={sw} height="14" fill={ui.ink2} opacity="0.35" />
          ) : (
            Array.from({ length: tickN + 1 }, (_, i) => (
              <line key={i} x1={sx0 + (sw * i) / per} x2={sx0 + (sw * i) / per} y1={loY + 12} y2={loY + 26} stroke={ui.ink} strokeWidth={tickN > 60 ? 1 : 1.6} />
            ))
          )
        ) : (
          <line x1={sx0} x2={sx0 + sw} y1={loY + 19} y2={loY + 19} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
        )}
        <text x={sx0} y={loY + 44} fontSize={fs - 1} fill={ui.ink2}>{clk.fck ? `chip clock, ${freq(clk.fck)}` : narrow ? 'chip clock: none' : 'chip clock: none, the crystal it was set for is not running'}</text>
        {clk.fck > 0 && (
          <text x={sx0 + sw / 4} y={hiY - 4} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ok ? ui.ok : ui.bad}>
            {`high: ${cycles.toFixed(cycles < 10 ? 1 : 0)} cycles${narrow ? '' : ` (need > ${need})`}`}
          </text>
        )}
        <text x={sx0 + sw} y={loY + 66} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{`SCK ${freq(fsck)}: period ${(1e6 / fsck).toFixed(fsck > 1e6 ? 2 : 1)} µs`}</text>
      </svg>
      <div className={`fk-panel fk-panel--${ok ? 'ok' : 'bad'}`} aria-live="polite">
        <p className="fk-panel__title">{ok ? `Signature ${SIGNATURE.map(hex).join(' ')}: an ATmega328P` : 'The programmer cannot enable programming'}</p>
        <p>
          {!clk.fck
            ? 'The fuses ask for a crystal that is not running, so the chip has no clock and cannot answer at any SCK speed. Give it a valid clock first.'
            : ok
              ? `Each SCK half lasts ${cycles.toFixed(cycles < 10 ? 1 : 0)} CPU cycles, more than the ${need} the datasheet requires. Power, ground, clock, reset and wiring are all proven.`
              : `Each SCK half lasts only ${cycles.toFixed(1)} CPU cycles; the datasheet needs more than ${need}. Slow the programmer below ${freq(Math.round(max / 1000) * 1000)}.`}
        </p>
      </div>
    </FigureFrame>
  );
}
