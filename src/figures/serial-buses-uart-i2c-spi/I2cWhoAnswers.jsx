import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { I2C_TARGETS, addressBits, addressByte, isReserved, whoAnswers, hex } from './serialModel.js';

// Aha: every device hears the same address on the same two wires; only the one whose address matches
// answers, by pulling SDA low on the 9th clock. Nobody ever drives the line high: the pull-up does.

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

function Switch({ x, y, closed, color }) {
  // an open-drain output drawn as a switch from the line to ground
  return (
    <g stroke={color} strokeWidth="2" fill="none" strokeLinecap="round">
      <line x1={x} y1={y} x2={x} y2={y + 14} />
      <circle cx={x} cy={y + 14} r="2.6" fill={color} />
      {closed ? <line x1={x} y1={y + 14} x2={x} y2={y + 36} /> : <line x1={x} y1={y + 16} x2={x + 11} y2={y + 34} />}
      <circle cx={x} cy={y + 36} r="2.6" fill={color} />
      <line x1={x} y1={y + 36} x2={x} y2={y + 44} />
      <line x1={x - 9} y1={y + 44} x2={x + 9} y2={y + 44} />
      <line x1={x - 5.5} y1={y + 48} x2={x + 5.5} y2={y + 48} />
      <line x1={x - 2} y1={y + 52} x2={x + 2} y2={y + 52} />
    </g>
  );
}

export default function I2cWhoAnswers() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [addr, setAddr] = useState(0x48);
  const [rw, setRw] = useState(0);

  const W = narrow ? 420 : 680;
  const fs = 13;
  const ySda = 92;
  const yScl = 116;
  const boxY = 146;
  const boxH = 92;
  const xL = 14;
  const PU = 50; // strip on the left for the pull-ups
  const colW = (W - 2 * xL - PU) / 4;
  const boxX = (i) => xL + PU + i * colW + 4;
  const boxW = colW - 8;
  const sdaTap = (i) => boxX(i) + 14;
  const sclTap = (i) => boxX(i) + boxW - 14;

  const res = whoAnswers(addr);
  const reserved = isReserved(addr);
  const bits = addressBits(addr, rw);
  const byte = addressByte(addr, rw);
  const answerer = I2C_TARGETS.find((t) => res.answering.includes(t.id));
  const sdaColor = res.ack ? signal.low : signal.high;

  const toggleBit = (k) => {
    if (k === 7) setRw((v) => v ^ 1);
    else setAddr((a) => a ^ (1 << (6 - k)));
  };

  // the 9-clock strip
  const stripY = boxY + boxH + 50;
  const cellW = Math.min(56, (W - 2 * xL) / 9);
  const sx0 = (W - 9 * cellW) / 2;
  const hiY = stripY + 10;
  const loY = stripY + 34;
  const levels = [...bits, res.sda];
  let trace = `M${sx0 - 10},${hiY}`;
  levels.forEach((v, k) => {
    const y = v ? hiY : loY;
    trace += ` L${sx0 + k * cellW + 3},${y} L${sx0 + (k + 1) * cellW - 3},${y}`;
  });
  trace += ` L${sx0 + 9 * cellW + 10},${hiY}`;
  const H = stripY + 96;

  return (
    <FigureFrame
      title="Two shared wires, and only one device answers"
      kind="interactive"
      hint="Click a device to call its address, or click the address bits. Watch who pulls SDA low on the 9th clock."
      caption="Every device hears the same 7-bit address and R/W bit. The one whose address matches answers with ACK: it closes its switch and pulls SDA low on the 9th clock. If nobody matches, nothing pulls, the pull-up keeps SDA high, and the controller reads NACK."
      illustrative="each open-drain output is drawn as a switch to ground; the switches during the 9th clock are shown, the address bits themselves come from the controller. The 0x50 memory is an example address."
      description={`An I²C bus: SDA and SCL with 4.7 kΩ pull-ups to +5 V, a controller and three targets: TMP117 sensors at 0x48 and 0x49 and a memory at 0x50. The controller sends address ${hex(addr)} with R/W = ${rw} (${rw ? 'read' : 'write'}), the byte ${hex(byte)}. ${res.ack ? `The ${answerer.name.toLowerCase()} at ${hex(answerer.address)} pulls SDA low on the 9th clock: ACK.` : 'No device matches, SDA stays high on the 9th clock: NACK.'}${reserved ? ' This address is in a reserved group.' : ''}`}
      controls={
        <>
          <Readout label="Address byte" value={`${hex(addr)} << 1 | ${rw} = ${hex(byte)}`} />
          <Readout label="9th clock" value={res.ack ? `ACK from ${hex(addr)}` : 'NACK, nobody answered'} tone={res.ack ? 'good' : 'bad'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="I2C bus with a controller and three targets" style={{ userSelect: 'none' }}>
        {/* supply, pull-ups, the two wires */}
        <g stroke={ui.ink} strokeWidth="2" fill="none">
          <line x1={xL} y1={26} x2={xL + 44} y2={26} />
          {[[xL + 8, ySda], [xL + 30, yScl]].map(([x, y]) => (
            <path key={x} d={`M${x},26 V34 l-6,3 l12,5 l-12,5 l12,5 l-12,5 l12,5 l-6,3 V${y}`} />
          ))}
          <line x1={xL + 30} y1={yScl} x2={W - xL} y2={yScl} />
        </g>
        <line x1={xL + 8} y1={ySda} x2={W - xL} y2={ySda} stroke={sdaColor} strokeWidth="3" />
        <circle cx={xL + 8} cy={ySda} r="3.2" fill={sdaColor} />
        <circle cx={xL + 30} cy={yScl} r="3.2" fill={ui.ink} />
        <text x={xL + 50} y={30} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>+5 V</text>
        <text x={xL + 50} y={50} fontSize={fs - 2} fill={ui.ink2}>pull-ups Rp, 4.7 kΩ</text>
        <text x={xL + 36} y={ySda - 6} fontSize={fs - 2} fontWeight="700" fill={sdaColor}>SDA</text>
        <text x={xL + 36} y={yScl - 6} fontSize={fs - 2} fontWeight="700" fill={ui.ink}>SCL</text>

        {/* devices */}
        {[{ id: 'ctl', name: 'Controller', sub: 'sends address' }, ...I2C_TARGETS].map((t, i) => {
          const isCtl = t.id === 'ctl';
          const answers = res.answering.includes(t.id);
          const called = !isCtl && t.address === addr;
          const x = boxX(i);
          const stroke = answers ? ui.accent : ui.ink;
          const body = (
            <>
              <line x1={sdaTap(i)} y1={ySda} x2={sdaTap(i)} y2={boxY + 8} stroke={answers ? sdaColor : ui.ink} strokeWidth="2" />
              <line x1={sclTap(i)} y1={yScl} x2={sclTap(i)} y2={boxY} stroke={ui.ink} strokeWidth="2" />
              <circle cx={sdaTap(i)} cy={ySda} r="3.2" fill={answers ? sdaColor : ui.ink} />
              <circle cx={sclTap(i)} cy={yScl} r="3.2" fill={ui.ink} />
              <rect x={x} y={boxY} width={boxW} height={boxH} rx={8} fill={answers ? '#fde3cc' : '#fffaf0'} stroke={stroke} strokeWidth={answers ? 2.6 : 1.6} />
              <Switch x={sdaTap(i)} y={boxY + 8} closed={answers} color={answers ? ui.accent : ui.ink2} />
              <text x={sdaTap(i) + 14} y={boxY + 24} fontSize={fs - (narrow ? 1.5 : 0)} fontWeight="800" fill={ui.ink}>{narrow ? (isCtl ? 'Contr.' : t.name.replace('Temp sensor', 'Sensor')) : t.name}</text>
              <text x={sdaTap(i) + 14} y={boxY + 42} fontSize={fs} fontWeight="700" fill={isCtl ? ui.ink2 : ui.blue} className="fk-num">
                {isCtl ? (narrow ? '' : t.sub) : hex(t.address)}
              </text>
              {!isCtl && (
                <text x={sdaTap(i) + 14} y={boxY + 62} fontSize={fs - 1.5} fontWeight={answers ? 800 : 400} fill={answers ? ui.accent : ui.ink2}>
                  {answers ? 'ACK!' : called ? '' : 'not me'}
                </text>
              )}
              {!isCtl && !narrow && (
                <text x={x + boxW / 2} y={boxY + boxH + 16} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2}>{t.part}</text>
              )}
            </>
          );
          return isCtl ? (
            <g key={t.id}>{body}</g>
          ) : (
            <g
              key={t.id}
              role="button"
              tabIndex={0}
              aria-pressed={called}
              aria-label={`Call ${t.name} at ${hex(t.address)}`}
              onClick={() => setAddr(t.address)}
              onKeyDown={onKey(() => setAddr(t.address))}
              style={{ cursor: 'pointer' }}
            >
              {body}
            </g>
          );
        })}

        {/* the address byte and the 9th clock, as SDA levels */}
        <text x={sx0} y={stripY - 14} fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
          {narrow ? 'SDA, one bit per SCL clock' : 'On SDA, one bit per SCL clock: the 7-bit address (MSB first), R/W, then the 9th clock'}
        </text>
        {levels.map((v, k) => {
          const x = sx0 + k * cellW;
          const isAck = k === 8;
          const label = k < 7 ? `A${6 - k}` : k === 7 ? 'R/W' : 'ACK';
          const cell = (
            <>
              <rect x={x + 1} y={stripY} width={cellW - 2} height={44} rx={5} fill={isAck ? (res.ack ? '#e6f1e9' : '#fbe7e2') : '#fffaf0'} stroke={isAck ? (res.ack ? ui.ok : ui.bad) : ui.grid} strokeWidth="1.4" />
              <text x={x + cellW / 2} y={stripY + 62} textAnchor="middle" fontSize={narrow ? fs : fs - 2} fill={ui.ink2}>{label}</text>
              <text x={x + cellW / 2} y={stripY + 82} textAnchor="middle" fontSize={narrow ? fs + 2 : fs} fontWeight="800" fill={v ? signal.high : signal.low} className="fk-num">{v}</text>
            </>
          );
          if (isAck) return <g key={k}>{cell}</g>;
          return (
            <g
              key={k}
              role="button"
              tabIndex={0}
              aria-label={`${label === 'R/W' ? 'Read or write bit' : `Address bit ${label}`}, now ${v}. Toggle`}
              aria-pressed={v === 1}
              onClick={() => toggleBit(k)}
              onKeyDown={onKey(() => toggleBit(k))}
              style={{ cursor: 'pointer' }}
            >
              {cell}
            </g>
          );
        })}
        <path d={trace} fill="none" stroke={ui.ink} strokeWidth="2.4" strokeLinejoin="round" pointerEvents="none" />
        <line x1={sx0 + 8 * cellW + 3} x2={sx0 + 9 * cellW - 3} y1={res.ack ? loY : hiY} y2={res.ack ? loY : hiY} stroke={res.ack ? ui.accent : ui.ink} strokeWidth="4" pointerEvents="none" />
        {reserved && (
          <text x={W / 2} y={stripY + 96 - 2} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={ui.bad}>
            {hex(addr)} is in a reserved group (0000 XXX or 1111 XXX)
          </text>
        )}
      </svg>
    </FigureFrame>
  );
}
