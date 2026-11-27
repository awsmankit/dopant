import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout } from './scopeModel.js';
import { tmp117Read, timeline, edgesToPoints, levelAt, temperatureC, toHex, PERIOD_S } from './i2cModel.js';

const SCL_HI = 1.6;
const SCL_LO = 0.5;
const SDA_HI = -0.5;
const SDA_LO = -1.6;
const TARGET = ui.blue;
const shortName = (p) => (p.type === 'byte' ? toHex(p.value) : p.type === 'start' ? 'S' : p.type === 'sr' ? 'Sr' : 'P');
const us = (periods) => `${Math.round(periods * PERIOD_S * 1e6)} µs`;

/** Spans of SDA driven by the target, as [t0, t1] in periods. */
function targetSpans(sda, end) {
  const spans = [];
  sda.forEach(([t, , owner], i) => {
    if (owner === 'target') spans.push([t, i + 1 < sda.length ? sda[i + 1][0] : end]);
  });
  return spans;
}

function Lines({ L, tl, fs, labels = true }) {
  const scl = edgesToPoints(tl.scl, tl.end, SCL_HI, SCL_LO);
  const sda = edgesToPoints(tl.sda, tl.end, SDA_HI, SDA_LO);
  const spans = targetSpans(tl.sda, tl.end);
  const lv = (t) => (levelAt(tl.sda, t) ? SDA_HI : SDA_LO);
  return (
    <>
      <Trace L={L} points={scl} color={ui.ink} width={2} />
      <Trace L={L} points={sda} color={ui.ink} width={2} />
      {spans.map(([a, b]) => (
        <Trace
          key={a}
          L={L}
          points={[[a, lv(a)], ...sda.filter(([t]) => t > a + 1e-9 && t < b - 1e-9), [b, lv(b - 1e-6)]]}
          color={TARGET}
          width={3}
        />
      ))}
      {labels && (
        <>
          <Label x={L.x + 4} y={L.vy(SCL_HI) - 5} fs={fs - 1} weight={700}>SCL</Label>
          <Label x={L.x + 4} y={L.vy(SDA_HI) - 5} fs={fs - 1} weight={700}>SDA</Label>
        </>
      )}
    </>
  );
}

export default function I2cWriteReadTiming() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [present, setPresent] = useState(true);
  const [data, setData] = useState({ msb: 0x0c, lsb: 0x80 });
  const [sel, setSel] = useState(1);

  const events = tmp117Read({ present, ...data });
  const tl = timeline(events);
  const parts = tl.parts;
  const si = Math.min(sel, parts.length - 1);
  const part = parts[si];
  const tempC = temperatureC(data.msb, data.lsb);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L1 = scopeLayout({ x: narrow ? 14 : 30, y: 44, w: narrow ? 392 : 730, h: narrow ? 90 : 100, divX: 10, divY: 4, tDiv: tl.end / 10, vDiv: 1 });
  const win = Math.max(4, part.t1 - part.t0 + 1.5);
  const mid = (part.t0 + part.t1) / 2;
  const tLeft = Math.max(0, Math.min(tl.end - win, mid - win / 2));
  const divX = Math.round(win * 2) / 2;
  const L2 = scopeLayout({ x: L1.x, y: L1.y + L1.h + 54, w: L1.w, h: narrow ? 150 : 160, divX: Math.ceil(divX), divY: 4, tDiv: 1, tLeft, vDiv: 1 });
  const H = L2.y + L2.h + (narrow ? 100 : 86);

  const pick = (i) => setSel(i);
  const toggleBit = (p, b) => {
    if (b.index === 'ack') {
      if (p === parts[1]) setPresent((v) => !v);
      return;
    }
    if (p.from !== 'target') return;
    const key = p === parts[5] ? 'msb' : 'lsb';
    setData((d) => ({ ...d, [key]: d[key] ^ (1 << b.index) }));
  };

  const partText = {
    start: 'START: the controller pulls SDA low while SCL is still high. This is one of only three moments SDA may change while SCL is high.',
    sr: 'Repeated START: SDA falls while SCL is high again, without a STOP first, so the controller keeps the bus while it turns round to read.',
    stop: 'STOP: SDA rises while SCL is high, and the bus is free again.',
  };
  const ackNote = (p) =>
    p.ack ? `${p.ackFrom === 'target' ? 'the TMP117' : 'the controller'} pulls SDA low on the 9th clock: ACK` : 'nobody pulls SDA low on the 9th clock, so the pull-up leaves it high: NACK';
  const detailText =
    part.type === 'byte'
      ? `${part.label}: ${toHex(part.value)} = ${part.value.toString(2).padStart(8, '0')}, sent MSB first by ${part.from === 'target' ? 'the TMP117 (blue)' : 'the controller'}; ${ackNote(part)}.`
      : partText[part.type];

  return (
    <FigureFrame
      title="Reading a temperature over I²C, edge by edge"
      kind="interactive"
      hint="Click a byte on the top trace to zoom in; click the first ACK to unplug the sensor, or a blue data bit to change the temperature."
      caption="A register read is START, address + write, the register number, a repeated START, address + read, then the data, ending with NACK and STOP. Data only changes while SCL is low; the three exceptions are START, repeated START and STOP. The 9th clock of every byte is the receiver's ACK."
      description={`I²C timing at 100 kHz for a TMP117 read: ${parts.map((p) => (p.type === 'byte' ? `${toHex(p.value)} ${p.ack ? 'ACK' : 'NACK'}` : shortName(p))).join(', ')}. ${present ? `The data bytes ${toHex(data.msb)} ${toHex(data.lsb)} give ${tempC.toFixed(4)} °C.` : 'Nothing answered at address 0x48, so the controller stops after the NACK.'} Selected: ${detailText}`}
      controls={
        <>
          <Segmented label="Zoom in on" value={si} onChange={pick} options={parts.map((p, i) => ({ value: i, label: shortName(p) }))} />
          <Readout label="Clock" value={`100 kHz, ${us(1)} per bit`} />
          <Readout label="Transfer" value={present ? `45 clocks + S, Sr, P ≈ ${us(tl.end)}` : 'stopped after the address'} />
          <Readout
            label="Result"
            value={present ? `${toHex(data.msb)}${toHex(data.lsb).slice(2)} → ${Number(tempC.toFixed(4))} °C` : 'no device at 0x48'}
            tone={present ? 'good' : 'bad'}
          />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="I2C register read timing">
        {/* overview */}
        <text x={L1.x} y={14} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Whole transaction <tspan fontWeight="400" fill={ui.ink2}>({us(tl.end)} at 100 kHz; blue = driven by the TMP117)</tspan>
        </text>
        <ScopeScreen L={L1} fs={fs} showCentre={false} gridOpacity={0.5}>
          <rect x={L1.tx(part.t0)} y={L1.y} width={Math.max(4, L1.tx(part.t1) - L1.tx(part.t0))} height={L1.h} fill={ui.accent} opacity="0.14" />
          <Lines L={L1} tl={tl} fs={fs} labels={!narrow} />
        </ScopeScreen>
        {parts.map((p, i) => {
          const x0 = L1.tx(p.t0);
          const x1 = L1.tx(p.t1);
          const isByte = p.type === 'byte';
          return (
            <g key={i} style={{ cursor: 'pointer' }} onClick={() => pick(i)} aria-hidden="true">
              <rect x={x0} y={L1.y - 22} width={Math.max(10, x1 - x0)} height={L1.h + 22} fill="transparent" />
              {isByte ? (
                <>
                  <path d={`M${x0 + 1},${L1.y - 4} V${L1.y - 9} H${x1 - 1} V${L1.y - 4}`} fill="none" stroke={i === si ? ui.accent : ui.ink2} strokeWidth="1.3" />
                  <text x={(x0 + x1) / 2} y={L1.y - 13} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={i === si ? ui.accent : p.from === 'target' ? TARGET : ui.ink} className="fk-num">
                    {toHex(p.value)}
                  </text>
                  <rect x={L1.tx(p.bits[8].t0)} y={L1.y + 1} width={L1.tx(p.bits[8].t1) - L1.tx(p.bits[8].t0)} height={L1.h - 2} fill={p.ack ? ui.ok : ui.bad} opacity="0.12" />
                </>
              ) : (
                <>
                  <circle cx={L1.tx(p.mark)} cy={L1.vy((SDA_HI + SDA_LO) / 2)} r="7" fill="none" stroke={ui.accent} strokeWidth="1.6" />
                  <text x={L1.tx(p.mark)} y={L1.y - 13} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={i === si ? ui.accent : ui.ink}>{shortName(p)}</text>
                </>
              )}
            </g>
          );
        })}
        {/* detail */}
        <text x={L2.x} y={L2.y - 10} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Zoomed: {part.type === 'byte' ? `${toHex(part.value)}, ${part.label}` : part.label}
        </text>
        <ScopeScreen L={L2} fs={fs} showCentre={false}>
          {part.type === 'byte' &&
            part.bits.map((b) => (
              <rect key={`hw${b.t0}`} x={L2.tx(b.t0 + 0.5)} y={L2.y} width={L2.tx(b.t0 + 1) - L2.tx(b.t0 + 0.5)} height={L2.h} fill={b.index === 'ack' ? (b.level ? ui.bad : ui.ok) : ui.blue} opacity={b.index === 'ack' ? 0.14 : 0.06} />
            ))}
          <Lines L={L2} tl={tl} fs={fs} />
          {parts
            .filter((p) => p.type !== 'byte')
            .map((p) => (
              <circle key={p.mark} cx={L2.tx(p.mark)} cy={L2.vy((SDA_HI + SDA_LO) / 2)} r="13" fill="none" stroke={ui.accent} strokeWidth="2" />
            ))}
        </ScopeScreen>
        {part.type === 'byte' &&
          part.bits.map((b) => {
            const x = L2.tx(b.t0 + 0.75);
            const clickable = (b.index === 'ack' && part === parts[1]) || (b.index !== 'ack' && part.from === 'target');
            return (
              <g
                key={b.t0}
                style={{ cursor: clickable ? 'pointer' : 'default' }}
                onClick={clickable ? () => toggleBit(part, b) : undefined}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                aria-label={clickable ? (b.index === 'ack' ? 'Toggle whether the sensor answers' : `Toggle data bit ${b.index}`) : undefined}
                onKeyDown={clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleBit(part, b); } } : undefined}
              >
                <rect x={L2.tx(b.t0)} y={L2.y + L2.h + 2} width={L2.tx(b.t1) - L2.tx(b.t0)} height={40} fill="transparent" />
                <text x={x} y={L2.y + L2.h + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
                  {b.index === 'ack' ? '9th' : `bit ${b.index}`}
                </text>
                <text
                  x={x}
                  y={L2.y + L2.h + 35}
                  textAnchor="middle"
                  fontSize={b.index === 'ack' ? fs - 1 : fs + 3}
                  fontWeight="800"
                  fill={b.index === 'ack' ? (b.level ? ui.bad : ui.ok) : b.owner === 'target' ? TARGET : ui.ink}
                  textDecoration={clickable ? 'underline' : undefined}
                  className="fk-num"
                >
                  {b.index === 'ack' ? (b.level ? 'NACK' : 'ACK') : b.level}
                </text>
              </g>
            );
          })}
        {part.type === 'byte' && (
          <Label x={L2.x + 40} y={L2.y + 15} fs={fs - 1} color={ui.blue}>shaded: SCL high, so SDA must hold still and is read</Label>
        )}
        <foreignObject x={L2.x} y={L2.y + L2.h + (part.type === 'byte' ? 44 : 8)} width={L2.w} height={narrow ? 70 : 44}>
          <p style={{ margin: 0, fontSize: narrow ? 14 : 13, lineHeight: 1.4, color: ui.ink }}>{detailText}</p>
        </foreignObject>
      </svg>
    </FigureFrame>
  );
}
