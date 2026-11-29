import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { BUSES, controllerPins } from './serialModel.js';

// Aha: the three buses differ in what a new device costs. UART cannot take one, I²C takes one for
// free (an address), SPI takes one more chip-select wire per device.

const MAX = 3;
const NAMES = {
  uart: [{ name: 'USB-serial', sub: 'to the PC' }],
  i2c: [
    { name: 'Sensor', sub: '0x48' },
    { name: 'Sensor', sub: '0x49' },
    { name: 'Memory', sub: '0x50' },
  ],
  spi: [
    { name: 'Flash', sub: 'CS1' },
    { name: 'Display', sub: 'CS2' },
    { name: 'ADC', sub: 'CS3' },
  ],
};
const LANES = { uart: { top: 8, bottom: 106 }, i2c: { top: 114, bottom: 260 }, spi: { top: 268, bottom: 444 } };
const H = 452;
const CX0 = 10;
const CX1 = 96;

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

function SvgButton({ x, y, w, label, text, onClick, disabled, k }) {
  return (
    <g
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onClick();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (!disabled) onKey(onClick)(e);
      }}
      style={{ cursor: disabled ? 'default' : 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={24} rx={12} fill={disabled ? ui.grid : '#fffaf0'} stroke={disabled ? ui.grid : ui.accent} strokeWidth="1.6" />
      <text x={x + w / 2} y={y + 16.5} textAnchor="middle" fontSize={12.5 * k} fontWeight="700" fill={disabled ? ui.ink2 : ui.accent}>
        {text}
      </text>
    </g>
  );
}

function Device({ x, y, w, h, name, sub, active, k }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill="#fffaf0" stroke={active ? ui.accent : ui.ink} strokeWidth={active ? 2.2 : 1.6} />
      <text x={x + w / 2} y={y + h / 2 - 2} textAnchor="middle" fontSize={12.5 * k} fontWeight="700" fill={ui.ink}>{name}</text>
      <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" fontSize={11.5 * k} fill={ui.ink2} className="fk-num">{sub}</text>
    </g>
  );
}

function Pin({ y, text, k }) {
  return (
    <text x={CX1 - 5} y={y + 4} textAnchor="end" fontSize={10.5 * k} fontWeight="700" fill={ui.ink2}>{text}</text>
  );
}

export default function BusBoardMap() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const W = narrow ? 400 : 640;
  const k = narrow ? 1.2 : 1;
  const [sel, setSel] = useState('i2c');
  const [count, setCount] = useState({ uart: 1, i2c: 2, spi: 2 });
  const [blocked, setBlocked] = useState(false);

  const slotX0 = narrow ? 140 : 180;
  const slotW = (W - 12 - slotX0) / MAX;
  const devX = (i) => slotX0 + i * slotW + 6;
  const devW = slotW - 12;
  const lineEnd = (n) => devX(n - 1) + devW / 2;
  const colour = (bus) => (sel === bus ? ui.accent : ui.ink);

  const add = (bus) => {
    setSel(bus);
    if (BUSES[bus].pointToPoint || count[bus] >= MAX) {
      setBlocked(bus === 'uart');
      return;
    }
    setBlocked(false);
    setCount((c) => ({ ...c, [bus]: Math.min(MAX, c[bus] + 1) }));
  };
  const remove = (bus) => {
    setSel(bus);
    setBlocked(false);
    setCount((c) => ({ ...c, [bus]: Math.max(1, c[bus] - 1) }));
  };

  const b = BUSES[sel];
  const pins = controllerPins(sel, count[sel]);

  const header = (bus) => {
    const { top } = LANES[bus];
    const n = count[bus];
    const p = controllerPins(bus, n);
    const bw = narrow ? 74 : 74;
    return (
      <g>
        <text x={CX1 + 14} y={top + 20} fontSize={15 * k} fontWeight="800" fill={colour(bus)}>{BUSES[bus].name}</text>
        <text x={CX1 + 14 + { uart: 50, i2c: 36, spi: 38 }[bus] * k} y={top + 20} fontSize={12 * k} fill={ui.ink2} className="fk-num">
          {narrow ? `${p} pins` : `${p} pins, ${n} ${n === 1 ? 'device' : 'devices'}`}
        </text>
        <SvgButton x={W - 12 - 2 * bw - 6} y={top + 4} w={bw} text="− device" label={`Remove a device from ${BUSES[bus].name}`} onClick={() => remove(bus)} disabled={n <= 1} k={k} />
        <SvgButton x={W - 12 - bw} y={top + 4} w={bw} text="+ device" label={`Add a device to ${BUSES[bus].name}`} onClick={() => add(bus)} disabled={bus !== 'uart' && n >= MAX} k={k} />
      </g>
    );
  };

  const lane = (bus, body) => {
    const { top, bottom } = LANES[bus];
    return (
      <g
        key={bus}
        role="button"
        tabIndex={0}
        aria-pressed={sel === bus}
        aria-label={`${BUSES[bus].name} bus: ${controllerPins(bus, count[bus])} controller pins for ${count[bus]} ${count[bus] === 1 ? 'device' : 'devices'}. Select to see its properties`}
        onClick={() => {
          setSel(bus);
          setBlocked(false);
        }}
        onKeyDown={onKey(() => {
          setSel(bus);
          setBlocked(false);
        })}
        style={{ cursor: 'pointer' }}
      >
        <rect x={CX1 + 4} y={top} width={W - CX1 - 8} height={bottom - top} rx={10} fill={sel === bus ? '#fde3cc' : '#fffaf0'} opacity={sel === bus ? 0.9 : 0.5} stroke={sel === bus ? ui.accent : 'none'} strokeWidth="1.5" />
        {body}
        {header(bus)}
      </g>
    );
  };

  // UART: TX and RX, crossed over to the one partner
  const uTop = LANES.uart.top;
  const yTx = uTop + 46;
  const yRx = uTop + 72;
  const ux = devX(0);
  const crossA = ux - 60;
  const crossB = ux - 20;
  const uart = (
    <g stroke={colour('uart')} strokeWidth="2" fill="none">
      <path d={`M${CX1},${yTx} H${crossA} L${crossB},${yRx} H${ux}`} />
      <path d={`M${CX1},${yRx} H${crossA} L${crossB},${yTx} H${ux}`} />
    </g>
  );

  // I²C: two shared lines with pull-ups; every device taps both
  const iTop = LANES.i2c.top;
  const ySda = iTop + 72;
  const yScl = iTop + 88;
  const yRail = iTop + 34;
  const iDevY = iTop + 100;
  const n2 = count.i2c;
  const i2c = (
    <g>
      <g stroke={colour('i2c')} strokeWidth="2" fill="none">
        <path d={`M${CX1},${ySda} H${lineEnd(n2)}`} />
        <path d={`M${CX1},${yScl} H${lineEnd(n2) + 10}`} />
        {Array.from({ length: n2 }, (_, i) => (
          <g key={i}>
            <path d={`M${devX(i) + devW / 2 - 10},${ySda} V${iDevY}`} />
            <path d={`M${devX(i) + devW / 2 + 10},${yScl} V${iDevY}`} />
          </g>
        ))}
        {/* pull-up resistors to the supply */}
        {[0, 1].map((k) => {
          const x = CX1 + 22 + k * 16;
          const y = k === 0 ? ySda : yScl;
          return <path key={k} d={`M${x},${yRail} V${yRail + 4} l-4,2 l8,4 l-8,4 l8,4 l-4,2 V${y}`} />;
        })}
        <path d={`M${CX1 + 14},${yRail} H${CX1 + 48}`} />
      </g>
      <circle cx={CX1 + 22} cy={ySda} r="3" fill={colour('i2c')} />
      <circle cx={CX1 + 38} cy={yScl} r="3" fill={colour('i2c')} />
      {Array.from({ length: n2 }, (_, i) => (
        <g key={i}>
          <circle cx={devX(i) + devW / 2 - 10} cy={ySda} r="3" fill={colour('i2c')} />
          <circle cx={devX(i) + devW / 2 + 10} cy={yScl} r="3" fill={colour('i2c')} />
        </g>
      ))}
      <text x={CX1 + 52} y={yRail + 4} fontSize={11 * k} fill={ui.ink2}>+V, pull-ups</text>
      {Array.from({ length: n2 }, (_, i) => (
        <Device key={i} x={devX(i)} y={iDevY} w={devW} h={40} {...NAMES.i2c[i]} active={sel === 'i2c'} k={k} />
      ))}
    </g>
  );

  // SPI: three shared lines plus one chip select per device
  const sTop = LANES.spi.top;
  const n3 = count.spi;
  const ySh = [sTop + 40, sTop + 56, sTop + 72];
  const yCs = (i) => sTop + 92 + i * 14;
  const sDevY = sTop + 128;
  const tap = (i, k) => devX(i) + 10 + k * ((devW - 20) / 3);
  const spi = (
    <g>
      <g stroke={colour('spi')} strokeWidth="2" fill="none">
        {ySh.map((y, k) => (
          <path key={k} d={`M${CX1},${y} H${tap(n3 - 1, k)}`} />
        ))}
        {Array.from({ length: n3 }, (_, i) => (
          <g key={i}>
            {ySh.map((y, k) => (
              <path key={k} d={`M${tap(i, k)},${y} V${sDevY}`} />
            ))}
            <path d={`M${CX1},${yCs(i)} H${tap(i, 3)} V${sDevY}`} />
          </g>
        ))}
      </g>
      {Array.from({ length: n3 }, (_, i) => (
        <g key={i}>
          {ySh.map((y, k) => (
            <circle key={k} cx={tap(i, k)} cy={y} r="3" fill={colour('spi')} />
          ))}
        </g>
      ))}
      {Array.from({ length: n3 }, (_, i) => (
        <Device key={i} x={devX(i)} y={sDevY} w={devW} h={40} {...NAMES.spi[i]} active={sel === 'spi'} k={k} />
      ))}
    </g>
  );

  return (
    <FigureFrame
      title="Three buses on one board"
      kind="interactive"
      hint="Press + device on each bus and watch how many controller pins it costs. Click a bus to compare it."
      caption="A UART joins exactly two chips. I²C puts every device on the same two wires and tells them apart by address. SPI shares its clock and data wires but needs one more chip-select wire for every device."
      illustrative="one controller, ground wires not drawn; device names and the 0x50 address are examples."
      description={`A microcontroller on the left drives three buses. UART: TX and RX crossed over to a USB-serial chip, 2 pins. I²C: SDA and SCL with pull-ups to the supply, shared by ${count.i2c} devices, 2 pins. SPI: SCLK, MOSI and MISO shared by ${count.spi} devices plus one chip select each, ${controllerPins('spi', count.spi)} pins. Selected: ${b.name}. Clock: ${b.clock} Devices: ${b.devices}. Typical speed: ${b.speed}. Acknowledge: ${b.ack}. Good for: ${b.goodFor}.`}
      controls={
        <>
          <Readout label={`${b.name} controller pins`} value={`${pins} for ${count[sel]} ${count[sel] === 1 ? 'device' : 'devices'}`} />
          <Readout label="Typical speed" value={b.speed.split(';')[0].split(' (')[0]} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three serial buses from one microcontroller" style={{ userSelect: 'none' }}>
        {lane('uart', uart)}
        {lane('i2c', i2c)}
        {lane('spi', spi)}
        {/* the partner of the UART */}
        <Device x={ux} y={uTop + 34} w={devW + slotW} h={50} {...NAMES.uart[0]} active={sel === 'uart'} k={k} />
        <text x={ux + 6} y={yTx + 4} fontSize={10.5 * k} fontWeight="700" fill={ui.ink2}>TX</text>
        <text x={ux + 6} y={yRx + 4} fontSize={10.5 * k} fontWeight="700" fill={ui.ink2}>RX</text>
        {blocked && (
          <text x={CX1 + 14} y={uTop + 93} fontSize={11.5 * k} fontWeight="700" fill={ui.bad}>{narrow ? 'A UART has only two ends' : 'Point to point: a UART link has only two ends'}</text>
        )}

        {/* the controller */}
        <rect x={CX0} y={uTop + 30} width={CX1 - CX0} height={sDevY + 40 - uTop - 30} rx={8} fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
        <text x={(CX0 + CX1) / 2} y={(uTop + sDevY + 70) / 2 - 8} textAnchor="middle" fontSize={13} fontWeight="800" fill={ui.ink}>Micro-</text>
        <text x={(CX0 + CX1) / 2} y={(uTop + sDevY + 70) / 2 + 8} textAnchor="middle" fontSize={13} fontWeight="800" fill={ui.ink}>controller</text>
        <Pin y={yTx} text="TX" k={k} />
        <Pin y={yRx} text="RX" k={k} />
        <Pin y={ySda} text="SDA" k={k} />
        <Pin y={yScl} text="SCL" k={k} />
        <Pin y={ySh[0]} text="SCLK" k={k} />
        <Pin y={ySh[1]} text="MOSI" k={k} />
        <Pin y={ySh[2]} text="MISO" k={k} />
        {Array.from({ length: n3 }, (_, i) => (
          <Pin key={i} y={yCs(i)} text={`CS${i + 1}`} k={k} />
        ))}
      </svg>
      <div className={`fk-panel${blocked ? ' fk-panel--bad' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{b.name}: {b.devices.toLowerCase()}</p>
        {blocked && <p>A UART link has exactly two ends. A second partner needs a second UART on the controller.</p>}
        <p><strong>Wires:</strong> {b.wires}. <strong>Clock:</strong> {b.clock}</p>
        <p><strong>Direction:</strong> {b.duplex}. <strong>Acknowledge:</strong> {b.ack}.</p>
        <p className="fk-panel__meta">Good for: {b.goodFor}.</p>
      </div>
    </FigureFrame>
  );
}
