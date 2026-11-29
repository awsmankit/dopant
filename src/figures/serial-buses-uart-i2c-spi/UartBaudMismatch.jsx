import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { TX_BAUD, streamLevels, frameStarts, receiveStream, receivedOk, baudError, bitsToMs, hex, printable } from './serialModel.js';

// Aha: the receiver times every bit with its own clock, starting from the start edge. A few percent
// off still reads correctly; twice or half the rate turns every character into garbage, and one sent
// byte can even come out as two.

const TEXT = 'Hi';
const LEVELS = streamLevels(TEXT);
const STARTS = frameStarts(TEXT);
const T0 = -1;
const T1 = 39;
const RX_MIN = 4800;
const RX_MAX = 21000;
const PRESETS = [4800, 9600, 19200];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtBaud = (b) => (b >= 10000 ? `${Math.floor(b / 1000)} ${String(Math.round(b % 1000)).padStart(3, '0')}` : String(Math.round(b)));
const shown = (f) => (f.falseStart ? 'noise' : (printable(f.byte) ?? hex(f.byte)));

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function UartBaudMismatch() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [rx, setRx] = useState(19200);

  const W = narrow ? 420 : 760;
  const fs = narrow ? 15 : 12.5;
  const x0 = narrow ? 12 : 24;
  const x1 = W - (narrow ? 12 : 24);
  const tx = linear([T0, T1], [x0, x1]);
  const yHi = 92;
  const yLo = 132;
  const yBand = 162;
  const yOut = 230;
  const yChips = 274;
  const H = yChips + 44;

  const frames = receiveStream(LEVELS, rx);
  const ok = receivedOk(TEXT, frames);
  const err = baudError(rx);
  const rxBit = TX_BAUD / rx;
  const handleX = tx(10 * rxBit);

  // the transmitted line, idle high outside the frames
  let d = `M${tx(T0)},${yHi}`;
  let prev = 1;
  for (let k = 0; k <= LEVELS.length; k++) {
    const v = k < LEVELS.length ? LEVELS[k] : 1;
    if (v !== prev) d += ` H${tx(k)} V${v ? yHi : yLo}`;
    prev = v;
  }
  d += ` H${tx(T1)}`;

  const setFromX = (x) => setRx(clamp(Math.round((TX_BAUD * 10) / Math.max(0.1, tx.invert(x)) / 50) * 50, RX_MIN, RX_MAX));
  const step = (dir, big) => {
    if (big) {
      const i = PRESETS.findIndex((p) => p >= rx - 1);
      const next = dir > 0 ? PRESETS.find((p) => p > rx + 1) : [...PRESETS].reverse().find((p) => p < rx - 1);
      setRx(next ?? PRESETS[i] ?? rx);
    } else setRx(clamp(Math.round((rx * (1 + dir * 0.01)) / 50) * 50, RX_MIN, RX_MAX));
  };

  const sentText = TEXT.split('').map((c) => `'${c}' (${hex(c.charCodeAt(0))})`).join(' and ');
  const gotText = frames.map((f) => (f.falseStart ? 'a false start' : `${hex(f.byte)}${f.framingError ? ' with a framing error' : ''}`)).join(', ');

  return (
    <FigureFrame
      title="Both ends must agree on the baud rate"
      kind="interactive"
      hint="Click a receiver rate, or drag the orange handle at the end of the receiver's first frame. Watch what the terminal prints."
      caption={`The sender transmits "${TEXT}" at 9600 baud, 104.2 µs per bit. The receiver times each bit with its own clock from the falling start edge. A few percent off and it still reads correctly; at twice or half the rate every character is garbage, and one sent byte can arrive as two.`}
      illustrative="a receiver that takes one sample in the middle of each of its bit times; the AVR takes three samples and votes, which changes the details but not the result."
      description={`Sent at 9600 baud: ${sentText}, with one idle bit between them. Receiver set to ${Math.round(rx)} baud (${err >= 0 ? '+' : ''}${err.toFixed(1)} %). It finds ${frames.length} ${frames.length === 1 ? 'frame' : 'frames'}: ${gotText || 'none'}. ${ok ? 'The text arrives correctly.' : 'The text arrives garbled.'}`}
      controls={
        <>
          <Readout label="Receiver rate" value={`${fmtBaud(rx)} baud`} />
          <Readout label="Mismatch" value={`${err >= 0 ? '+' : ''}${err.toFixed(1)} %`} tone={ok ? 'good' : 'bad'} />
          <Readout label="Terminal prints" value={ok ? `${TEXT}, correct` : `${frames.map(shown).join(' ')}, garbled`} tone={ok ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="UART stream and a receiver at a chosen baud rate" style={{ userSelect: 'none' }}>
        {/* what was sent */}
        <text x={x0} y={20} fontSize={fs} fontWeight="700" fill={ui.ink}>Sender, 9600 baud</text>
        {STARTS.map((s, i) => (
          <g key={s}>
            <path d={`M${tx(s) + 1},${54} V${48} H${tx(s + 10) - 1} V${54}`} fill="none" stroke={ui.ink2} strokeWidth="1.4" />
            <text x={(tx(s) + tx(s + 10)) / 2} y={42} textAnchor="middle" fontSize={fs + 3} fontWeight="800" fill={ui.ink} className="fk-num">
              {`'${TEXT[i]}'`}
            </text>
          </g>
        ))}
        {/* bit grid of the sender */}
        {Array.from({ length: LEVELS.length + 1 }, (_, k) => (
          <line key={k} x1={tx(k)} x2={tx(k)} y1={yHi - 10} y2={yLo + 4} stroke={ui.grid} strokeWidth="1" />
        ))}
        <text x={x0} y={yHi - 16} fontSize={fs - 1.5} fill={ui.ink2}>TX wire</text>
        <path d={d} fill="none" stroke={ui.ink} strokeWidth="2.6" strokeLinejoin="round" />
        {[0, 10, 20, 30].map((k) => (
          <text key={k} x={tx(k)} y={yLo + 18} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2} stroke={ui.paper} strokeWidth="4" paintOrder="stroke" className="fk-num">
            {k === 0 ? '0' : `${bitsToMs(k).toFixed(2)} ms`}
          </text>
        ))}

        {/* the receiver's frames and sample points */}
        {frames.map((f, i) => {
          const end = f.falseStart ? f.start + rxBit : f.start + 10 * rxBit;
          const bad = f.falseStart || f.framingError;
          const fill = i % 2 ? '#dfe7f6' : '#cfdcf3';
          return (
            <g key={`${f.start}-${i}`}>
              <rect x={tx(f.start)} y={yBand} width={Math.max(2, tx(end) - tx(f.start))} height={16} rx={3} fill={bad ? '#fbe7e2' : fill} stroke={bad ? ui.bad : ui.blue} strokeWidth="1.2" />
              {f.samples.map((s, k) => (
                <g key={k}>
                  <line x1={tx(s.t)} x2={tx(s.t)} y1={s.level ? yHi : yLo} y2={yBand} stroke={ui.blue} strokeWidth="1" opacity="0.45" />
                  <circle cx={tx(s.t)} cy={s.level ? yHi : yLo} r={narrow ? 3 : 3.6} fill={(k === 9 && s.level === 0) || (f.falseStart && k === 0) ? ui.bad : ui.blue} stroke="#fff" strokeWidth="1" />
                </g>
              ))}
              <rect x={(tx(f.start) + tx(end)) / 2 - (narrow ? 23 : 28)} y={yOut - 20} width={narrow ? 46 : 56} height={28} rx={6} fill={ok ? '#e6f1e9' : '#fbe7e2'} stroke={ok ? ui.ok : ui.bad} />
              <text x={(tx(f.start) + tx(end)) / 2} y={yOut} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ok ? ui.ok : ui.bad} className="fk-num">
                {shown(f)}
              </text>
              {f.framingError && (
                <text x={(tx(f.start) + tx(end)) / 2} y={yOut + 22} textAnchor="middle" fontSize={fs - 2.5} fill={ui.bad}>
                  {narrow ? 'frame err' : 'framing error'}
                </text>
              )}
            </g>
          );
        })}
        <text x={x0} y={yBand + 32} fontSize={fs - 1.5} fill={ui.blue}>
          {narrow ? 'Receiver: its frames, and what it prints' : 'Receiver: 10 of its own bit times from each falling edge, and what the terminal prints'}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={handleX}
          y={yBand + 8}
          axis="x"
          label="Receiver baud rate (drag the end of its first frame)"
          valueText={`${Math.round(rx)} baud`}
          onDrag={(p) => setFromX(p.x)}
          onStep={step}
        >
          <circle r="13" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
          <rect x={-5} y={-11} width={10} height={22} rx={3} fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

        {/* the receiver's rate setting, clickable */}
        <text x={x0} y={yChips + 4} fontSize={fs} fontWeight="700" fill={ui.ink}>Receiver set to</text>
        {PRESETS.map((p, i) => {
          const w = narrow ? 70 : 76;
          const x = x0 + (narrow ? 128 : 130) + i * (w + 8);
          const on = Math.abs(rx - p) < 1;
          return (
            <g key={p} role="button" tabIndex={0} aria-pressed={on} aria-label={`Set the receiver to ${p} baud`} onClick={() => setRx(p)} onKeyDown={onKey(() => setRx(p))} style={{ cursor: 'pointer' }}>
              <rect x={x} y={yChips - 14} width={w} height={26} rx={13} fill={on ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="1.6" />
              <text x={x + w / 2} y={yChips + 4} textAnchor="middle" fontSize={fs} fontWeight="700" fill={on ? '#fff' : ui.accent} className="fk-num">{fmtBaud(p)}</text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
