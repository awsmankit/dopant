import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { ExplorableDoc, Hot, ChipRow } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import { Place, ResistorUS, PushButton, Diode, Ground, RailFlag } from './symbols.jsx';
import {
  NETS,
  NET_ORDER,
  WIRES,
  PIN_POS,
  JUNCTIONS,
  netAt,
  netVoltage,
  pullUpCurrent,
  pullUpPower,
  ledCurrent,
  pinEntryCount,
} from './ledButtonModel.js';

const mA = (a) => `${(a * 1000).toFixed(1)} mA`;
const volts = (v) => `${v.toFixed(1)} V`;

// Where each pin's name tag sits relative to the pin: [dx, dy, text anchor].
const TAG_AT = {
  'U1.5V': [8, -6, 'start'],
  'R2.1': [8, -2, 'start'],
  'R2.2': [10, 4, 'start'],
  'SW1.1': [-10, -6, 'end'],
  'SW1.2': [-10, 4, 'end'],
  'U1.D2': [-8, -8, 'end'],
  'U1.GND': [8, 4, 'start'],
  'D1.K': [-8, 8, 'end'],
  'U1.D13': [-4, 22, 'end'],
  'R1.1': [4, 22, 'start'],
  'R1.2': [4, 22, 'start'],
  'D1.A': [8, -2, 'start'],
};

const STEPS = {
  step1: { lights: ['5V', 'GND'], title: '1. Find power and ground', body: 'The rails are 5V along the top and GND along the bottom. Both come from the board U1, so there is no battery to find.' },
  step2: { lights: ['SW1', 'D1'], title: '2. Find the inputs and outputs', body: 'The input is the push-button SW1. The output is the LED D1.' },
  step3: { lights: ['U1'], title: '3. Find the main part', body: 'U1, the board, is the part most wires go to. Its pin D2 is an input and D13 is an output.' },
  step4: { lights: ['R2', 'SW1', 'R1', 'D1', 'grpPull', 'grpLed'], title: '4. Name the sub-circuits', body: 'R2 with SW1 is a pull-up and button. R1 with D1 is an LED with a series resistor.' },
  step5: { lights: ['R2', 'BTN', 'SW1', 'U1'], title: '5. Trace one signal', body: 'Follow BTN: from 5V through R2, to pin D2, and through SW1 to GND when pressed. Released, D2 reads 5 V (1). Pressed, it reads 0 V (0): the button is active low.' },
};

function related(id) {
  if (NETS[id]) return NETS[id].pins;
  if (STEPS[id]) return STEPS[id].lights;
  return [];
}

export default function LedButtonSchematic() {
  const svgRef = useRef(null);
  const [pressed, setPressed] = useState(false);
  const [probe, setProbe] = useState({ x: 228, y: 300 });
  const ex = useExplorer({ related, track: [...NET_ORDER, 'R1', 'R2', 'SW1', 'D1', 'U1'] });
  const probeNet = netAt(probe.x, probe.y);
  const iR2 = pullUpCurrent(pressed);
  const iLed = ledCurrent();

  const items = {
    U1: { tag: 'Part', title: 'U1: the 5 V board', body: 'The main part. It supplies the 5V and GND rails, reads the button on pin D2 and drives the LED from pin D13 (held HIGH here).', facts: [['Pins', '5V, GND, D2, D13'], ['D2 reads', pressed ? '0 (LOW)' : '1 (HIGH)']] },
    R2: { tag: 'Part', title: 'R2: 10 kΩ pull-up', body: 'One resistor from a signal to a rail is a pull-up. It holds BTN at 5 V while nothing else drives it.', facts: [['Current', pressed ? `5 V / 10 kΩ = ${mA(iR2)}` : '0 mA (button open)'], ['Power', pressed ? `${(pullUpPower(true) * 1000).toFixed(1)} mW` : '0 mW']] },
    SW1: { tag: 'Part · click to press', title: `SW1: push-button (${pressed ? 'pressed' : 'released'})`, body: pressed ? 'Pressed, SW1 joins BTN to GND, so pin D2 sees 0 V and R2 carries 0.5 mA.' : 'Open, no current flows in R2, so BTN sits at 5 V. Click the button to press it.', facts: [['BTN', volts(netVoltage('BTN', { pressed }))]] },
    R1: { tag: 'Part', title: 'R1: 330 Ω series resistor', body: 'An LED has no current limit of its own. R1 sets the current: (5 V − 2 V) / 330 Ω.', facts: [['LED current', mA(iLed)], ['Pin limit', '20 mA recommended']] },
    D1: { tag: 'Part', title: 'D1: LED', body: 'The triangle is the anode (to R1), the bar is the cathode (to GND). A red LED drops about 2 V, a rule of thumb.', facts: [['Current', mA(iLed)]] },
    grpPull: { title: 'Pull-up and button' },
    grpLed: { title: 'LED with series resistor' },
  };
  for (const n of NET_ORDER) {
    items[n] = {
      tag: 'Net',
      tone: ui.blue,
      title: `Net ${n}`,
      body: `Every wire and pin lit up is one net: one voltage. ${n === 'GND' || n === '5V' ? 'Rails are nets too.' : ''}`,
      facts: [
        ['Voltage', volts(netVoltage(n, { pressed }))],
        ['Pins', NETS[n].pins.join('  ')],
      ],
    };
  }
  for (const [k, s] of Object.entries(STEPS)) items[k] = { tag: 'Reading method', tone: ui.ok, title: s.title, body: s.body };

  const intro = {
    title: 'A small real circuit',
    body: 'Drag the probe onto any wire: everything on that net lights up and the probe reads its voltage. Hover a part to name it, or click SW1 to press the button.',
    facts: [['Netlist', `${NET_ORDER.length} nets, ${pinEntryCount()} pin entries`]],
  };

  const lit = (id) => ex.lit.has(id);
  const anyLit = ex.lit.size > 0;
  const wireColor = (net) => (lit(net) ? ui.accent : ui.ink);
  const partColor = (id) => (lit(id) ? ui.accent : ui.ink);
  const partOpacity = (id) => (anyLit && !lit(id) ? 0.4 : 1);
  const netOpacity = (net) => (anyLit && !lit(net) ? 0.35 : 1);

  const togglePress = () => setPressed((p) => !p);
  const onProbe = (p) => {
    const x = Math.max(20, Math.min(660, p.x));
    const y = Math.max(20, Math.min(400, p.y));
    setProbe({ x, y });
    const n = netAt(x, y);
    if (n) ex.select(n);
  };

  const description = `Schematic: 5V rail at the top, GND at the bottom. R2 (10 kΩ) runs from 5V to net BTN, which goes to pin D2 of the board U1; SW1 joins BTN to GND. Pin D13 drives net LED_DRV into R1 (330 Ω), then net LED_A into the LED D1's anode, cathode to GND. The button is ${pressed ? 'pressed: BTN is 0 V and R2 carries 0.5 mA' : 'released: BTN is 5 V and R2 carries no current'}. The LED carries ${mA(iLed)}. The netlist has 5 nets and 12 pin entries.${probeNet ? ` The probe is on net ${probeNet} at ${volts(netVoltage(probeNet, { pressed }))}.` : ''}`;

  return (
    <FigureFrame
      title="Reading the LED and button schematic"
      hint="Drag the orange probe onto any wire to light up its whole net, then click SW1 to press the button."
      caption="A net is every wire and pin joined together, all at one voltage. R2 pulls BTN up to 5 V until SW1 pulls it to 0 V (active low), and R1 limits the LED to 9.1 mA."
      description={description}
      controls={
        <>
          <Readout label="Probe" value={probeNet ? `${probeNet} = ${volts(netVoltage(probeNet, { pressed }))}` : 'not on a wire'} />
          <Readout label="Button" value={pressed ? 'pressed: D2 = 0' : 'released: D2 = 1'} />
          <Readout label="Current in R2" value={mA(iR2)} />
          <Readout label="Current in LED" value={mA(iLed)} />
        </>
      }
    >
      <ExplorableDoc
        ex={ex}
        items={items}
        intro={intro}
        scrollMin={540}
        panelFoot={<Netlist ex={ex} lit={lit} />}
        below={
          <div style={{ padding: '2px 6px 6px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: ui.ink2, marginTop: 4 }}>Read it in five steps</div>
            <ChipRow ex={ex} ids={Object.keys(STEPS)} items={items} label="Reading steps" render={(id) => STEPS[id].title.replace(/^(\d)\. /, '$1 · ')} />
          </div>
        }
      >
        <svg ref={svgRef} className="fk-svg" viewBox="30 0 680 420" role="group" aria-label="LED and button schematic">
          {/* group outlines for step 4 */}
          {lit('grpPull') && <rect x="88" y="78" width="104" height="264" rx="10" fill="none" stroke={ui.ok} strokeWidth="2" strokeDasharray="6 5" />}
          {lit('grpPull') && <text x="92" y="74" fontSize="12" fontWeight="700" fill={ui.ok}>pull-up + button</text>}
          {lit('grpLed') && <rect x="468" y="186" width="182" height="150" rx="10" fill="none" stroke={ui.ok} strokeWidth="2" strokeDasharray="6 5" />}
          {lit('grpLed') && <text x="472" y="350" fontSize="12" fontWeight="700" fill={ui.ok}>LED + series resistor</text>}

          {/* nets */}
          {NET_ORDER.map((net) => (
            <Hot key={net} id={net} label={`Net ${net}`}>
              {() => (
                <g opacity={netOpacity(net)} style={{ transition: 'opacity 150ms' }}>
                  {WIRES[net].map((s, i) => (
                    <g key={i}>
                      <line x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke="transparent" strokeWidth="16" strokeLinecap="round" />
                      <line x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke={wireColor(net)} strokeWidth={lit(net) ? 4 : 2} strokeLinecap="round" />
                    </g>
                  ))}
                  {JUNCTIONS.filter((j) => j[2] === net).map(([x, y]) => (
                    <circle key={`${x},${y}`} cx={x} cy={y} r="4.5" fill={wireColor(net)} />
                  ))}
                </g>
              )}
            </Hot>
          ))}

          {/* rails */}
          <g opacity={netOpacity('5V')}>
            <Place x={90} y={50}>
              <RailFlag name="5V" c={wireColor('5V')} />
            </Place>
          </g>
          <g opacity={netOpacity('GND')}>
            <Place x={90} y={380}>
              <Ground kind="signal" c={wireColor('GND')} />
            </Place>
            <text x="108" y="402" fontSize="13" fontWeight="700" fill={wireColor('GND')}>GND</text>
          </g>

          {/* net labels */}
          <NetLabel x={176} y={212} name="BTN" on={lit('BTN')} dim={anyLit && !lit('BTN')} />
          <NetLabel x={455} y={212} name="LED_DRV" on={lit('LED_DRV')} dim={anyLit && !lit('LED_DRV')} />
          <NetLabel x={570} y={212} name="LED_A" on={lit('LED_A')} dim={anyLit && !lit('LED_A')} />

          {/* parts */}
          <Hot id="R2">
            {() => (
              <g opacity={partOpacity('R2')}>
                <rect x="112" y="88" width="56" height="64" fill="transparent" />
                <Place x={140} y={90}>
                  <ResistorUS c={partColor('R2')} w={lit('R2') ? 2.8 : 2} />
                </Place>
                <text x="104" y="116" textAnchor="end" fontSize="14" fontWeight="700" fill={ui.ink}>R2</text>
                <text x="104" y="132" textAnchor="end" fontSize="13" fill={ui.ink2}>10 kΩ</text>
              </g>
            )}
          </Hot>
          <Hot id="SW1" onActivate={togglePress} label={`SW1 push-button, ${pressed ? 'pressed' : 'released'}. Press to toggle.`}>
            {() => (
              <g opacity={partOpacity('SW1')}>
                <rect x="104" y="266" width="64" height="68" rx="8" fill={pressed ? '#fde3cc' : 'transparent'} stroke={ui.accent} strokeDasharray={pressed ? '' : '4 4'} strokeWidth="1.5" />
                <Place x={140} y={270}>
                  <PushButton c={partColor('SW1')} pressed={pressed} w={lit('SW1') ? 2.8 : 2} />
                </Place>
                <text x="98" y="296" textAnchor="end" fontSize="14" fontWeight="700" fill={ui.ink}>SW1</text>
                <text x="98" y="312" textAnchor="end" fontSize="12" fontWeight="700" fill={ui.accent}>{pressed ? 'pressed' : 'click me'}</text>
              </g>
            )}
          </Hot>
          <Hot id="U1">
            {() => (
              <g opacity={partOpacity('U1')}>
                <rect x="270" y="150" width="140" height="140" rx="4" fill="#fffaf0" stroke={partColor('U1')} strokeWidth={lit('U1') ? 3 : 2} />
                <path d="M340,130 L340,150 M340,290 L340,310 M250,220 L270,220 M410,220 L430,220" stroke={partColor('U1')} strokeWidth="2" />
                <text x="340" y="168" textAnchor="middle" fontSize="12" fill={ui.ink2}>5V</text>
                <text x="340" y="282" textAnchor="middle" fontSize="12" fill={ui.ink2}>GND</text>
                <text x="276" y="224" fontSize="12" fill={ui.ink2}>D2</text>
                <text x="404" y="224" textAnchor="end" fontSize="12" fill={ui.ink2}>D13</text>
                <text x="340" y="215" textAnchor="middle" fontSize="20" fontWeight="800" fill={ui.ink}>U1</text>
                <text x="340" y="234" textAnchor="middle" fontSize="11" fill={ui.ink2}>5 V board</text>
                <text x="340" y="252" textAnchor="middle" fontSize="11" fontWeight="700" fill={pressed ? signal.low : signal.high}>D2 reads {pressed ? '0' : '1'}</text>
              </g>
            )}
          </Hot>
          <Hot id="R1">
            {() => (
              <g opacity={partOpacity('R1')}>
                <rect x="478" y="200" width="64" height="40" fill="transparent" />
                <Place x={480} y={220} rot={-90}>
                  <ResistorUS c={partColor('R1')} w={lit('R1') ? 2.8 : 2} />
                </Place>
                <text x="510" y="262" textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>R1</text>
                <text x="510" y="278" textAnchor="middle" fontSize="13" fill={ui.ink2}>330 Ω</text>
              </g>
            )}
          </Hot>
          <Hot id="D1">
            {() => (
              <g opacity={partOpacity('D1')}>
                <rect x="576" y="256" width="60" height="68" fill="transparent" />
                <circle cx="600" cy="290" r="20" fill="#ff5a3c" opacity="0.18" />
                <Place x={600} y={260}>
                  <Diode kind="led" c={partColor('D1')} fill="#ff8a6e" w={lit('D1') ? 2.8 : 2} />
                </Place>
                <text x="582" y="288" textAnchor="end" fontSize="14" fontWeight="700" fill={ui.ink}>D1</text>
                <text x="582" y="303" textAnchor="end" fontSize="12" fill={ui.ink2}>LED</text>
              </g>
            )}
          </Hot>

          {/* pin labels for the lit net or part */}
          {Object.entries(PIN_POS).map(([pin, [x, y]]) => {
            const [part] = pin.split('.');
            const show = NET_ORDER.some((n) => lit(n) && NETS[n].pins.includes(pin)) || ex.active === part;
            if (!show) return null;
            const [dx, dy, anchor] = TAG_AT[pin];
            return (
              <g key={pin} pointerEvents="none">
                <circle cx={x} cy={y} r="5" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
                <PinTag x={x + dx} y={y + dy} text={pin} anchor={anchor} />
              </g>
            );
          })}

          {/* currents */}
          <CurrentArrow x={182} y1={92} y2={138} label={mA(iR2)} show={pressed} />
          <CurrentArrow x={636} y1={264} y2={316} label={mA(iLed)} show />

          {/* probe */}
          <line x1={probe.x} y1={probe.y} x2={probe.x + 26} y2={probe.y + 30} stroke={ui.ink} strokeWidth="5" strokeLinecap="round" pointerEvents="none" />
          <DragHandle
            svgRef={svgRef}
            x={probe.x}
            y={probe.y}
            label="Voltage probe"
            valueText={probeNet ? `on net ${probeNet}, ${volts(netVoltage(probeNet, { pressed }))}` : 'not on a wire'}
            onDrag={onProbe}
            onStep={(dir, big) => {
              const order = NET_ORDER;
              const i = order.indexOf(probeNet);
              const next = order[(i + dir + order.length) % order.length] ?? order[0];
              const [x1, y1, x2, y2] = WIRES[next][0];
              onProbe({ x: (x1 + x2) / 2 + (big ? 0 : 0), y: (y1 + y2) / 2 });
            }}
          />
          <g pointerEvents="none">
            <rect x={probe.x + 22} y={Math.min(probe.y + 30, 394)} width={probeNet ? 96 : 66} height="22" rx="6" fill={probeNet ? ui.accent : '#fffaf0'} stroke={ui.accent} />
            <text x={probe.x + 28} y={Math.min(probe.y + 30, 394) + 15} fontSize="12" fontWeight="800" fill={probeNet ? '#fff' : ui.accent}>
              {probeNet ? `${probeNet} ${volts(netVoltage(probeNet, { pressed }))}` : 'probe'}
            </text>
          </g>
        </svg>
      </ExplorableDoc>
    </FigureFrame>
  );
}

function Netlist({ ex, lit }) {
  return (
    <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: ui.ink2, marginTop: 14 }}>The same circuit as a netlist</div>
      <div role="group" aria-label="Netlist" style={{ fontFamily: 'var(--mono)', fontSize: '0.76rem', marginTop: 4, display: 'grid', gap: 2 }}>
        {NET_ORDER.map((n) => {
          const on = lit(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => ex.select(n)}
              aria-pressed={ex.selected === n}
              style={{
                textAlign: 'left',
                font: 'inherit',
                padding: '2px 6px',
                minHeight: 24,
                borderRadius: 6,
                cursor: 'pointer',
                border: `1px solid ${on ? ui.accent : 'transparent'}`,
                background: on ? '#fde3cc' : 'transparent',
                color: ui.ink,
                whiteSpace: 'pre-wrap',
              }}
            >
              {`net ${n.padEnd(8)}: ${NETS[n].pins.join('  ')}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NetLabel({ x, y, name, on, dim }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize="12" fontWeight="800" fill={on ? ui.accent : ui.blue} opacity={dim ? 0.4 : 1} pointerEvents="none">
      {name}
    </text>
  );
}

function PinTag({ x, y, text, anchor }) {
  const w = text.length * 7 + 8;
  const rx = anchor === 'end' ? x - w : x;
  return (
    <g>
      <rect x={rx} y={y - 12} width={w} height="17" rx="4" fill="#fff" stroke={ui.accent} />
      <text x={rx + 4} y={y + 1} fontSize="11" fontWeight="700" fill={ui.ink} style={{ fontFamily: 'var(--mono)' }}>
        {text}
      </text>
    </g>
  );
}

function CurrentArrow({ x, y1, y2, label, show }) {
  return (
    <g opacity={show ? 1 : 0} style={{ transition: 'opacity 200ms' }} pointerEvents="none">
      <line x1={x} y1={y1} x2={x} y2={y2 - 6} stroke={signal.current} strokeWidth="3" />
      <path d={`M${x - 6},${y2 - 9} L${x},${y2} L${x + 6},${y2 - 9} Z`} fill={signal.current} />
      <text x={x + 8} y={(y1 + y2) / 2 + 4} fontSize="12" fontWeight="800" fill={ui.ink}>
        {label}
      </text>
    </g>
  );
}
