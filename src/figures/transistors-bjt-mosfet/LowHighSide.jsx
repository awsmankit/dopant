import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Toggle } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { Wire, Resistor, Mosfet, Npn, Ground, Diode, Inductor, Dot, Label, Sub, SchematicSvg } from '../electronics/schematic.jsx';
import { amps } from '../electronics/format.js';
import { SIDE, sideSwitch } from './switchModel.js';

// Aha: low side is the easy one (the pin drives the gate relative to ground). High side with a
// p-channel part needs the gate pulled all the way up to +12 V to turn off, which a 5 V pin cannot do
// without a level-shifting transistor. And whichever side: a coil switched off without a flyback
// diode forces its current on and the voltage spikes.
const W = 440;
const H = 320;

function Clickable({ onToggle, label, pressed, children }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
      style={{ cursor: 'pointer' }}
      className="fk-hit"
    >
      {children}
    </g>
  );
}

function Pin({ x, y, high, onToggle }) {
  return (
    <Clickable onToggle={onToggle} label={`Logic pin, now ${high ? 'high, 5 V' : 'low, 0 V'}. Click to toggle.`} pressed={high}>
      <rect x={x} y={y - 22} width={58} height={44} rx={7} fill={high ? signal.high : signal.low} stroke={ui.ink} strokeWidth="1.6" />
      <text x={x + 29} y={y - 3} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">pin</text>
      <text x={x + 29} y={y + 14} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">{high ? '5 V' : '0 V'}</text>
    </Clickable>
  );
}

/** Flyback diode from anode (x, ya) up to cathode (x, yc), or a dashed gap to click when removed. */
function FlybackDiode({ x, ya, yc, present, onToggle }) {
  const mid = (ya + yc) / 2;
  return (
    <Clickable onToggle={onToggle} label={present ? 'Flyback diode. Click to remove it.' : 'No flyback diode. Click to add one.'} pressed={present}>
      <rect x={x - 20} y={yc} width={110} height={ya - yc} fill="transparent" />
      {present ? (
        <Diode x1={x} y1={ya} x2={x} y2={yc} />
      ) : (
        <line x1={x} y1={ya} x2={x} y2={yc} stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="5 5" />
      )}
      <Label x={x + 14} y={mid - 4} size={11.5} color={present ? ui.ink : ui.bad} weight={700}>{present ? 'flyback diode' : 'no diode'}</Label>
      <Label x={x + 14} y={mid + 12} size={10.5} color={ui.accent}>{present ? '(click to remove)' : '(click to add)'}</Label>
    </Clickable>
  );
}

function Spike({ x, y }) {
  return (
    <g>
      <path d={`M${x - 16},${y + 10} l8,-14 l4,8 l8,-18 l4,10 l10,-12`} fill="none" stroke={ui.bad} strokeWidth="3" strokeLinejoin="round" />
      <Label x={x + 18} y={y - 18} size={12} color={ui.bad} weight={800}>spike!</Label>
    </g>
  );
}

export default function LowHighSide() {
  const svgRef = useRef(null);
  const [side, setSide] = useState('low');
  const [pinHigh, setPinHigh] = useState(true);
  const [diode, setDiode] = useState(true);
  const [shifter, setShifter] = useState(true);
  const [event, setEvent] = useState('none'); // 'freewheel' | 'spike' | 'none'
  const s = sideSwitch({ side, pinHigh, shifter });

  useEffect(() => {
    if (event !== 'freewheel') return undefined;
    const t = setTimeout(() => setEvent('none'), 1800);
    return () => clearTimeout(t);
  }, [event]);

  const togglePin = () => {
    const next = sideSwitch({ side, pinHigh: !pinHigh, shifter });
    if (s.on && !next.on) setEvent(diode ? 'freewheel' : 'spike');
    else setEvent('none');
    setPinHigh(!pinHigh);
  };
  const reset = (fn) => (v) => {
    fn(v);
    setEvent('none');
  };

  const flow = s.on ? s.current : 0;
  const free = event === 'freewheel' ? SIDE.vcc / SIDE.coil : 0;

  let title;
  let text;
  let tone = 'ok';
  if (event === 'spike') {
    tone = 'bad';
    title = 'Switched off with no diode';
    text = 'The coil keeps its current flowing for an instant. With nowhere to go, the voltage across the transistor rises until something breaks down.';
  } else if (event === 'freewheel') {
    title = 'Switched off safely';
    text = 'The coil’s current circulates through the flyback diode and dies away. The transistor never sees a spike.';
  } else if (side === 'high' && !shifter) {
    tone = 'bad';
    title = 'It can never turn off';
    text = `The pin can only put 0 V or 5 V on the gate, so VGS is −12 V or −7 V: on either way. To turn a p-channel switch off, its gate must reach +12 V.`;
  } else {
    title = s.on ? 'Load on' : 'Load off';
    text = side === 'low'
      ? 'The n-channel switch sits between the load and ground; the pin drives its gate relative to ground.'
      : 'The pull-up holds the gate at +12 V (off). When the pin goes high, the NPN pulls the gate to ground and VGS = −12 V turns the p-channel switch on.';
  }

  const lowSide = (
    <>
      <Label x={285} y={26} anchor="middle" size={13} color={ui.ink} weight={700}>+12 V</Label>
      <Wire pts={[[330, 40], [240, 40]]} amps={free} />
      <Wire pts={[[240, 40], [240, 56]]} amps={flow || free} />
      <Inductor x1={240} y1={56} x2={240} y2={140} body={66} />
      <Wire pts={[[240, 140], [240, 186]]} amps={flow} />
      <Wire pts={[[240, 150], [330, 150]]} amps={free} />
      <Dot x={240} y={150} />
      <Dot x={240} y={40} />
      <Label x={228} y={88} anchor="end" size={12} color={ui.ink} weight={700}>relay coil</Label>
      <Label x={228} y={104} anchor="end" size={11}>240 Ω</Label>
      <FlybackDiode x={330} ya={150} yc={40} present={diode} onToggle={() => reset(setDiode)(!diode)} />
      <Mosfet x={220} y={220} type="n" on={s.on ? 1 : 0} />
      <Label x={252} y={216} size={11.5} color={ui.ink} weight={700}>n-channel</Label>
      <Label x={252} y={232} size={11}>V<Sub>GS</Sub> = {s.vgs} V</Label>
      <Wire pts={[[240, 254], [240, 280]]} amps={flow} />
      <Ground x={240} y={280} />
      <Wire pts={[[80, 220], [190, 220]]} />
      <Dot x={150} y={220} />
      <Wire pts={[[150, 220], [150, 232]]} />
      <Resistor x1={150} y1={232} x2={150} y2={276} body={30} />
      <Ground x={150} y={276} />
      <Label x={138} y={262} anchor="end" size={10.5}>10 kΩ</Label>
      <Pin x={22} y={220} high={pinHigh} onToggle={togglePin} />
      {event === 'spike' && <Spike x={262} y={172} />}
    </>
  );

  const highSide = (
    <>
      <Label x={195} y={26} anchor="middle" size={13} color={ui.ink} weight={700}>+12 V</Label>
      <Wire pts={[[150, 40], [240, 40]]} />
      <Wire pts={[[240, 40], [240, 76]]} amps={flow} />
      <Mosfet x={220} y={110} type="p" on={s.on ? 1 : 0} />
      <Label x={252} y={106} size={11.5} color={ui.ink} weight={700}>p-channel</Label>
      <Label x={252} y={122} size={11}>V<Sub>GS</Sub> = {s.vgs} V</Label>
      <Wire pts={[[240, 144], [240, 160]]} amps={flow} />
      <Wire pts={[[330, 154], [240, 154]]} amps={free} />
      <Dot x={240} y={154} />
      <Inductor x1={240} y1={160} x2={240} y2={246} body={66} />
      <Label x={228} y={198} anchor="end" size={12} color={ui.ink} weight={700}>relay coil</Label>
      <Label x={228} y={214} anchor="end" size={11}>240 Ω</Label>
      <Wire pts={[[240, 246], [240, 280]]} amps={flow} />
      <Wire pts={[[240, 262], [330, 262]]} amps={free} />
      <Dot x={240} y={262} />
      <Ground x={240} y={280} />
      <FlybackDiode x={330} ya={262} yc={154} present={diode} onToggle={() => reset(setDiode)(!diode)} />
      {/* gate: pull-up to +12 V */}
      <Resistor x1={150} y1={40} x2={150} y2={98} body={30} />
      <Label x={138} y={74} anchor="end" size={10.5}>pull-up</Label>
      <Wire pts={[[150, 98], [150, 110], [190, 110]]} />
      <Dot x={150} y={110} />
      <Dot x={150} y={40} />
      {shifter ? (
        <>
          <Wire pts={[[150, 110], [150, 150]]} />
          <Npn x={128} y={184} circle />
          <Wire pts={[[150, 218], [150, 280]]} />
          <Ground x={150} y={280} />
          <Label x={112} y={240} anchor="middle" size={10.5}>level shifter</Label>
          <Resistor x1={66} y1={184} x2={102} y2={184} body={24} />
          <Pin x={8} y={184} high={pinHigh} onToggle={togglePin} />
        </>
      ) : (
        <>
          <Wire pts={[[66, 110], [150, 110]]} />
          <Pin x={8} y={110} high={pinHigh} onToggle={togglePin} />
          <Label x={70} y={140} size={10.5} color={ui.bad}>pin wired straight to the gate</Label>
        </>
      )}
      {event === 'spike' && <Spike x={262} y={150} />}
    </>
  );

  return (
    <FigureFrame
      title="Low side, high side, and the flyback diode"
      kind="interactive"
      hint="Click the pin to switch the relay on and off. Then click the diode away and switch off again; try the high side without its level shifter."
      caption="On the low side a pin drives an n-channel switch directly. On the high side a p-channel switch turns off only when its gate reaches the supply, so a 5 V pin needs a level-shifting transistor to control a 12 V load. A coil always needs its flyback diode."
      illustrative="the transistors are ideal switches and the spike is drawn, not simulated; the coil current is 12 V ÷ 240 Ω = 50 mA."
      description={`${side === 'low' ? 'Low-side n-channel' : 'High-side p-channel'} switch for a 12 V, 240 Ω relay coil, driven by a 5 V pin${side === 'high' ? (shifter ? ' through an NPN level shifter and a pull-up' : ' wired straight to the gate') : ''}. Pin ${pinHigh ? 'high' : 'low'}, VGS ${s.vgs} V, load ${s.on ? 'on' : 'off'}. Flyback diode ${diode ? 'fitted' : 'missing'}. ${title}.`}
      controls={
        <>
          <Segmented
            label="Switch position"
            value={side}
            options={[{ value: 'low', label: 'Low side' }, { value: 'high', label: 'High side' }]}
            onChange={(v) => { setSide(v); setPinHigh(true); setEvent('none'); }}
          />
          {side === 'high' && <Toggle label="Level shifter (NPN)" checked={shifter} onChange={reset(setShifter)} />}
          <Readout label="VGS" value={`${s.vgs} V`} />
          <Readout label="Coil current" value={amps(s.current)} tone={s.on ? 'good' : undefined} />
        </>
      }
    >
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <SchematicSvg svgRef={svgRef} width={W} height={H} label={`${side === 'low' ? 'Low-side' : 'High-side'} switch driving a relay coil`}>
          {side === 'low' ? lowSide : highSide}
        </SchematicSvg>
      </div>
      <div className={`fk-panel fk-panel--${tone}`} aria-live="polite">
        <p className="fk-panel__title">{title}</p>
        <p>{text}</p>
      </div>
    </FigureFrame>
  );
}
