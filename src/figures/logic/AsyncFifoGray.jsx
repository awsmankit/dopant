import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { DEPTH, bits, createFifo, flags, possibleSamples, rclk, toGray, wclk } from './asyncFifoModel.js';

// An 8-word asynchronous FIFO. The learner clicks the Write and Read blocks (one clock edge each, in
// that block's own clock domain). Only the Gray-coded pointers cross the boundary, each through two
// flip-flops, so full and empty are computed from pointers that are two edges old.

const W = 780;
const H = 492;
const MID = 390;

function Bits({ x, y, value, prev, size = 15, n = 4 }) {
  const s = bits(value, n);
  const p = prev === undefined ? s : bits(prev, n);
  return (
    <g>
      {[...s].map((c, i) => (
        <g key={i}>
          <rect
            x={x + i * (size + 2)}
            y={y}
            width={size}
            height={size}
            rx="3"
            fill={levelColor(Number(c))}
            stroke={c !== p[i] ? ui.ink : 'none'}
            strokeWidth="2"
          />
          <text x={x + i * (size + 2) + size / 2} y={y + size * 0.75} textAnchor="middle" fontSize={size * 0.68} fontWeight="800" fill="#fff" className="fk-num">
            {c}
          </text>
        </g>
      ))}
    </g>
  );
}

function ClickBlock({ x, y, w, h, title, sub, onClick, primary = true, label }) {
  const onKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };
  return (
    <g className="lg-click" role="button" tabIndex={0} aria-label={label ?? title} onClick={onClick} onKeyDown={onKey}>
      <rect className="lg-click__hover" x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx="12" fill={ui.accent} opacity="0.1" />
      <rect x={x} y={y} width={w} height={h} rx="9" fill={primary ? ui.accent : '#fffaf0'} stroke={primary ? ui.accent : ui.ink2} strokeWidth="1.6" />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 2 : h / 2 + 5)} textAnchor="middle" fontSize={primary ? 14 : 11.5} fontWeight="800" fill={primary ? '#fff' : ui.ink}>
        {title}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" fontSize="10.5" fill={primary ? '#fff' : ui.ink2}>
          {sub}
        </text>
      )}
      <rect className="lg-click__focus" x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx="12" fill="none" stroke={ui.ink} strokeWidth="2.5" />
    </g>
  );
}

function Box({ x, y, w, h, title, children, accent }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#fffaf0" stroke={accent ?? ui.ink} strokeWidth={accent ? 2.4 : 1.6} />
      <text x={x + 8} y={y + 15} fontSize="11" fontWeight="800" fill={ui.ink}>
        {title}
      </text>
      {children}
    </g>
  );
}

function Arrow({ points, color = ui.ink2, width = 2 }) {
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('');
  const [a, b] = points.slice(-2);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const hx = (k) => b[0] - 9 * Math.cos(ang + k);
  const hy = (k) => b[1] - 9 * Math.sin(ang + k);
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
      <path d={`M${b[0]},${b[1]} L${hx(0.45)},${hy(0.45)} L${hx(-0.45)},${hy(-0.45)} Z`} fill={color} />
    </g>
  );
}

function FlagTag({ x, y, on, onText, offText }) {
  return (
    <g>
      <rect x={x} y={y} width={92} height={22} rx="11" fill={on ? ui.bad : ui.ok} />
      <text x={x + 46} y={y + 15} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff">
        {on ? onText : offText}
      </text>
    </g>
  );
}

function SyncFlop({ x, y, title, value, prev, clk }) {
  return (
    <g>
      <rect x={x} y={y} width={74} height={46} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
      <text x={x + 37} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink2}>
        {title}
      </text>
      <Bits x={x + 4} y={y + 8} value={value} prev={prev} size={14} />
      <path d={`M${x},${y + 34} l7,5 l-7,5`} fill="none" stroke={ui.ink2} strokeWidth="1.2" />
      <text x={x + 10} y={y + 42} fontSize="8.5" fill={ui.ink2}>
        {clk}
      </text>
    </g>
  );
}

export default function AsyncFifoGray() {
  const [wrapRef, width] = useWidth();
  const [hist, setHist] = useState({ st: createFifo(), prev: createFifo(), lastWrite: null });
  const { st, prev } = hist;
  const f = flags(st);
  const step = (fn, arg) =>
    setHist((h) => {
      const next = fn(h.st, arg);
      const wrote = next.wbin !== h.st.wbin;
      return { st: next, prev: h.st, lastWrite: wrote ? [h.st.wbin, next.wbin] : h.lastWrite };
    });
  const doWrite = () => step(wclk, true);
  const doRead = () => step(rclk, true);
  const wTick = () => step(wclk, false);
  const rTick = () => step(rclk, false);

  const [from, to] = hist.lastWrite ?? [3, 4];
  const binSamples = possibleSamples(from, to);
  const graySamples = possibleSamples(toGray(from), toGray(to));

  const cellW = 34;
  const memX = MID - (DEPTH * cellW) / 2;
  const memY = 62;
  const wSlot = st.wbin & (DEPTH - 1);
  const rSlot = st.rbin & (DEPTH - 1);

  return (
    <FigureFrame
      title="Asynchronous FIFO: only Gray-coded pointers cross the clock boundary"
      kind="interactive"
      hint="Click Write a few times, then Read. Each pointer reaches the other side only after two clock edges there, so full and empty clear late but are never wrong."
      caption="The data sits in a dual-port memory and never crosses the boundary itself; only the two pointers do, in Gray code, through two-flip-flop synchronisers. A Gray pointer changes one bit per step, so a sample taken mid-change reads the old or the new pointer, never a value that was not sent."
      description={`8-word asynchronous FIFO with 4-bit Gray pointers. Write pointer ${st.wbin} (Gray ${bits(toGray(st.wbin))}), read pointer ${st.rbin} (Gray ${bits(toGray(st.rbin))}); ${f.count} words inside. The read side sees the write pointer as ${bits(st.wq2)} after two synchroniser flip-flops and reports ${f.empty ? 'empty' : 'not empty'}; the write side sees the read pointer as ${bits(st.rq2)} and reports ${f.full ? 'full' : 'not full'}. Last edge: ${st.event}. Sampling the write pointer while it steps from ${from} to ${to}: in binary a receiver could read ${binSamples.length} different values, in Gray only ${graySamples.length}.`}
      controls={
        <>
          {width < 560 && (
            <>
              <Button primary onClick={doWrite}>Write</Button>
              <Button primary onClick={doRead}>Read</Button>
              <Button onClick={wTick}>wclk edge</Button>
              <Button onClick={rTick}>rclk edge</Button>
            </>
          )}
          <Readout label="Words inside (true count)" value={`${f.count} of ${DEPTH}`} />
          <Readout label="Last clock edge" value={st.event} tone={st.event.includes('blocked') ? 'bad' : undefined} />
          <Readout label="Last word read" value={st.lastRead ?? '—'} />
          <Button onClick={() => setHist({ st: createFifo(), prev: createFifo(), lastWrite: null })}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Asynchronous FIFO block diagram with write and read clock domains">
          <KitStyle />
          <rect x={0} y={0} width={MID} height={352} fill={signal.high} opacity="0.06" />
          <rect x={MID} y={0} width={W - MID} height={352} fill={signal.low} opacity="0.06" />
          <line x1={MID} x2={MID} y1={152} y2={350} stroke={ui.ink} strokeWidth="1.6" strokeDasharray="7 5" />
          <line x1={MID} x2={MID} y1={4} y2={14} stroke={ui.ink} strokeWidth="1.6" strokeDasharray="7 5" />
          <text x={12} y={20} fontSize="12" fontWeight="800" fill={ui.ink2}>write clock domain (wclk)</text>
          <text x={W - 12} y={20} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink2}>read clock domain (rclk)</text>
          <text x={MID} y={164} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2} stroke="#fbeed6" strokeWidth="4" paintOrder="stroke">clock-domain boundary</text>

          {/* write and read buttons */}
          <ClickBlock x={20} y={34} w={150} h={50} title="Write" sub="one wclk edge" onClick={doWrite} label="Write one word (one write-clock edge)" />
          <ClickBlock x={20} y={92} w={150} h={26} title="wclk edge, no write" primary={false} onClick={wTick} />
          <ClickBlock x={W - 170} y={34} w={150} h={50} title="Read" sub="one rclk edge" onClick={doRead} label="Read one word (one read-clock edge)" />
          <ClickBlock x={W - 170} y={92} w={150} h={26} title="rclk edge, no read" primary={false} onClick={rTick} />

          {/* memory */}
          {st.mem.map((v, i) => (
            <g key={i}>
              <rect x={memX + i * cellW} y={memY} width={cellW} height={34} fill={v === null ? '#fffaf0' : '#f3d7b0'} stroke={ui.ink} strokeWidth="1.3" />
              <text x={memX + i * cellW + cellW / 2} y={memY + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink} className="fk-num">
                {v ?? ''}
              </text>
              <text x={memX + i * cellW + cellW / 2} y={memY + 46} textAnchor="middle" fontSize="8.5" fill={ui.ink2}>{i}</text>
            </g>
          ))}
          <path d={`M${memX + wSlot * cellW + cellW / 2},${memY - 2} l-7,-11 h14 Z`} fill={signal.high} />
          <text x={memX + wSlot * cellW + cellW / 2} y={memY - 17} textAnchor="middle" fontSize="10" fontWeight="800" fill={signal.high}>write here</text>
          <path d={`M${memX + rSlot * cellW + cellW / 2},${memY + 50} l-7,11 h14 Z`} fill={signal.low} />
          <text x={memX + rSlot * cellW + cellW / 2} y={memY + 74} textAnchor="middle" fontSize="10" fontWeight="800" fill={signal.low}>read here</text>
          <text x={MID} y={memY - 34} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>dual-port memory, 8 words</text>

          {/* write pointer, crossing to the read side */}
          <Box x={20} y={150} w={150} h={68} title="write pointer">
            <text x={28} y={190} fontSize="10" fill={ui.ink2}>binary</text>
            <text x={162} y={190} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink} className="fk-num">{bits(st.wbin)} = {st.wbin}</text>
            <text x={28} y={210} fontSize="10" fill={ui.ink2}>Gray</text>
            <Bits x={94} y={198} value={toGray(st.wbin)} prev={toGray(prev.wbin)} size={15} />
          </Box>
          <Arrow points={[[170, 205], [420, 205]]} color={signal.high} width={2.5} />
          <text x={290} y={198} textAnchor="middle" fontSize="10" fill={ui.ink2}>Gray write pointer</text>
          <SyncFlop x={422} y={182} title="sync 1" value={st.wq1} prev={prev.wq1} clk="rclk" />
          <Arrow points={[[496, 205], [514, 205]]} />
          <SyncFlop x={516} y={182} title="sync 2" value={st.wq2} prev={prev.wq2} clk="rclk" />
          <Arrow points={[[590, 205], [612, 205]]} />
          <Box x={612} y={150} w={150} h={96} title="empty?" accent={f.empty ? ui.bad : undefined}>
            <text x={620} y={182} fontSize="9.5" fill={ui.ink2}>read ptr = synced write ptr</text>
            <FlagTag x={630} y={194} on={f.empty} onText="EMPTY" offText="not empty" />
            <text x={620} y={236} fontSize="9.5" fill={ui.ink2}>{f.empty ? 'reads are held off' : 'Read may go ahead'}</text>
          </Box>

          {/* read pointer, crossing to the write side */}
          <Box x={612} y={266} w={150} h={68} title="read pointer">
            <text x={620} y={306} fontSize="10" fill={ui.ink2}>binary</text>
            <text x={754} y={306} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink} className="fk-num">{bits(st.rbin)} = {st.rbin}</text>
            <text x={620} y={326} fontSize="10" fill={ui.ink2}>Gray</text>
            <Bits x={686} y={314} value={toGray(st.rbin)} prev={toGray(prev.rbin)} size={15} />
          </Box>
          <Arrow points={[[687, 266], [687, 246]]} color={signal.low} width={2.5} />
          <Arrow points={[[612, 318], [370, 318]]} color={signal.low} width={2.5} />
          <text x={490} y={311} textAnchor="middle" fontSize="10" fill={ui.ink2}>Gray read pointer</text>
          <SyncFlop x={294} y={295} title="sync 1" value={st.rq1} prev={prev.rq1} clk="wclk" />
          <Arrow points={[[294, 318], [276, 318]]} />
          <SyncFlop x={200} y={295} title="sync 2" value={st.rq2} prev={prev.rq2} clk="wclk" />
          <Arrow points={[[200, 318], [172, 318]]} />
          <Box x={20} y={250} w={150} h={96} title="full?" accent={f.full ? ui.bad : undefined}>
            <text x={28} y={282} fontSize="9.5" fill={ui.ink2}>top 2 bits differ, rest equal</text>
            <FlagTag x={38} y={292} on={f.full} onText="FULL" offText="not full" />
            <text x={28} y={334} fontSize="9.5" fill={ui.ink2}>{f.full ? 'writes are held off' : 'Write may go ahead'}</text>
          </Box>
          <Arrow points={[[95, 218], [95, 250]]} color={signal.high} width={2.5} />

          {/* why Gray */}
          <text x={20} y={380} fontSize="12.5" fontWeight="800" fill={ui.ink}>
            If the read side samples the write pointer while it steps {from} → {to}, it can capture:
          </text>
          {[
            { label: `binary ${bits(from)} → ${bits(to)}`, vals: binSamples, show: (v) => v },
            { label: `Gray ${bits(toGray(from))} → ${bits(toGray(to))}`, vals: graySamples, show: (v) => v },
          ].map((row, ri) => {
            const y = 398 + ri * 44;
            const okVals = ri === 0 ? [from, to] : [toGray(from), toGray(to)];
            return (
              <g key={row.label}>
                <text x={20} y={y + 18} fontSize="11.5" fontWeight="700" fill={ui.ink} className="fk-num">{row.label}</text>
                {row.vals.map((v, i) => {
                  const ok = okVals.includes(v);
                  const sp = Math.min(37, 420 / row.vals.length);
                  const x = 190 + i * sp;
                  return (
                    <g key={v}>
                      <rect x={x} y={y + 2} width={sp - 3} height={24} rx="5" fill={ok ? '#e3efe6' : '#fbe7e2'} stroke={ok ? ui.ok : ui.bad} strokeWidth="1.4" />
                      <text x={x + (sp - 3) / 2} y={y + 18} textAnchor="middle" fontSize={sp < 30 ? 8 : 10.5} fontWeight="700" fill={ok ? ui.ok : ui.bad} className="fk-num">{bits(row.show(v))}</text>
                    </g>
                  );
                })}
                <text x={W - 16} y={y + 18} textAnchor="end" fontSize="11" fontWeight="800" fill={row.vals.length > 2 ? ui.bad : ui.ok}>
                  {row.vals.length} possible{row.vals.length > 2 ? `, ${row.vals.length - 2} never sent` : ': old or new'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
