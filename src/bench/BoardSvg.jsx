import { colorBands, formatOhms } from '../sim/resistors.js';
import { TEST_POINTS } from './benchState.js';
import { PARTS, RESISTOR, breadboardHole, resistorSrc } from '../figures/kit/parts/index.js';
import { PartArt, Jumper, Lead, Probe, LedGlowDef } from '../figures/kit/parts/Part.jsx';

// The bench as it would look on a real desk: a half breadboard, a slide switch, a resistor whose bands
// show its value, a 5 mm LED and jumper wires (Fritzing parts artwork, CC-BY-SA 3.0; see
// docs/asset-credits.md). The USB charger, bench supply and probes are drawn by Dopant.
//
// Everything is placed on real holes. The loop: supply + → top + rail → red jumper → S1 (left pin and
// middle pin, joined when the slider is to the left) → R1 → LED1 → J1 across the centre gap → black
// jumper → bottom − rail → supply −.

const W = 812;
const H = 430;
const PPI = 196; // viewBox units per inch
const BB = PARTS.breadboardHalf;
const S = PPI / BB.perInch; // per breadboard unit
const BX = 168;
const BY = 10;
const hole = (col, row) => {
  const [x, y] = breadboardHole(col, row);
  return [+(BX + x * S).toFixed(2), +(BY + y * S).toFixed(2)];
};

const SW_PIN = hole(4, 'G'); // S1 left pin (+ in); middle pin is node A
const SW_MID = hole(5, 'G');
const R_LEFT = hole(5, 'F'); // R1 between node A (column 5) and node B (column 12)
const R_RIGHT = hole(12, 'F');
const LED_A = hole(12, 'G'); // anode in column 12, cathode in column 13
const LED_K = hole(13, 'G');
const J1_TOP = hole(13, 'F');
const J1_BOTTOM = hole(13, 'E');
const GND_JUMP = hole(13, 'A');
const GND_RAIL = hole(10, 'X');
const PLUS_IN = hole(0, 'Y');
const MINUS_IN = hole(0, 'X');
const PLUS_JUMP = hole(1, 'Y');
const SW_IN = hole(4, 'F');

const TP = {
  P: { x: hole(7, 'Y')[0], y: hole(7, 'Y')[1], labelDy: 32 },
  A: { x: R_LEFT[0] + 15, y: R_LEFT[1], labelDy: 27 },
  B: { x: R_RIGHT[0] - 15, y: R_RIGHT[1], labelDy: 27 },
  G: { x: hole(14, 'X')[0], y: hole(14, 'X')[1], labelDy: -16 },
};

const TP_DESCRIPTION = {
  P: 'supply positive',
  A: 'between switch and resistor',
  B: 'between resistor and LED',
  G: 'ground rail, 0 volts',
};

// Where each supply's leads end, and the wires from there to the rails.
const BAT = { at: [8, 92], k: 112 }; // the 9 V battery, drawn at about 60 % of its true size beside the board
const batPin = (p) => [BAT.at[0] + (p[0] / 72) * BAT.k, BAT.at[1] + (p[1] / 72) * BAT.k];
const PSU = { at: [8, 120], k: 0.8 }; // bench supply front panel, drawn in its own 186 × 248 units
const TERMINALS = {
  battery9: { plus: batPin(PARTS.battery9v.pins.plus), minus: batPin(PARTS.battery9v.pins.minus) },
  usb5: { plus: [158, 112], minus: [158, 124] },
  bench: { plus: [PSU.at[0] + 186 * PSU.k, PSU.at[1] + 170 * PSU.k], minus: [PSU.at[0] + 186 * PSU.k, PSU.at[1] + 215 * PSU.k] },
};
const supplyWires = (kind) => {
  const { plus, minus } = TERMINALS[kind];
  return {
    plus: `M${plus[0]},${plus[1]} C${plus[0] + 50},${plus[1]} ${PLUS_IN[0] - 40},${PLUS_IN[1]} ${PLUS_IN[0]},${PLUS_IN[1]}`,
    minus: `M${minus[0]},${minus[1]} C${minus[0] + 70},${minus[1] + 40} ${MINUS_IN[0] - 50},${MINUS_IN[1]} ${MINUS_IN[0]},${MINUS_IN[1]}`,
  };
};

const RED_JUMP = `M${PLUS_JUMP[0]},${PLUS_JUMP[1]} C${PLUS_JUMP[0] - 6},${PLUS_JUMP[1] + 70} ${SW_IN[0] - 34},${SW_IN[1] + 2} ${SW_IN[0]},${SW_IN[1]}`;
const GND_WIRE = `M${GND_JUMP[0]},${GND_JUMP[1]} C${GND_JUMP[0] + 2},${GND_JUMP[1] + 24} ${GND_RAIL[0] + 2},${GND_RAIL[1] - 24} ${GND_RAIL[0]},${GND_RAIL[1]}`;
const J1_WIRE = `M${J1_TOP[0]},${J1_TOP[1]} C${J1_TOP[0] + 14},${J1_TOP[1] + 8} ${J1_BOTTOM[0] + 14},${J1_BOTTOM[1] - 8} ${J1_BOTTOM[0]},${J1_BOTTOM[1]}`;

function loopPath(kind) {
  const w = supplyWires(kind);
  const pt = ([x, y]) => `${x},${y}`;
  return [
    w.plus,
    `L${pt(PLUS_JUMP)}`,
    RED_JUMP.replace(/^M[^C]+/, ''),
    `L${pt(SW_PIN)} L${pt(SW_MID)} L${pt(R_LEFT)} L${pt(R_RIGHT)} L${pt(LED_A)} L${pt(LED_K)} L${pt(J1_TOP)}`,
    J1_WIRE.replace(/^M[^C]+/, ''),
    `L${pt(GND_JUMP)}`,
    GND_WIRE.replace(/^M[^C]+/, ''),
    `L${pt(MINUS_IN)}`,
    // back along the black supply wire, reversed
    (() => {
      const { minus } = TERMINALS[kind];
      return `C${MINUS_IN[0] - 50},${MINUS_IN[1]} ${minus[0] + 70},${minus[1] + 40} ${minus[0]},${minus[1]}`;
    })(),
  ].join(' ');
}

function flowDuration(mA) {
  return Math.min(12, Math.max(0.6, 12 / (1 + 3 * Math.log10(1 + mA))));
}

const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
// Printed labels sit on the hole pattern: a soft halo keeps them readable.
const HALO = { paintOrder: 'stroke', stroke: '#e4e4e2', strokeWidth: 3.5, strokeLinejoin: 'round' };

function UsbCharger() {
  // A white USB wall charger seen from above, a USB-A plug in its socket, and the cable cut and stripped
  // to its red (+5 V) and black (0 V) wires.
  return (
    <g>
      <defs>
        <linearGradient id="bs-usb-body" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#efeee9" />
          <stop offset="1" stopColor="#d3d1ca" />
        </linearGradient>
        <linearGradient id="bs-usb-plug" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e3e5e8" />
          <stop offset="0.5" stopColor="#a9adb3" />
          <stop offset="1" stopColor="#d4d7db" />
        </linearGradient>
      </defs>
      {/* cable, then the two stripped wires */}
      <path d="M104,118 C122,118 128,118 140,118" fill="none" stroke="#2a2a2c" strokeWidth="7" strokeLinecap="round" />
      <path d="M140,118 C146,116 152,112 158,112" fill="none" stroke="#c8102e" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M140,118 C146,120 152,124 158,124" fill="none" stroke="#1f1f22" strokeWidth="3.2" strokeLinecap="round" />
      {/* charger body with its folded mains prongs */}
      <rect x="14" y="68" width="74" height="100" rx="12" fill="#000" opacity="0.16" transform="translate(4 5)" />
      <rect x="14" y="68" width="74" height="100" rx="12" fill="url(#bs-usb-body)" stroke="#c2bfb7" strokeWidth="1.2" />
      <rect x="18" y="72" width="22" height="92" rx="9" fill="#fff" opacity="0.6" />
      <rect x="34" y="92" width="5" height="22" rx="1.5" fill="#cfccc4" />
      <rect x="62" y="92" width="5" height="22" rx="1.5" fill="#cfccc4" />
      <text x="51" y="138" fontSize="7.5" fill="#8d8a83" fontFamily={SANS} textAnchor="middle">5V ⎓ 2A</text>
      <text x="51" y="149" fontSize="6.5" fill="#a19e96" fontFamily={SANS} textAnchor="middle">USB CHARGER</text>
      {/* USB-A plug: metal shell in the charger, black overmould outside */}
      <rect x="84" y="111" width="10" height="14" fill="url(#bs-usb-plug)" stroke="#7d8187" strokeWidth="0.6" />
      <rect x="93" y="109" width="14" height="18" rx="3" fill="#2a2a2c" />
      <rect x="95" y="111" width="10" height="3" rx="1.5" fill="#55585e" opacity="0.8" />
    </g>
  );
}

function BenchSupply({ volts }) {
  const a = Math.PI * (0.75 + 1.5 * (volts / 12));
  // Drawn in its own 186 × 248 units, placed by PSU.
  return (
    <g transform={`translate(${PSU.at[0]} ${PSU.at[1]}) scale(${PSU.k})`}>
      <defs>
        <linearGradient id="bs-psu-case" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#4a4f57" />
          <stop offset="1" stopColor="#2a2d33" />
        </linearGradient>
        <radialGradient id="bs-knob" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#6a6f78" />
          <stop offset="1" stopColor="#1e2025" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="186" height="248" rx="10" fill="#000" opacity="0.18" transform="translate(4 6)" />
      <rect x="0" y="0" width="186" height="248" rx="10" fill="url(#bs-psu-case)" />
      <rect x="8" y="8" width="170" height="232" rx="6" fill="#33373e" stroke="#555b64" strokeWidth="1" />
      <text x="20" y="28" fontSize="10" fill="#b8bec7" fontFamily={SANS} fontWeight="700" letterSpacing="1">DC POWER SUPPLY</text>
      {/* LCD */}
      <rect x="20" y="38" width="118" height="50" rx="3" fill="#11140f" />
      <rect x="24" y="42" width="110" height="42" rx="2" fill="#20331f" />
      <text x="124" y="73" fontFamily="ui-monospace, Menlo, monospace" fontSize="24" fontWeight="700" fill="#7dff8a" textAnchor="end">{volts.toFixed(1)}</text>
      <text x="131" y="80" fontFamily={SANS} fontSize="9" fill="#7dff8a" textAnchor="end">V</text>
      <rect x="148" y="44" width="12" height="7" rx="1" fill="#2bdc5a" />
      <text x="154" y="64" fontSize="8" fill="#9aa1ab" fontFamily={SANS} textAnchor="middle">ON</text>
      {/* voltage knob */}
      <circle cx="58" cy="164" r="32" fill="#1a1c20" />
      <circle cx="58" cy="164" r="28" fill="url(#bs-knob)" stroke="#0e0f12" strokeWidth="1.5" />
      {Array.from({ length: 24 }, (_, i) => {
        const t = (i / 24) * 2 * Math.PI;
        return <line key={i} x1={58 + 28 * Math.cos(t)} y1={164 + 28 * Math.sin(t)} x2={58 + 31 * Math.cos(t)} y2={164 + 31 * Math.sin(t)} stroke="#3c4048" strokeWidth="2" />;
      })}
      <line x1="58" y1="164" x2={58 + 22 * Math.cos(a)} y2={164 + 22 * Math.sin(a)} stroke="#f2c94c" strokeWidth="3.4" strokeLinecap="round" />
      <text x="58" y="218" fontSize="10" fill="#b8bec7" fontFamily={SANS} textAnchor="middle">VOLTAGE</text>
      {/* binding posts, with the leads screwed under them */}
      {[
        [170, '#c8102e', '+'],
        [215, '#1b1b1d', '−'],
      ].map(([y, c, sign]) => (
        <g key={sign}>
          <path d={`M152,${y} L186,${y}`} stroke={sign === '+' ? '#c8102e' : '#1f1f22'} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="146" cy={y} r="13" fill={c} stroke="#000" strokeOpacity="0.4" />
          <circle cx="146" cy={y} r="6" fill="#d6d9dd" stroke="#7b8087" />
          <circle cx="143.5" cy={y - 2.5} r="2" fill="#fff" opacity="0.8" />
          <text x="122" y={y + 6} fontSize="18" fontWeight="800" fill={sign === '+' ? '#ff8a96' : '#d0d4da'} fontFamily={SANS} textAnchor="middle">{sign}</text>
        </g>
      ))}
    </g>
  );
}

function Supply({ kind, volts }) {
  const label = kind === 'battery9' ? '9 V' : kind === 'usb5' ? 'USB' : 'Bench';
  return (
    <g className={`supply supply--${kind}`}>
      {kind === 'battery9' && (
        <g filter="url(#bs-drop)">
          <PartArt part={PARTS.battery9v} ppi={BAT.k} at={BAT.at} />
        </g>
      )}
      {kind === 'usb5' && <UsbCharger />}
      {kind === 'bench' && <BenchSupply volts={volts} />}
      <title>{label} supply, {volts.toFixed(1)} volts</title>
    </g>
  );
}
const RES_K = PPI / RESISTOR.perInch;
const R_MID = (R_LEFT[0] + R_RIGHT[0]) / 2;

function Resistor({ ohms, burnt, hot }) {
  const y = R_LEFT[1];
  if (ohms === 0) {
    return (
      <g className="part">
        <Jumper d={`M${R_LEFT[0]},${y} Q${R_MID},${y - 30} ${R_RIGHT[0]},${y}`} color="#2e8b3a" ends={[R_LEFT, R_RIGHT]} />
        <text x={R_MID} y={y - 22} className="silk" style={HALO}>plain wire, 0 Ω</text>
      </g>
    );
  }
  const bands = colorBands(ohms).map((b) => b.hex);
  const bodyW = RESISTOR.width * RES_K;
  return (
    <g className={`part resistor${burnt ? ' resistor--burnt' : ''}${hot ? ' resistor--hot' : ''}`}>
      {hot && !burnt && <ellipse cx={R_MID} cy={y} rx={bodyW * 0.42} ry="13" fill="url(#bs-heat)" />}
      <Lead d={`M${R_LEFT[0]},${y} L${R_RIGHT[0]},${y}`} />
      <PartArt part={RESISTOR} src={resistorSrc(bands, { burnt })} ppi={PPI} at={[R_MID, y]} anchor={[RESISTOR.width / 2, RESISTOR.pins[0][1]]} />
      <text x={R_MID} y={y + 27} className="silk" style={HALO}>R1 {formatOhms(ohms)}</text>
    </g>
  );
}

const LED = PARTS.led5mmRed;
const LED_K_ART = PPI / LED.perInch;
const LED_LIFT = 12; // visible leg length between the body and the holes

function Led({ led, state, brightness }) {
  if (led === 'none') {
    return (
      <g className="part">
        <Jumper d={`M${LED_A[0]},${LED_A[1]} Q${(LED_A[0] + LED_K[0]) / 2},${LED_A[1] - 16} ${LED_K[0]},${LED_K[1]}`} color="#2e8b3a" ends={[LED_A, LED_K]} w={4.4} />
        <text x={(LED_A[0] + LED_K[0]) / 2} y={LED_A[1] - 24} className="silk" style={HALO}>link</text>
      </g>
    );
  }
  const reversed = led === 'reverse';
  // The art has the cathode on the left. Forward, the anode must sit in column 12 (left): mirror it.
  const flip = !reversed;
  const mid = (LED_A[0] + LED_K[0]) / 2;
  const legTop = LED_A[1] - LED_LIFT;
  const anchor = [(LED.pins.cathode[0] + LED.pins.anode[0]) / 2, LED.height];
  const domeX = mid + (flip ? -1 : 1) * (LED.dome[0] - anchor[0]) * LED_K_ART;
  const domeY = legTop - (LED.height - LED.dome[1]) * LED_K_ART;
  const lit = brightness > 0;
  const anodeX = reversed ? LED_K[0] : LED_A[0];
  const cathodeX = reversed ? LED_A[0] : LED_K[0];
  return (
    <g className={`part led led--${state}`}>
      {/* legs: the anode is the longer, bent one */}
      <Lead d={`M${anodeX},${legTop - 1} L${anodeX},${LED_A[1]}`} w={2.4} />
      <Lead d={`M${cathodeX},${legTop - 1} L${cathodeX},${LED_A[1]}`} w={2.4} />
      <PartArt part={LED} ppi={PPI} at={[mid, legTop]} anchor={anchor} flip={flip} />
      {state === 'blown' && (
        <g>
          <ellipse cx={domeX} cy={domeY + 6} rx="14" ry="22" fill="#2b1d1d" opacity="0.72" />
          <path d={`M${domeX - 6},${domeY - 8} l6,8 l-4,4 l7,9`} className="led__crack" />
        </g>
      )}
      {lit && (
        <circle cx={domeX} cy={domeY} r={16 + 40 * brightness} fill="url(#ledGlow)" opacity={0.35 + 0.65 * brightness} style={{ mixBlendMode: 'screen' }} />
      )}
      {lit && <ellipse cx={domeX} cy={domeY} rx={5 + 4 * brightness} ry={7 + 5 * brightness} fill="#fff6e0" opacity={0.25 + 0.7 * brightness} />}
      <text x={anodeX + (reversed ? 11 : -11)} y={legTop - 10} className="silk silk--plus">+</text>
      <text x={LED_K[0] + 52} y={domeY + 4} className="silk" style={HALO}>LED1 red</text>
    </g>
  );
}

const SW = PARTS.slideSwitch;
const SW_K = PPI / SW.perInch;

function Switch({ closed, interactive, onToggle }) {
  const props = interactive
    ? {
        role: 'switch',
        'aria-checked': closed,
        'aria-label': `Switch S1, ${closed ? 'closed' : 'open'}`,
        tabIndex: 0,
        onClick: onToggle,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        },
      }
    : { 'aria-hidden': true };
  const left = SW_PIN[0] - SW.pins[0][0] * SW_K;
  const top = SW_PIN[1] - SW.pins[0][1] * SW_K;
  return (
    <g className={`part switch${interactive ? ' is-interactive' : ''}`} {...props}>
      <rect x={left - 8} y={top - 22} width={SW.width * SW_K + 16} height={SW.height * SW_K + 30} rx="8" className="hit" />
      <PartArt part={SW} src={closed ? SW.srcLeft : SW.srcRight} ppi={PPI} at={SW_PIN} anchor={SW.pins[0]} />
      <text x={left + SW.width * SW_K + 4} y={top + 16} className="silk" style={{ ...HALO, textAnchor: 'start' }}>S1 {closed ? 'closed' : 'open'}</text>
    </g>
  );
}


export default function BoardSvg({ bench, result, dispatch }) {
  const { config, meter } = bench;
  const probing = meter.mode === 'V';
  const ammeterIn = meter.mode === 'mA';
  const mA = result.current * 1000;
  const flowing = Number.isFinite(mA) && mA > 0.0005;
  const wires = supplyWires(config.supply);

  const place = (point) => dispatch({ type: 'placeProbe', point });

  return (
    <svg
      className="board"
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label="Breadboard circuit: supply, switch S1, resistor R1, LED and current jumper J1 in one loop"
    >
      <defs>
        <LedGlowDef id="ledGlow" />
        <radialGradient id="bs-heat">
          <stop offset="0%" stopColor="#ff7a1a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ff7a1a" stopOpacity="0" />
        </radialGradient>
        <filter id="bs-drop" x="-10%" y="-5%" width="125%" height="115%">
          <feDropShadow dx="4" dy="6" stdDeviation="3" floodOpacity="0.3" />
        </filter>
        <filter id="bs-shadow" x="-5%" y="-5%" width="110%" height="115%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="1.1" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* Breadboard (Fritzing half breadboard) */}
      <PartArt part={BB} ppi={PPI} at={[BX, BY]} />

      <Supply kind={config.supply} volts={bench.supplyVolts} />

      {/* Supply leads to the rails */}
      <Jumper d={wires.plus} color="#c8102e" ends={[PLUS_IN]} w={4.6} />
      <Jumper d={wires.minus} color="#222326" ends={[MINUS_IN]} w={4.6} />

      {/* J1: jumper across the centre gap, or the ammeter wired in series */}
      {ammeterIn ? (
        <text x={J1_BOTTOM[0] - 12} y={J1_BOTTOM[1] + 22} className="silk" style={{ ...HALO, textAnchor: 'end' }}>J1 meter</text>
      ) : (
        <g aria-hidden="true">
          <Jumper d={J1_WIRE} color="#e0a400" ends={[J1_TOP, J1_BOTTOM]} w={4.6} />
          <text x={J1_TOP[0] + 24} y={(J1_TOP[1] + J1_BOTTOM[1]) / 2 + 4} className="silk" style={{ ...HALO, textAnchor: 'start' }}>J1</text>
        </g>
      )}

      {/* Conventional current, + to −, drawn under the parts */}
      {flowing && (
        <g style={{ '--flow-duration': `${flowDuration(mA)}s` }} aria-hidden="true">
          <path d={loopPath(config.supply)} className="flow-under" />
          <path d={loopPath(config.supply)} className="flow" />
        </g>
      )}

      <g filter="url(#bs-shadow)">
        <Jumper d={RED_JUMP} color="#c8102e" ends={[PLUS_JUMP, SW_IN]} w={4.4} />
        <Jumper d={GND_WIRE} color="#222326" ends={[GND_JUMP, GND_RAIL]} w={4.4} />
        <Switch
          closed={bench.switchClosed}
          interactive={config.allowSwitch !== false}
          onToggle={() => dispatch({ type: 'toggleSwitch' })}
        />
        <Resistor
          ohms={bench.ohms}
          burnt={bench.resistorBurnt}
          hot={result.warnings.includes('resistor-hot')}
        />
        <Led led={bench.led} state={result.ledState} brightness={result.brightness} />
      </g>

      {/* Test points */}
      {TEST_POINTS.map((id) => {
        const tp = TP[id];
        const interactive = probing;
        return (
          <g
            key={id}
            className={`tp${interactive ? ' is-interactive' : ''}`}
            {...(interactive
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-label': `Test point ${id}, ${TP_DESCRIPTION[id]}. Place ${meter.activeProbe} probe here`,
                  onClick: () => place(id),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      place(id);
                    }
                  },
                }
              : { 'aria-hidden': true })}
          >
            <circle cx={tp.x} cy={tp.y} r="15" className="hit" />
            <circle cx={tp.x} cy={tp.y} r="6.5" className="tp__ring" fillOpacity="0.6" />
            <text x={tp.x} y={tp.y + tp.labelDy} className="tp__label" style={HALO}>{id}</text>
          </g>
        );
      })}

      {ammeterIn && (
        <g aria-hidden="true">
          <Probe x={J1_TOP[0]} y={J1_TOP[1]} color="red" angle={-62} toX={J1_TOP[0] + 260} toY={H + 20} scale={0.8} />
          <Probe x={J1_BOTTOM[0]} y={J1_BOTTOM[1]} color="black" angle={-50} toX={J1_BOTTOM[0] + 220} toY={H + 20} scale={0.8} />
        </g>
      )}
      {probing && meter.red && <ProbeTip point={meter.red} color="red" offset={meter.red === meter.black ? -4 : 0} />}
      {probing && meter.black && <ProbeTip point={meter.black} color="black" offset={meter.red === meter.black ? 4 : 0} />}
    </svg>
  );
}

function ProbeTip({ point, color, offset }) {
  const { x, y } = TP[point];
  return (
    <g className={`probe probe--${color}`} aria-hidden="true">
      <Probe x={x + offset} y={y} color={color} angle={color === 'red' ? -32 : -18} toX={Math.min(W + 10, x + (color === 'red' ? 240 : 200))} toY={H + 20} scale={0.8} />
    </g>
  );
}
