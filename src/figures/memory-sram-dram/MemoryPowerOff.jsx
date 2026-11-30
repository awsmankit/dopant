import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { KINDS, afterPowerLoss, clickBit, eraseBlock } from './memoryModel.js';
import { levelColor } from './memFormat.js';

// Five kinds of memory side by side. The power switch drawn above them cuts the supply: the volatile
// ones (register, SRAM, DRAM) lose their bits, ROM and flash keep them. Clicking a bit writes it, which
// shows the other difference: ROM cannot be written, and flash can only turn 1s into 0s until a whole
// block is erased.

const START = [1, 0, 1, 1, 0, 1];
const initialBits = () => Object.fromEntries(KINDS.map((k) => [k.id, START.slice()]));

function PowerSwitch({ on, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      aria-label={on ? 'Power is on. Switch it off' : 'Power is off. Switch it on'}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, margin: '4px auto 10px', padding: '6px 14px 6px 8px',
        border: `2px solid ${on ? ui.accent : ui.ink2}`, borderRadius: 12, background: '#fffaf0', cursor: 'pointer', font: 'inherit',
      }}
    >
      <svg width="74" height="40" viewBox="0 0 74 40" aria-hidden="true">
        <rect x="2" y="6" width="70" height="28" rx="14" fill={on ? ui.accent : '#cdb89a'} />
        <circle cx={on ? 56 : 18} cy="20" r="11" fill="#fff" stroke={ui.ink} strokeWidth="1.5" />
        <path d="M18,12 v7 M13.5,14.5 a6.5,6.5 0 1 0 9,0" fill="none" stroke={on ? '#cdb89a' : ui.ink} strokeWidth="2" strokeLinecap="round" transform={on ? 'translate(38 0)' : undefined} />
      </svg>
      <span style={{ fontWeight: 800, color: ui.ink }}>Power {on ? 'on' : 'off'}</span>
      <span style={{ color: ui.ink2, fontSize: '0.9rem' }}>(click to switch {on ? 'off' : 'on'})</span>
    </button>
  );
}

function Bit({ value, onClick, name }) {
  const text = value === null ? '?' : String(value);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name}: ${value === null ? 'unknown' : value}. Click to write`}
      style={{
        width: 26, height: 32, borderRadius: 6, border: `2px solid ${levelColor(value)}`, padding: 0, cursor: 'pointer',
        background: value === null ? '#eee4d4' : value === 1 ? '#fde3cf' : '#dbe5f6', color: levelColor(value),
        fontWeight: 800, fontSize: '1rem', fontFamily: 'var(--mono, monospace)',
      }}
    >
      {text}
    </button>
  );
}

function Tag({ good, children }) {
  return (
    <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: 6, fontSize: '0.8rem', fontWeight: 700, background: good ? '#dcefe2' : '#fbe7e2', color: good ? ui.ok : ui.bad }}>
      {children}
    </span>
  );
}

export default function MemoryPowerOff() {
  const [powered, setPowered] = useState(true);
  const [bits, setBits] = useState(initialBits);
  const [note, setNote] = useState(null);

  const togglePower = () => {
    if (powered) {
      setBits((b) => Object.fromEntries(KINDS.map((k) => [k.id, afterPowerLoss(k, b[k.id])])));
      setNote('Power off: register, SRAM and DRAM have lost their bits. ROM and flash still hold theirs.');
    } else {
      setNote('Power back on: the lost bits do not come back. Volatile memory starts with unknown contents.');
    }
    setPowered(!powered);
  };

  const write = (k, i) => {
    const r = clickBit(k, bits[k.id], i, powered);
    setBits((b) => ({ ...b, [k.id]: r.bits }));
    setNote(r.note ? `${k.name}: ${r.note}` : `${k.name}: bit ${i} written.`);
  };

  const lostCount = KINDS.filter((k) => bits[k.id].some((v) => v === null)).length;

  return (
    <FigureFrame
      title="Which memories forget when the power goes"
      kind="interactive"
      hint="Switch the power off and on. Then click bits to write them, including in ROM and flash."
      caption="Register, SRAM and DRAM are volatile: without power their bits are gone. ROM and flash keep their bits, but ROM cannot be written at all, and flash turns a 0 back into 1 only by erasing a whole block."
      description={`Five memories, each holding six bits. Power is ${powered ? 'on' : 'off'}. Register: flip-flop, many transistors per bit, volatile. SRAM: two inverters, 6 transistors per bit, volatile, no refresh. DRAM: 1 transistor and 1 capacitor per bit, volatile, needs refresh. ROM: fixed when made, keeps data. Flash: a transistor that traps charge, keeps data, erased by block. ${lostCount} memories currently hold unknown bits.`}
      controls={
        <Button
          onClick={() => {
            setPowered(true);
            setBits(initialBits());
            setNote(null);
          }}
        >
          Start again
        </Button>
      }
    >
      <div style={{ padding: '8px 10px 4px' }}>
        <PowerSwitch on={powered} onToggle={togglePower} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {KINDS.map((k) => {
            const lost = bits[k.id].some((v) => v === null);
            return (
              <div
                key={k.id}
                style={{
                  border: `2px solid ${lost ? signal.highZ : k.volatile ? ui.grid : ui.ok}`, borderRadius: 10, padding: '8px 10px',
                  background: powered ? '#fffaf0' : k.volatile ? '#efe6d8' : '#fffaf0', opacity: !powered && k.volatile ? 0.85 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                  <strong style={{ fontSize: '1.05rem', color: ui.ink }}>{k.name}</strong>
                  <span style={{ fontSize: '0.8rem', color: ui.ink2 }}>{k.perBit}</span>
                </div>
                <div style={{ fontSize: '0.85rem', color: ui.ink2, margin: '2px 0 6px' }}>A bit is {k.holds}.</div>
                <div style={{ display: 'flex', gap: 4, marginBottom: 6 }} role="group" aria-label={`${k.name} bits`}>
                  {bits[k.id].map((v, i) => (
                    <Bit key={i} value={v} name={`${k.name} bit ${i}`} onClick={() => write(k, i)} />
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  <Tag good={!k.volatile}>{k.volatile ? 'loses data without power' : 'keeps data without power'}</Tag>
                  {k.refresh && <Tag good={false}>needs refresh</Tag>}
                </div>
                <div style={{ fontSize: '0.8rem', color: ui.ink2, marginTop: 5 }}>Used for {k.use}.</div>
                {k.write === 'flash' && (
                  <div style={{ marginTop: 6 }}>
                    <Button onClick={() => {
                      if (!powered) return setNote('Flash: no power, nothing can be erased.');
                      setBits((b) => ({ ...b, flash: eraseBlock(b.flash) }));
                      setNote('Flash: block erased, every bit is 1 again.');
                    }}>
                      Erase block
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p aria-live="polite" style={{ minHeight: '1.5em', margin: '8px 2px 0', fontSize: '0.92rem', color: ui.ink }}>
          {note ?? 'All five hold the same six bits. Now switch the power off.'}
        </p>
      </div>
    </FigureFrame>
  );
}
