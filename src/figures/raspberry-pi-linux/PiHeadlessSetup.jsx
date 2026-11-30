import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { SETUP_STEPS, unplugVerdict } from './piModel.js';

// Setting up a Pi with no screen, step by step: Imager on the laptop, the card moving to the Pi, SSH,
// update, run, shut down. The power plug on the Pi's cable can be clicked at any step to ask "is it
// safe to unplug now?".

const MONO = 'ui-monospace, Menlo, monospace';
const PI4 = BOARD_ART.pi4; // Imager's device choice in step 1
const PROMPT = { laptop: 'you@laptop:~ $', pi: 'you@mypi:~ $' };

function ImagerScreen({ x, y, w, h, step }) {
  const rows = step === 0
    ? ['Device: Raspberry Pi 4', 'OS: Raspberry Pi OS Lite', 'Storage: microSD card']
    : step === 1
      ? ['Hostname: mypi', 'Username: you', 'Wi-Fi: home network', 'SSH: on']
      : [];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#fffaf0" />
      <rect x={x} y={y} width={w} height={20} fill="#c51a4a" />
      <text x={x + 8} y={y + 14} fontSize="11.5" fontWeight="700" fill="#fff">Raspberry Pi Imager</text>
      {rows.map((r, i) => (
        <g key={r}>
          <rect x={x + 8} y={y + 28 + i * 22} width={w - 16} height={18} rx="4" fill="#fff" stroke="#d9c7a6" />
          <text x={x + 14} y={y + 41 + i * 22} fontSize="11" fill={ui.ink}>{r}</text>
        </g>
      ))}
      {step === 2 && (
        <g>
          <text x={x + 10} y={y + 46} fontSize="12" fill={ui.ink}>Writing, then verifying…</text>
          <rect x={x + 10} y={y + 58} width={w - 20} height={12} rx="6" fill="#eadbc0" />
          <rect x={x + 10} y={y + 58} width={(w - 20) * 0.7} height={12} rx="6" fill="#c51a4a" />
          <text x={x + 10} y={y + 92} fontSize="11" fill={ui.bad}>Everything on the card is erased.</text>
        </g>
      )}
    </g>
  );
}

function Card({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0,0 h22 l8,8 v30 h-30z" fill="#2457b5" stroke="#fff" strokeWidth="1.5" />
      <text x="15" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">SD</text>
    </g>
  );
}

export default function PiHeadlessSetup() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const stepper = useStepper(SETUP_STEPS.length, { intervalMs: 2200 });
  const [pulled, setPulled] = useState(null); // step index at which the plug was pulled
  const { step } = stepper;
  const s = SETUP_STEPS[step];
  const verdict = pulled === step ? unplugVerdict(step) : null;
  const powered = s.power && pulled !== step;

  // layout
  const W = narrow ? 420 : 700;
  const L = narrow ? { x: 14, y: 30, w: 190, h: 130 } : { x: 30, y: 30, w: 260, h: 160 };
  const P0 = narrow ? { x: 250, y: 46, w: 150 } : { x: 440, y: 50, w: 220 };
  const pk = P0.w / PI4.size.w; // px per mm
  const P = { ...P0, h: PI4.size.h * pk };
  const usbC = { x: P.x + (PI4.parts.power.x + PI4.parts.power.w / 2) * pk, y: P.y + (PI4.parts.power.y + PI4.parts.power.h) * pk };
  const T = narrow ? { x: 10, y: 252, w: 400 } : { x: 30, y: 300, w: 640 };
  const history = SETUP_STEPS.slice(0, step + 1).flatMap((st) => st.lines);
  const termLines = history.slice(-5);
  const H = T.y + 5 * 20 + 26;
  const plug = { x: usbC.x, y: P.y + P.h + 62 };
  const cardAt = s.card === 'laptop' ? { x: L.x + L.w + 2, y: L.y + L.h - 44 } : { x: P.x - 16, y: P.y + P.h / 2 - 19 };
  const screen = { x: L.x + 10, y: L.y + 10, w: L.w - 20, h: L.h - 24 };
  const ledColor = powered ? '#3fd17a' : '#555';

  const clickPlug = () => setPulled(pulled === step ? null : step);

  return (
    <FigureFrame
      title="From a blank card to a login, and back to off"
      kind="animation"
      hint="Step through the set-up with Next or Play. At any step, click the power plug under the Pi to ask whether unplugging now is safe."
      caption="Everything happens from your laptop: Imager writes the card, SSH gives you the Pi's command line. The only safe moment to pull the power is after sudo poweroff has finished."
      illustrative={`the hostname mypi and the username you are examples; you choose your own in Imager. The status light is drawn as a label, not where the board's LEDs sit. ${boardCredits('pi4')}`}
      description={`Step ${step + 1} of ${SETUP_STEPS.length}, ${s.title}: ${s.caption} The card is in the ${s.card === 'laptop' ? 'laptop' : 'Pi'}. ${verdict ? `Plug pulled: ${verdict.text}` : ''}`}
      controls={<StepControls stepper={{ ...stepper, setStep: (n) => stepper.setStep(n) }} count={SETUP_STEPS.length} caption={`${step + 1}. ${s.title}: ${s.caption}`} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A laptop, a microSD card and a Raspberry Pi" style={{ userSelect: 'none' }}>
        {/* laptop */}
        <text x={L.x + L.w / 2} y={L.y - 10} textAnchor="middle" fontSize="13" fontWeight="700" fill={s.where === 'laptop' ? ui.accent : ui.ink}>your laptop</text>
        <rect x={L.x} y={L.y} width={L.w} height={L.h} rx="8" fill="#3a3a3e" stroke={s.where === 'laptop' ? ui.accent : 'none'} strokeWidth="3" />
        <path d={`M${L.x - 14},${L.y + L.h} h${L.w + 28} l-10,12 h${-(L.w + 8)}z`} fill="#8f949b" />
        {step <= 2 ? (
          <ImagerScreen {...screen} step={step} />
        ) : (
          <g>
            <rect {...screen} fill="#1b1410" />
            <text x={screen.x + 8} y={screen.y + 18} fontSize="11" fill="#9fe0a8" style={{ fontFamily: MONO }}>{step >= 4 ? 'ssh you@mypi.local' : 'waiting for mypi…'}</text>
            {step >= 4 && <text x={screen.x + 8} y={screen.y + 36} fontSize="11" fill="#fbeed6" style={{ fontFamily: MONO }}>connected</text>}
          </g>
        )}

        {/* network link */}
        {powered && (
          <g>
            <path d={`M${L.x + L.w + 26},${L.y + 40} L${P.x - 26},${P.y + 30}`} stroke={ui.blue} strokeWidth="2.5" strokeDasharray="6 6" />
            <text x={(L.x + L.w + P.x) / 2} y={(L.y + P.y) / 2 + 22} textAnchor="middle" fontSize="12" fill={ui.blue} fontWeight="700">{step >= 4 ? 'SSH over Wi-Fi' : 'Wi-Fi'}</text>
          </g>
        )}

        {/* the Pi */}
        <text x={P.x + P.w / 2} y={P.y - 12} textAnchor="middle" fontSize="13" fontWeight="700" fill={s.where === 'pi' ? ui.accent : ui.ink}>Raspberry Pi (mypi)</text>
        <BoardImage board={PI4} x={P.x} y={P.y} k={pk} />
        <rect x={P.x - 3} y={P.y - 3} width={P.w + 6} height={P.h + 6} rx="9" fill="none" stroke={s.where === 'pi' ? ui.accent : 'none'} strokeWidth="3" />
        <g transform={`translate(${P.x + 6} ${P.y + P.h * 0.62})`}>
          <rect width={narrow ? 104 : 128} height="20" rx="6" fill="#101010" opacity="0.78" />
          <circle cx="11" cy="10" r="5.5" fill={ledColor} stroke="#000" />
          <text x="21" y="14" fontSize="10.5" fill="#fff">{!powered ? 'off' : s.shutdown ? 'green: safe flashes' : 'running'}</text>
        </g>
        <Card {...cardAt} />

        {/* power cable and plug */}
        <path d={`M${usbC.x},${usbC.y} L${usbC.x},${plug.y - 14}`} stroke="#2b2b2e" strokeWidth="5" />
        <g
          role="button"
          tabIndex={0}
          aria-label={pulled === step ? 'Plug the power back in' : 'Pull out the power plug'}
          aria-pressed={pulled === step}
          onClick={clickPlug}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              clickPlug();
            }
          }}
          style={{ cursor: 'pointer' }}
          transform={`translate(${plug.x} ${plug.y + (pulled === step ? 14 : 0)})`}
        >
          <circle r="24" fill={ui.accent} opacity="0.18" />
          <rect x="-14" y="-14" width="28" height="26" rx="5" fill="#fffaf0" stroke={ui.accent} strokeWidth="2.5" />
          <path d="M-6,-14 v-6 M6,-14 v-6" stroke={ui.ink} strokeWidth="3" />
          <text x="22" y="5" fontSize="12.5" fontWeight="700" fill={ui.accent}>{pulled === step ? 'unplugged' : 'pull the plug?'}</text>
        </g>
        {!s.power && <text x={plug.x + 22} y={plug.y + 22} fontSize="11" fill={ui.ink2}>(not plugged in yet)</text>}

        {/* terminal */}
        <rect x={T.x} y={T.y} width={T.w} height={5 * 20 + 16} rx="8" fill="#1b1410" />
        {termLines.length === 0 && <text x={T.x + 12} y={T.y + 26} fontSize="12" fill="#8a7a68" style={{ fontFamily: MONO }}>terminal: nothing typed yet</text>}
        {termLines.map(([where, cmd], i) => {
          const last = i === termLines.length - 1;
          return (
            <text key={i} x={T.x + 12} y={T.y + 24 + i * 20} fontSize={narrow ? 12 : 13} style={{ fontFamily: MONO, whiteSpace: 'pre' }}>
              <tspan fill={where === 'pi' ? '#9fe0a8' : '#8fb4ff'}>{PROMPT[where]}</tspan>
              <tspan fill={last ? '#fff' : '#d8c8b0'} fontWeight={last ? 700 : 400}>{` ${cmd}`}</tspan>
            </text>
          );
        })}
      </svg>
      {verdict && (
        <div className={`fk-panel ${verdict.safe ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
          <p className="fk-panel__title">{verdict.safe ? 'Safe to unplug' : 'Not safe to unplug'}</p>
          <p>{verdict.text}</p>
        </div>
      )}
    </FigureFrame>
  );
}
