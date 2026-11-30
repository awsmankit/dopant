import { useRef } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { WIFI_STEPS, EXAMPLE_IP, EXAMPLE_READING } from './esp32Model.js';
import { clickable, HALO } from './clickable.js';

// Five messages between an ESP32, a router and a laptop, each tied to one line of the sketch.

const NAMES = { esp: 'ESP32', router: 'Wi-Fi router', laptop: 'Laptop browser' };

function Esp({ x, y, ip }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* the ESP32-DevKitC, antenna end to the right */}
      <BoardImage board={BOARD_ART.esp32} x={-34} y={-18} k={1.3} />
      {ip && (
        <text y="38" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ok} {...HALO}>{ip}</text>
      )}
    </g>
  );
}

function Router({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-32" y="-8" width="64" height="26" rx="6" fill="#4a4a50" />
      <line x1="-18" y1="-8" x2="-24" y2="-30" stroke="#4a4a50" strokeWidth="3" />
      <line x1="18" y1="-8" x2="24" y2="-30" stroke="#4a4a50" strokeWidth="3" />
      {[-18, -8, 2, 12].map((dx) => (
        <circle key={dx} cx={dx + 3} cy="5" r="2.2" fill="#7ee08a" />
      ))}
    </g>
  );
}

function Laptop({ x, y, page }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-44" y="-30" width="88" height="54" rx="4" fill="#2e1f14" />
      <rect x="-40" y="-26" width="80" height="44" rx="2" fill="#fffaf0" />
      <rect x="-40" y="-26" width="80" height="9" fill="#e6cfa4" />
      <text x="0" y="-19" textAnchor="middle" fontSize="6.5" fill={ui.ink2}>{EXAMPLE_IP}</text>
      {page && (
        <text x="0" y="2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={ui.ink}>
          <tspan x="0">Temperature:</tspan>
          <tspan x="0" dy="11">{EXAMPLE_READING} C</tspan>
        </text>
      )}
      <path d="M -54 24 h 108 l -6 6 h -96 z" fill="#4a4a50" />
    </g>
  );
}

export default function WifiJoinServe() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const n = WIFI_STEPS.length;
  const stepper = useStepper(n, { intervalMs: 2200 });
  const { step } = stepper;
  const s = WIFI_STEPS[step];
  const next = WIFI_STEPS[step + 1];

  const W = narrow ? 360 : 680;
  const X = narrow ? { esp: 52, router: 180, laptop: 300 } : { esp: 90, router: 340, laptop: 590 };
  const devY = 78;
  const laneY = 150;
  const codeTop = 196;
  const lineH = narrow ? 22 : 24;
  const H = codeTop + n * lineH + 14;

  const x1 = X[s.from];
  const x2 = X[s.to];
  const dir = Math.sign(x2 - x1);
  const via = (s.from === 'esp' && s.to === 'laptop') || (s.from === 'laptop' && s.to === 'esp');
  const glow = (id) => next && next.actor === id;
  const stepOn = () => stepper.next();

  const devices = [
    { id: 'esp', el: <Esp x={X.esp} y={devY} ip={step >= 2 ? EXAMPLE_IP : null} /> },
    { id: 'router', el: <Router x={X.router} y={devY} /> },
    { id: 'laptop', el: <Laptop x={X.laptop} y={devY} page={step >= 4} /> },
  ];

  return (
    <FigureFrame
      title="Join Wi-Fi, get an address, serve a page"
      kind="animation"
      hint="Click the glowing device to send the next message, or press Play."
      caption="Joining gives the ESP32 an address on your network; serving a page is answering a browser that asks for that address. Each message is one line of the sketch."
      illustrative={`the address 192.168.1.42 is an example; your router picks the real one. The password check and the address hand-out each take several radio messages, drawn here as one arrow. ${boardCredits('esp32')}`}
      description={`Step ${step + 1} of ${n}: ${s.caption} Code: ${s.code}`}
      controls={<StepControls stepper={stepper} count={n} caption={s.caption} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="ESP32, router and laptop exchanging messages">
        {/* radio links */}
        <line x1={X.esp} x2={X.laptop} y1={devY + 4} y2={devY + 4} stroke={ui.grid} strokeWidth="2" strokeDasharray="4 5" />
        {devices.map(({ id, el }) => (
          <g key={id} {...(glow(id) ? clickable(stepOn, `${NAMES[id]}: send the next message`) : {})}>
            {glow(id) && <circle cx={X[id]} cy={devY} r={narrow ? 46 : 54} fill={ui.accent} opacity="0.16" className="fk-drag__halo" />}
            {el}
            <text x={X[id]} y={devY - 44} textAnchor="middle" fontSize={narrow ? 12 : 13} fontWeight="700" fill={glow(id) ? ui.accent : ui.ink}>
              {NAMES[id]}
            </text>
          </g>
        ))}

        {/* the message of this step */}
        <g key={step}>
          <defs>
            <marker id="wjs-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={ui.accent} />
            </marker>
          </defs>
          <line x1={x1 + dir * 30} x2={x2 - dir * 36} y1={laneY} y2={laneY} stroke={ui.accent} strokeWidth="3" markerEnd="url(#wjs-arrow)" />
          {via && <circle cx={X.router} cy={laneY} r="4" fill={ui.accent} />}
          <text x={(x1 + x2) / 2} y={laneY - 10} textAnchor="middle" fontSize={narrow ? 11.5 : 13} fontWeight="700" fill={ui.ink} {...HALO}>
            {s.msg}
          </text>
          {via && (
            <text x={X.router} y={laneY + 18} textAnchor="middle" fontSize="11" fill={ui.ink2}>through the router</text>
          )}
        </g>

        {/* the sketch */}
        <rect x="8" y={codeTop - 8} width={W - 16} height={n * lineH + 12} rx="8" fill="#2b2b2e" />
        {WIFI_STEPS.map((w, i) => (
          <g key={i}>
            {i === step && <rect x="12" y={codeTop - 4 + i * lineH} width={W - 24} height={lineH - 2} rx="4" fill={ui.accent} opacity="0.85" />}
            <text x="20" y={codeTop + i * lineH + lineH / 2 + 1} fontSize={narrow ? 10.5 : 12} fontFamily="ui-monospace, Menlo, Consolas, monospace" fill={i === step ? '#fff' : i < step ? '#d9cbb3' : '#8d8578'}>
              {narrow ? w.short : w.code}
            </text>
          </g>
        ))}
      </svg>
    </FigureFrame>
  );
}
