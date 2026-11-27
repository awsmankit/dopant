import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Toggle } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout } from './scopeModel.js';
import { MODES, CS_RISE, sclkEdges, sampleTimes, changeTimes, sampleIsRising, dataCells, receive, bitsToByte } from './spiModel.js';

const ROWS = {
  cs: { hi: 3.5, lo: 2.7, name: 'CS' },
  sclk: { hi: 1.6, lo: 0.8, name: 'SCLK' },
  mosi: { hi: -0.4, lo: -1.2, name: 'MOSI' },
  miso: { hi: -2.4, lo: -3.2, name: 'MISO' },
};
const hex = (b) => (b === null ? 'unreliable' : `0x${b.toString(16).toUpperCase().padStart(2, '0')}`);

function edgePoints(edges, t0, t1, hi, lo) {
  const pts = [[t0, edges[0][1] ? hi : lo]];
  for (let i = 1; i < edges.length; i++) {
    const [t, v] = edges[i];
    pts.push([t, edges[i - 1][1] ? hi : lo], [t, v ? hi : lo]);
  }
  pts.push([t1, edges[edges.length - 1][1] ? hi : lo]);
  return pts;
}
function cellPoints(cells, hi, lo) {
  const pts = [];
  cells.forEach((c, i) => {
    const y = c.level ? hi : lo;
    if (i > 0) pts.push([c.t0, cells[i - 1].level ? hi : lo]);
    pts.push([c.t0, y], [c.t1, y]);
  });
  return pts;
}

export default function SpiMode0Timing() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [mosi, setMosi] = useState(0xa5);
  const [miso, setMiso] = useState(0x3c);
  const [mode, setMode] = useState(0);
  const [wrongPeripheral, setWrong] = useState(false);
  const pMode = mode === 0 && wrongPeripheral ? 1 : mode;

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout({ x: narrow ? 50 : 64, y: 26, w: narrow ? 362 : 700, h: narrow ? 250 : 270, divX: 21, divY: 8, tDiv: 1, tLeft: -2, vDiv: 1 });
  const H = L.y + L.h + 70;
  const y = (row, v) => L.vy(v ? ROWS[row].hi : ROWS[row].lo);
  const ymid = (row) => L.vy((ROWS[row].hi + ROWS[row].lo) / 2);

  const mosiCells = dataCells(mosi, mode);
  const misoCells = dataCells(miso, pMode, mode);
  const samples = sampleTimes(mode);
  const pSamples = sampleTimes(pMode, mode);
  const changes = changeTimes(mode);
  const rxByPeripheral = receive(mosi, mode, pMode, mode);
  const rxByController = receive(miso, pMode, mode, mode);
  const rising = sampleIsRising(mode);
  const { cpol, cpha } = MODES[mode];

  const csEdges = [[-Infinity, 1], [0, 0], [CS_RISE, 1]];
  const lastEnd = (cells) => cells[7].t1;

  const toggle = (which, bit) => (which === 'mosi' ? setMosi((b) => b ^ (1 << bit)) : setMiso((b) => b ^ (1 << bit)));
  const cellButton = (which, c) => {
    const x0 = L.tx(c.t0);
    const x1 = L.tx(c.t1);
    const own = which === 'mosi' ? signal.high : ui.blue;
    return (
      <g
        key={`${which}${c.bit}`}
        role="button"
        tabIndex={0}
        aria-label={`${which.toUpperCase()} bit ${c.bit}, now ${c.level}. Toggle`}
        style={{ cursor: 'pointer' }}
        className="fk-drag"
        onClick={() => toggle(which, c.bit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle(which, c.bit);
          }
        }}
      >
        <rect x={x0 + 1} y={y(which, 1) - 6} width={x1 - x0 - 2} height={y(which, 0) - y(which, 1) + 12} fill="transparent" />
        <text x={(x0 + x1) / 2} y={ymid(which) + 5} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={c.level ? own : ui.ink2} className="fk-num" stroke="#fffaf0" strokeWidth="4" paintOrder="stroke">
          {c.level}
        </text>
        <rect x={x0 + 2} y={y(which, 1) - 4} width={x1 - x0 - 4} height={y(which, 0) - y(which, 1) + 8} rx="4" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
      </g>
    );
  };

  return (
    <FigureFrame
      title="One SPI byte each way at once"
      kind="interactive"
      hint="Click the bits on MOSI or MISO to change the bytes, then switch the mode or give the peripheral the wrong one."
      caption="In mode 0 the clock idles low; each side puts its next bit on the line at a falling edge and the other side reads it at the next rising edge, half a clock later. Both bytes move at the same time, and CS going low then high frames the transfer. At the Uno's 8 MHz, the byte takes 1 µs."
      description={`SPI mode ${mode} (CPOL ${cpol}, CPHA ${cpha}): SCLK idles ${cpol ? 'high' : 'low'} and data is sampled on ${rising ? 'rising' : 'falling'} edges. CS falls, eight clock pulses, CS rises. MOSI carries ${hex(mosi)} (${mosiCells.map((c) => c.level).join(', ')}), MISO carries ${hex(miso)} (${misoCells.map((c) => c.level).join(', ')}), both MSB first. The peripheral reads ${hex(bitsToByte(rxByPeripheral))} and the controller reads ${hex(bitsToByte(rxByController))}.`}
      controls={
        <>
          <Segmented label="SPI mode" value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m.mode, label: `Mode ${m.mode}` }))} />
          {mode === 0 && <Toggle label="Peripheral actually needs mode 1" checked={wrongPeripheral} onChange={setWrong} />}
          <Readout label="Clock" value={`idles ${cpol ? 'high' : 'low'}, read on ${rising ? 'rising ↑' : 'falling ↓'}`} />
          <Readout label="Peripheral reads MOSI" value={hex(bitsToByte(rxByPeripheral))} tone={bitsToByte(rxByPeripheral) === mosi ? 'good' : 'bad'} />
          <Readout label="Controller reads MISO" value={hex(bitsToByte(rxByController))} tone={bitsToByte(rxByController) === miso ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`SPI mode ${mode} timing diagram`}>
        <ScopeScreen L={L} fs={fs} showCentre={false} gridOpacity={0.6}>
          <rect x={L.tx(0)} y={L.y} width={L.tx(CS_RISE) - L.tx(0)} height={L.h} fill={ui.accent} opacity="0.05" />
          {changes.map((t) => (
            <line key={`c${t}`} x1={L.tx(t)} x2={L.tx(t)} y1={y('sclk', 1) - 6} y2={L.y + L.h} stroke={ui.ink2} strokeDasharray="1 3" />
          ))}
          {samples.map((t) => (
            <line key={`s${t}`} x1={L.tx(t)} x2={L.tx(t)} y1={y('sclk', 1) - 6} y2={L.y + L.h} stroke={ui.accent} strokeWidth="1.3" strokeDasharray="5 3" />
          ))}
          <Trace L={L} points={edgePoints(csEdges, L.t0, L.t1, ROWS.cs.hi, ROWS.cs.lo)} />
          <Trace L={L} points={edgePoints(sclkEdges(mode), L.t0, L.t1, ROWS.sclk.hi, ROWS.sclk.lo)} />
          {/* MOSI: don't care outside the byte */}
          <Trace L={L} points={[[L.t0, -0.8], [mosiCells[0].t0, -0.8]]} color={signal.highZ} dash="4 4" />
          <Trace L={L} points={[[lastEnd(mosiCells), -0.8], [L.t1, -0.8]]} color={signal.highZ} dash="4 4" />
          <Trace L={L} points={cellPoints(mosiCells, ROWS.mosi.hi, ROWS.mosi.lo)} color={signal.high} width={2.4} />
          {/* MISO: high impedance while CS is high */}
          <Trace L={L} points={[[L.t0, -2.8], [misoCells[0].t0, -2.8]]} color={signal.highZ} dash="4 4" />
          <Trace L={L} points={[[lastEnd(misoCells), -2.8], [L.t1, -2.8]]} color={signal.highZ} dash="4 4" />
          <Trace L={L} points={cellPoints(misoCells, ROWS.miso.hi, ROWS.miso.lo)} color={ui.blue} width={2.4} />
          {samples.map((t) => (
            <path key={`a${t}`} d={rising ? `M${L.tx(t) - 5},${ymid('sclk') + 4} l5,-8 l5,8 Z` : `M${L.tx(t) - 5},${ymid('sclk') - 4} l5,8 l5,-8 Z`} fill={ui.accent} />
          ))}
          {wrongPeripheral && mode === 0 &&
            pSamples.map((t) => <circle key={`p${t}`} cx={L.tx(t)} cy={ymid('mosi')} r="6" fill="none" stroke={ui.bad} strokeWidth="1.8" />)}
        </ScopeScreen>
        {Object.entries(ROWS).map(([k, r]) => (
          <text key={k} x={L.x - 6} y={L.vy((r.hi + r.lo) / 2) + 4} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={k === 'mosi' ? signal.high : k === 'miso' ? ui.blue : ui.ink}>
            {r.name}
          </text>
        ))}
        {mosiCells.map((c) => (
          <text key={`b${c.bit}`} x={L.tx((c.t0 + c.t1) / 2)} y={L.y - 6} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{c.bit}</text>
        ))}
        {!narrow && <text x={L.tx(mosiCells[0].t0) - 6} y={L.y - 6} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>bit</text>}
        <Label x={L.tx(-1.9)} y={y('cs', 1) - 6} fs={fs - 1} color={ui.ink2}>idle</Label>
        <Label x={L.tx(8.5)} y={y('cs', 0) - 6} fs={fs - 1} color={ui.ink2} anchor="middle">CS low: this peripheral is selected</Label>
        {mosiCells.map((c) => cellButton('mosi', c))}
        {misoCells.map((c) => cellButton('miso', c))}
        {/* legend */}
        <g transform={`translate(${L.x} ${L.y + L.h + 22})`} fontSize={fs - 1}>
          <line x1="0" x2="18" y1="-4" y2="-4" stroke={ui.accent} strokeWidth="1.5" strokeDasharray="5 3" />
          <text x="24" y="0" fill={ui.ink}>{`read here (${rising ? 'rising' : 'falling'} edges)`}</text>
          <line x1={narrow ? 196 : 220} x2={narrow ? 214 : 238} y1="-4" y2="-4" stroke={ui.ink2} strokeDasharray="1 3" strokeWidth="1.5" />
          <text x={narrow ? 220 : 244} y="0" fill={ui.ink}>data changes here</text>
          {!narrow && <text x="0" y="22" fill={ui.ink2}>
            {`${mosi.toString(2).padStart(8, '0')} → peripheral reads ${hex(bitsToByte(rxByPeripheral))};  ${miso.toString(2).padStart(8, '0')} → controller reads ${hex(bitsToByte(rxByController))}`}
          </text>}
          {wrongPeripheral && mode === 0 && (
            <text x="0" y={narrow ? 22 : 40} fill={ui.bad} fontWeight="700">
              {narrow ? 'Mode 1 reads on falling edges, as MOSI changes.' : 'A mode 1 peripheral reads on falling edges, exactly when the controller changes MOSI: every bit is a coin toss.'}
            </text>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
