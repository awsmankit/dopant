import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, digitalPoints, clamp } from './scopeModel.js';
import { BAUD, bitTime, frameLevels, edgeTimes, sampleTimes, receive, hex, printable, binary, SIMPLE_ERROR_LIMIT } from './uartModel.js';

const TB = bitTime();
const ERR_MAX = 0.1;
const SLOT_NAMES = ['Start', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'Stop'];

export default function UartFrameTiming() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [byte, setByte] = useState(0x4b);
  const [err, setErr] = useState(0);

  const W = narrow ? 440 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout({
    x: narrow ? 14 : 40,
    y: narrow ? 150 : 132,
    w: narrow ? 412 : 720,
    h: 168,
    divX: 12,
    divY: 7,
    tDiv: 100e-6,
    tLeft: -100e-6,
    vDiv: 1,
    vMid: 3,
  });
  const levels = frameLevels(byte);
  const wire = digitalPoints([1, ...levels, 1], { t0: -TB, slot: TB, high: 5, low: 0 });
  wire.unshift([L.t0, 5]);
  wire.push([L.t1, 5]);
  const edges = edgeTimes(byte);
  const samples = sampleTimes(err);
  const rx = receive(byte, err);
  const rxOk = !rx.framingError && rx.byte === byte;

  const toggle = (k) => setByte((b) => b ^ (1 << k));
  const slotX = (k) => L.tx((k + 0.5) * TB);

  // the byte register, drawn MSB first as we write numbers; its links to the wire cross over
  const boxW = narrow ? 40 : 46;
  const regX0 = narrow ? 40 : L.tx(TB) + (L.tx(9 * TB) - L.tx(TB) - 8 * boxW) / 2 - 30;
  const regY = narrow ? 34 : 28;
  const boxX = (col) => regX0 + col * boxW; // col 0 = D7
  const yRx = L.y + L.h + (narrow ? 56 : 42);
  const H = yRx + (narrow ? 68 : 64);

  const stopX = L.tx(samples[9]);
  return (
    <FigureFrame
      title="One UART byte on the wire"
      kind="interactive"
      hint="Click the bits of the byte (or the wire itself) and watch the frame change; then drag the receiver's last sample point to mistune its clock."
      caption={`At ${BAUD} baud each bit lasts 104.2 µs. A frame is a low start bit, the 8 data bits least significant first, then a high stop bit: 10 bit times, 1.04 ms per byte. The receiver times everything from the falling start edge, so its clock may be off by only about 5 % before the last samples land in the wrong bit.`}
      description={`Timing diagram of a UART 8N1 frame at 9600 baud carrying ${hex(byte)} (${binary(byte)}, ${printable(byte)}). The line idles high, falls for the start bit at 0 µs, then sends D0 to D7 as ${levels.slice(1, 9).join(', ')}, then the stop bit. Edges at ${edges.map((t) => (t * 1e6).toFixed(1)).join(', ')} µs. The frame lasts 1.04 ms. The receiver's clock error is ${(err * 100).toFixed(1)} %, and it reads ${hex(rx.byte)}${rx.framingError ? ' with a framing error' : ''}.`}
      controls={
        <>
          <label className="fk-slider" style={{ flex: '0 1 150px', minWidth: 150 }}>
            <span className="fk-slider__label">Type a character</span>
            <input
              type="text"
              maxLength={1}
              value={byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : ''}
              onChange={(e) => e.target.value && setByte(e.target.value.charCodeAt(e.target.value.length - 1) & 0xff)}
              style={{ font: '700 1.1rem var(--mono)', padding: '4px 10px', borderRadius: 8, border: '1.5px solid var(--ink)', background: '#fffaf0', width: '100%', minHeight: 34 }}
            />
          </label>
          <Readout label="Byte" value={`${hex(byte)}  ${printable(byte)}`} />
          <Readout label="Frame time" value="10 × 104.2 µs = 1.04 ms" />
          <Readout label="Receiver clock" value={`${err >= 0 ? '+' : ''}${(err * 100).toFixed(1)} %`} tone={Math.abs(err) > SIMPLE_ERROR_LIMIT ? 'bad' : undefined} />
          <Readout
            label="Receiver reads"
            value={rx.framingError ? `${hex(rx.byte)}, framing error` : rxOk ? `${hex(rx.byte)} correct` : `${hex(rx.byte)} wrong byte`}
            tone={rxOk ? 'good' : 'bad'}
          />
          <Button onClick={() => { setByte(0x4b); setErr(0); }}>Reset to 0x4B</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="UART frame timing diagram">
        {/* the byte register */}
        <text x={regX0} y={regY - 10} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Byte to send <tspan fontWeight="400" fill={ui.ink2}>(written MSB first)</tspan>
        </text>
        {Array.from({ length: 8 }, (_, col) => {
          const k = 7 - col;
          const b = (byte >> k) & 1;
          const x = boxX(col);
          return (
            <g
              key={k}
              role="button"
              tabIndex={0}
              aria-label={`Bit D${k}, now ${b}. Toggle`}
              aria-pressed={b === 1}
              style={{ cursor: 'pointer' }}
              onClick={() => toggle(k)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(k);
                }
              }}
              className="fk-drag"
            >
              <rect x={x + 2} y={regY} width={boxW - 4} height={38} rx="6" fill={b ? signal.high : '#fffaf0'} stroke={b ? signal.high : signal.low} strokeWidth="2" />
              <text x={x + boxW / 2} y={regY + 25} textAnchor="middle" fontSize={fs + 6} fontWeight="800" fill={b ? '#fff' : signal.low} className="fk-num">{b}</text>
              <text x={x + boxW / 2} y={regY + 52} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>D{k}</text>
              <rect x={x + 2} y={regY} width={boxW - 4} height={38} rx="6" fill="none" stroke={ui.accent} strokeWidth="3" className="fk-drag__focus" />
            </g>
          );
        })}
        <text x={boxX(8) + 10} y={regY + 18} fontSize={fs + 2} fontWeight="800" fill={ui.ink} className="fk-num">{hex(byte)}</text>
        <text x={boxX(8) + 10} y={regY + 34} fontSize={fs} fill={ui.ink2}>{printable(byte)}</text>

        {/* links from each register bit to its slot on the wire: they cross, because LSB goes first */}
        {Array.from({ length: 8 }, (_, col) => {
          const k = 7 - col;
          const x1 = boxX(col) + boxW / 2;
          const y1 = regY + 58;
          const x2 = slotX(k + 1);
          const y2 = L.y - 2;
          const b = (byte >> k) & 1;
          return (
            <path
              key={k}
              d={`M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`}
              fill="none"
              stroke={b ? signal.high : signal.low}
              strokeWidth="1.4"
              opacity="0.55"
            />
          );
        })}

        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '' }]} showCentre={false}>
          {SLOT_NAMES.map((name, k) => {
            const isData = k >= 1 && k <= 8;
            const x0 = L.tx(k * TB);
            const x1 = L.tx((k + 1) * TB);
            return (
              <g key={name}>
                <rect x={x0} y={L.y} width={x1 - x0} height={L.h} fill={k === 0 || k === 9 ? ui.grid : 'transparent'} opacity={k === 0 || k === 9 ? 0.45 : 1} />
                <line x1={x0} x2={x0} y1={L.y} y2={L.y + L.h} stroke={ui.ink2} strokeDasharray="1 3" opacity="0.6" />
                <text x={(x0 + x1) / 2} y={L.y + 16} textAnchor="middle" fontSize={narrow && name.length > 2 ? fs - 3 : fs - 1} fontWeight="700" fill={ui.ink2}>{name}</text>
                <text x={(x0 + x1) / 2} y={L.y + L.h / 2 + 6} textAnchor="middle" fontSize={fs + 4} fontWeight="800" fill={levels[k] ? signal.high : signal.low} className="fk-num">
                  {levels[k]}
                </text>
                {isData && (
                  <rect
                    x={x0}
                    y={L.y}
                    width={x1 - x0}
                    height={L.h}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => toggle(k - 1)}
                    aria-hidden="true"
                  />
                )}
              </g>
            );
          })}
          <text x={L.tx(-TB / 2)} y={L.y + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>idle</text>
          <Trace L={L} points={wire} color={ui.ink} width={2.6} />
          {samples.map((t, k) => (
            <g key={k}>
              <line x1={L.tx(t)} x2={L.tx(t)} y1={L.y + L.h - 22} y2={L.y + L.h} stroke={ui.blue} strokeWidth="1.5" />
              <circle cx={L.tx(t)} cy={L.vy(rx.bits[k] ? 5 : 0)} r="4" fill={ui.blue} stroke="#fff" strokeWidth="1.2" />
            </g>
          ))}
        </ScopeScreen>

        {/* edge times */}
        {edges.map((t) => {
          const x = L.tx(t);
          const y = L.y + L.h + 14;
          return narrow ? (
            <text key={t} x={x} y={y} fontSize={fs - 3} fill={ui.ink} transform={`rotate(45 ${x} ${y})`} className="fk-num">
              {(t * 1e6).toFixed(1)}
            </text>
          ) : (
            <text key={t} x={x} y={y} textAnchor="middle" fontSize={fs - 1} fill={ui.ink} className="fk-num">
              {(t * 1e6).toFixed(1)}
            </text>
          );
        })}
        <text x={L.x + L.w} y={L.y + L.h + 14} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{narrow ? '' : 'µs'}</text>

        {/* receiver */}
        <text x={L.x} y={yRx + 14} fontSize={fs - 1} fontWeight="700" fill={ui.blue}>{narrow ? '' : 'Receiver reads'}</text>
        {samples.map((t, k) => (
          <text key={k} x={L.tx(t)} y={yRx + 14} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={rx.bits[k] === levels[k] ? ui.blue : ui.bad} className="fk-num">
            {rx.bits[k]}
          </text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={stopX}
          y={yRx - 10}
          axis="x"
          label="Receiver clock error (drag the stop-bit sample)"
          valueText={`${(err * 100).toFixed(1)} percent`}
          onDrag={(p) => setErr(Math.round(clamp((9.5 * TB) / Math.max(1e-6, L.tx.invert(p.x)) - 1, -ERR_MAX, ERR_MAX) * 1000) / 1000)}
          onStep={(dir, big) => setErr(clamp(err - dir * (big ? 0.02 : 0.005), -ERR_MAX, ERR_MAX))}
        >
          <circle r="12" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <path d="M-7,-6 L7,-6 L0,4 Z" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>
        {!narrow && (
          <Label x={stopX - 16} y={yRx - 6} fs={fs - 1} color={ui.accent} halo={ui.paper} anchor="end">
            {err === 0 ? 'drag to mistune the receiver' : `${err > 0 ? 'fast' : 'slow'} by ${Math.abs(err * 100).toFixed(1)} %`}
          </Label>
        )}
        <Bracket x1={L.tx(0)} x2={L.tx(10 * TB)} y={yRx + 44} label="10 bit times = 1.04 ms" fs={fs} below />
        <Bracket x1={L.tx(0)} x2={L.tx(TB)} y={L.y - 8} label="" fs={fs} color={ui.ink2} tick={3} />
        <text x={L.tx(0)} y={L.y - 14} fontSize={fs - 1} fill={ui.ink2}>{narrow ? '' : '1 bit = 104.2 µs'}</text>
      </svg>
    </FigureFrame>
  );
}
