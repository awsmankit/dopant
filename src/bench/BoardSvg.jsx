import { colorBands, formatOhms } from '../sim/resistors.js';
import { TEST_POINTS } from './benchState.js';

// Board geometry (viewBox units).
const Y_CHAIN = 170;
const Y_PLUS = 65;
const Y_MINUS = 325;
const X_GAP = 620;
const GAP_TOP = 250;
const GAP_BOTTOM = 290;

const TP = {
  P: { x: 208, y: Y_PLUS, labelDy: 28 },
  A: { x: 340, y: Y_CHAIN, labelDy: -20 },
  B: { x: 512, y: Y_CHAIN, labelDy: -20 },
  G: { x: 520, y: Y_MINUS, labelDy: -16 },
};

const TP_DESCRIPTION = {
  P: 'supply positive',
  A: 'between switch and resistor',
  B: 'between resistor and LED',
  G: 'ground rail, 0 volts',
};

const LOOP_PATH = `M122,140 C150,140 150,${Y_PLUS} 178,${Y_PLUS} L238,${Y_PLUS} L238,${Y_CHAIN} L${X_GAP},${Y_CHAIN} L${X_GAP},${Y_MINUS} L178,${Y_MINUS} C150,${Y_MINUS} 150,260 122,260`;

function flowDuration(mA) {
  return Math.min(12, Math.max(0.6, 12 / (1 + 3 * Math.log10(1 + mA))));
}

function Supply({ kind, volts }) {
  const label = kind === 'battery9' ? '9 V' : kind === 'usb5' ? 'USB' : 'Bench';
  return (
    <g className={`supply supply--${kind}`}>
      <rect x="14" y="104" width="116" height="192" rx="10" className="supply__body" />
      {kind === 'battery9' && (
        <>
          <rect x="14" y="104" width="116" height="40" rx="10" className="supply__band" />
          <text x="66" y="212" className="supply__big">9 V</text>
          <text x="66" y="236" className="supply__small">alkaline</text>
        </>
      )}
      {kind === 'usb5' && (
        <>
          <rect x="40" y="150" width="52" height="22" rx="3" className="supply__port" />
          <text x="66" y="212" className="supply__big">5 V</text>
          <text x="66" y="236" className="supply__small">USB supply</text>
        </>
      )}
      {kind === 'bench' && (
        <>
          <rect x="28" y="150" width="88" height="40" rx="4" className="supply__lcd" />
          <text x="72" y="178" className="supply__lcd-text">{volts.toFixed(1)} V</text>
          <circle cx="72" cy="236" r="18" className="supply__knob" />
          <line x1="72" y1="236" x2={72 + 14 * Math.cos(Math.PI * (0.75 + 1.5 * (volts / 12)))} y2={236 + 14 * Math.sin(Math.PI * (0.75 + 1.5 * (volts / 12)))} className="supply__knob-mark" />
        </>
      )}
      <circle cx="122" cy="140" r="7" className="terminal terminal--plus" />
      <text x="104" y="128" className="silk silk--plus">+</text>
      <circle cx="122" cy="260" r="7" className="terminal terminal--minus" />
      <text x="104" y="284" className="silk">−</text>
      <title>{label} supply, {volts.toFixed(1)} volts</title>
    </g>
  );
}

function Resistor({ ohms, burnt, hot }) {
  if (ohms === 0) {
    return (
      <g className="part">
        <path d={`M340,${Y_CHAIN} Q426,${Y_CHAIN - 26} 512,${Y_CHAIN}`} className="jumper jumper--green" />
        <text x="426" y={Y_CHAIN + 34} className="silk">plain wire, 0 Ω</text>
      </g>
    );
  }
  const bands = colorBands(ohms);
  return (
    <g className={`part resistor${burnt ? ' resistor--burnt' : ''}${hot ? ' resistor--hot' : ''}`}>
      <line x1="340" y1={Y_CHAIN} x2="512" y2={Y_CHAIN} className="lead" />
      <rect x="372" y={Y_CHAIN - 13} width="96" height="26" rx="12" className="resistor__body" />
      {!burnt &&
        bands.map((b, i) => (
          <rect
            key={i}
            x={i === 3 ? 446 : 386 + i * 14}
            y={Y_CHAIN - 13}
            width="7"
            height="26"
            fill={b.hex}
          />
        ))}
      <text x="420" y={Y_CHAIN + 34} className="silk">R1 {formatOhms(ohms)}</text>
    </g>
  );
}

function Led({ led, state, brightness }) {
  if (led === 'none') {
    return (
      <g className="part">
        <path d={`M512,${Y_CHAIN} Q566,${Y_CHAIN - 22} ${X_GAP},${Y_CHAIN}`} className="jumper jumper--green" />
        <text x="566" y={Y_CHAIN + 34} className="silk">link</text>
      </g>
    );
  }
  const cx = 566;
  const reversed = led === 'reverse';
  // Flat on the rim marks the cathode. Forward: cathode faces the ground side (right).
  const flatX = reversed ? cx - 16 : cx + 16;
  const lit = brightness > 0;
  return (
    <g className={`part led led--${state}`}>
      <line x1="512" y1={Y_CHAIN} x2={X_GAP} y2={Y_CHAIN} className="lead" />
      {lit && (
        <circle
          cx={cx}
          cy={Y_CHAIN}
          r={20 + 38 * brightness}
          fill="url(#ledGlow)"
          opacity={0.3 + 0.7 * brightness}
        />
      )}
      <circle cx={cx} cy={Y_CHAIN} r="19" className="led__rim" />
      <circle
        cx={cx}
        cy={Y_CHAIN}
        r="15"
        className="led__dome"
        style={lit ? { fillOpacity: 0.55 + 0.45 * brightness } : undefined}
      />
      <line x1={flatX} y1={Y_CHAIN - 12} x2={flatX} y2={Y_CHAIN + 12} className="led__flat" />
      {state === 'blown' && (
        <path d={`M${cx - 8},${Y_CHAIN - 10} l6,8 l-4,4 l7,9`} className="led__crack" />
      )}
      <text x={reversed ? cx + 26 : cx - 26} y={Y_CHAIN - 22} className="silk silk--plus">+</text>
      <text x={cx} y={Y_CHAIN + 40} className="silk">LED1 red</text>
    </g>
  );
}

function Switch({ closed, interactive, onToggle }) {
  const angle = closed ? 0 : -28;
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
  return (
    <g className={`part switch${interactive ? ' is-interactive' : ''}`} {...props}>
      <rect x="236" y={Y_CHAIN - 30} width="84" height="56" rx="8" className="hit" />
      <line x1="306" y1={Y_CHAIN} x2="340" y2={Y_CHAIN} className="lead" />
      <circle cx="250" cy={Y_CHAIN} r="5" className="switch__pivot" />
      <circle cx="306" cy={Y_CHAIN} r="5" className="switch__contact" />
      <line
        x1="250"
        y1={Y_CHAIN}
        x2="309"
        y2={Y_CHAIN}
        className="switch__blade"
        transform={`rotate(${angle} 250 ${Y_CHAIN})`}
      />
      <text x="278" y={Y_CHAIN - 36} className="silk">S1 {closed ? 'closed' : 'open'}</text>
    </g>
  );
}

function ProbeTip({ point, color, offset }) {
  const { x, y } = TP[point];
  const tipX = x + offset;
  return (
    <g className={`probe probe--${color}`} aria-hidden="true">
      <path d={`M${tipX},${y} C${tipX + 30},${y + 70} 700,${330 + offset} 724,${392}`} className="probe__lead" />
      <line x1={tipX} y1={y} x2={tipX + 12} y2={y + 26} className="probe__body" />
      <circle cx={tipX} cy={y} r="3" className="probe__point" />
    </g>
  );
}

export default function BoardSvg({ bench, result, dispatch }) {
  const { config, meter } = bench;
  const probing = meter.mode === 'V';
  const ammeterIn = meter.mode === 'mA';
  const mA = result.current * 1000;
  const flowing = Number.isFinite(mA) && mA > 0.0005;

  const place = (point) => dispatch({ type: 'placeProbe', point });

  return (
    <svg
      className="board"
      viewBox="0 0 720 400"
      role="group"
      aria-label="Breadboard circuit: supply, switch S1, resistor R1, LED and current jumper J1 in one loop"
    >
      <defs>
        <pattern id="holes" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect x="5" y="5" width="4" height="4" rx="1" className="hole" />
        </pattern>
        <radialGradient id="ledGlow">
          <stop offset="0%" stopColor="#ff5a4e" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#ff3b30" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ff3b30" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Breadboard */}
      <rect x="150" y="30" width="560" height="340" rx="10" className="bb" />
      <rect x="164" y="48" width="532" height="34" fill="url(#holes)" />
      <line x1="164" y1="44" x2="696" y2="44" className="rail rail--plus" />
      <rect x="164" y="98" width="532" height="140" fill="url(#holes)" />
      <rect x="164" y="244" width="532" height="10" rx="2" className="bb__trench" />
      <rect x="164" y="260" width="532" height="44" fill="url(#holes)" />
      <rect x="164" y="310" width="532" height="34" fill="url(#holes)" />
      <line x1="164" y1="350" x2="696" y2="350" className="rail rail--minus" />
      <text x="682" y="60" className="silk silk--plus">+</text>
      <text x="682" y="364" className="silk silk--minus">−</text>

      <Supply kind={config.supply} volts={bench.supplyVolts} />

      {/* Wiring */}
      <path d={`M122,140 C150,140 150,${Y_PLUS} 178,${Y_PLUS}`} className="wire wire--red" />
      <path d={`M122,260 C150,260 150,${Y_MINUS} 178,${Y_MINUS}`} className="wire wire--black" />
      <line x1="178" y1={Y_PLUS} x2="238" y2={Y_PLUS} className="lead lead--rail" />
      <line x1="178" y1={Y_MINUS} x2={X_GAP} y2={Y_MINUS} className="lead lead--rail" />
      <line x1={X_GAP} y1={Y_MINUS} x2={TP.G.x} y2={Y_MINUS} className="lead lead--rail" />
      <path d={`M238,${Y_PLUS} L238,${Y_CHAIN} L250,${Y_CHAIN}`} className="wire wire--red wire--thin" />
      <line x1={X_GAP} y1={Y_CHAIN} x2={X_GAP} y2={GAP_TOP} className="wire wire--black wire--thin" />
      <line x1={X_GAP} y1={GAP_BOTTOM} x2={X_GAP} y2={Y_MINUS} className="wire wire--black wire--thin" />

      {/* J1: jumper, or the ammeter wired in series */}
      {ammeterIn ? (
        <g aria-hidden="true">
          <ProbeTipAt x={X_GAP} y={GAP_TOP} color="red" />
          <ProbeTipAt x={X_GAP} y={GAP_BOTTOM} color="black" />
          <text x={X_GAP - 12} y={(GAP_TOP + GAP_BOTTOM) / 2 + 4} className="silk silk--end">J1 meter</text>
        </g>
      ) : (
        <g aria-hidden="true">
          <path d={`M${X_GAP},${GAP_TOP} Q${X_GAP + 22},${(GAP_TOP + GAP_BOTTOM) / 2} ${X_GAP},${GAP_BOTTOM}`} className="jumper jumper--yellow" />
          <text x={X_GAP - 12} y={(GAP_TOP + GAP_BOTTOM) / 2 + 4} className="silk silk--end">J1</text>
        </g>
      )}

      {/* Conventional current, + to −, drawn under the parts */}
      {flowing && (
        <g style={{ '--flow-duration': `${flowDuration(mA)}s` }} aria-hidden="true">
          <path d={LOOP_PATH} className="flow-under" />
          <path d={LOOP_PATH} className="flow" />
        </g>
      )}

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
            <circle cx={tp.x} cy={tp.y} r="16" className="hit" />
            <circle cx={tp.x} cy={tp.y} r="8" className="tp__ring" />
            <text x={tp.x} y={tp.y + tp.labelDy} className="tp__label">{id}</text>
          </g>
        );
      })}

      {probing && meter.red && <ProbeTip point={meter.red} color="red" offset={meter.red === meter.black ? -4 : 0} />}
      {probing && meter.black && <ProbeTip point={meter.black} color="black" offset={meter.red === meter.black ? 4 : 0} />}
    </svg>
  );
}

function ProbeTipAt({ x, y, color }) {
  return (
    <g className={`probe probe--${color}`}>
      <path d={`M${x},${y} C${x + 40},${y + 20} 690,${380} 724,${392}`} className="probe__lead" />
      <line x1={x} y1={y} x2={x + 22} y2={y + 8} className="probe__body" />
      <circle cx={x} cy={y} r="3" className="probe__point" />
    </g>
  );
}
