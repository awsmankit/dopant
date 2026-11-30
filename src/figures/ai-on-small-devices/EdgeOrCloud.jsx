import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { useSvgDrag } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { fitScale } from '../kit/boards/place.js';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { placement } from './edgeAiModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, clamp } from './layout.js';

// A microphone, a small board and a cloud server joined by Wi-Fi. The learner drags the model onto
// the board or the server and cuts the Wi-Fi, and four checks show what running on the device buys.

const CHECKS = [
  ['works', 'Works with the Wi-Fi down'],
  ['dataStaysHome', 'Sound stays in the house'],
  ['noNetworkWait', 'No wait for a network reply'],
  ['radioMostlyOff', 'Radio can sleep (saves battery)'],
];

function Cloud({ x, y, s }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fffaf0" stroke={ui.ink2} strokeWidth={2 / s}>
      <ellipse cx="-34" cy="12" rx="34" ry="24" />
      <ellipse cx="30" cy="12" rx="36" ry="26" />
      <ellipse cx="-4" cy="-10" rx="38" ry="32" />
      <rect x="-60" y="4" width="120" height="30" stroke="none" />
    </g>
  );
}

const ESP = BOARD_ART.esp32;

export default function EdgeOrCloud() {
  const [svgRef, narrow] = useNarrow();
  const reduced = useReducedMotion();
  const [where, setWhere] = useState('device');
  const [online, setOnline] = useState(true);
  const [dragX, setDragX] = useState(null);

  const W = narrow ? 380 : 700;
  const fs = narrow ? 15 : 14;
  const midY = 100;
  const mic = { x: narrow ? 20 : 56 };
  const board = narrow ? { x: 44, w: 112 } : { x: 116, w: 190 };
  const cloud = { x: narrow ? 318 : 580, s: narrow ? 0.75 : 1.15 };
  const espK = fitScale(ESP, board.w * 0.86, 92);
  const espW = ESP.size.w * espK;
  const espAnt = (ESP.parts.antenna.x + ESP.parts.antenna.w - ESP.size.w) * espK;
  const link = { x1: board.x + board.w, x2: cloud.x - (narrow ? 56 : 76) };
  const homeX = { device: board.x + board.w / 2, cloud: cloud.x };
  const blockW = narrow ? 88 : 96;
  const checksY = 196;
  const H = narrow ? checksY + CHECKS.length * 30 + 8 : checksY + 2 * 32 + 10;

  const p = placement(where, online);
  const blockX = dragX ?? homeX[where];
  const sending = online && where === 'cloud';
  const answerOnly = online && where === 'device';

  const move = () => setWhere((w) => (w === 'device' ? 'cloud' : 'device'));
  const last = useRef(null);
  const drag = useSvgDrag(
    svgRef,
    ({ x }) => {
      last.current = clamp(x, homeX.device, homeX.cloud);
      setDragX(last.current);
    },
    () => {
      const x = last.current;
      last.current = null;
      setDragX(null);
      // A drag snaps to the nearer side; a plain click (no movement) moves the model across.
      if (x === null) move();
      else setWhere(x > (homeX.device + homeX.cloud) / 2 ? 'cloud' : 'device');
    },
  );

  return (
    <FigureFrame
      title="Where should the model run?"
      kind="interactive"
      hint="Drag the orange model block onto the board or onto the cloud server, then click the Wi-Fi link to cut it."
      caption="On the board, the model answers by itself: nothing has to travel, so it keeps working offline, keeps the sound private and lets the radio sleep. In the cloud, every clip has to be sent and nothing works without the network."
      illustrative={`no timings or energy figures are drawn, only which path the data takes. ${boardCredits('esp32')}`}
      description={`The model runs ${where === 'device' ? 'on the board' : 'on the cloud server'} and the Wi-Fi is ${online ? 'up' : 'cut'}. Over the link travels: ${p.sent}. ${CHECKS.map(([k, t]) => `${t}: ${p[k] ? 'yes' : 'no'}`).join('. ')}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A microphone, a board and a cloud server, with the model on one of them">
        {/* microphone */}
        <g transform={`translate(${mic.x} ${midY})`}>
          <rect x="-10" y="-30" width="20" height="36" rx="10" fill={ui.ink2} />
          <path d="M-15,-6 a15,15 0 0 0 30,0" fill="none" stroke={ui.ink2} strokeWidth="2.5" />
          <line x1="0" x2="0" y1="9" y2="22" stroke={ui.ink2} strokeWidth="2.5" />
          <text y="42" textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>mic</text>
        </g>
        <line x1={mic.x + 16} x2={board.x} y1={midY} y2={midY} stroke={ui.ink2} strokeWidth="2.5" />

        {/* board */}
        {/* an ESP32-DevKitC: a small board with its own Wi-Fi radio (antenna end on the right) */}
        <BoardImage board={ESP} x={board.x + (board.w - espW - espAnt) / 2} y={midY - (ESP.size.h * espK) / 2} k={espK} />
        <text x={board.x + board.w / 2} y={midY + 66} textAnchor="middle" fontSize={fs} fill={ui.ink} fontWeight="700">small board</text>

        {/* Wi-Fi link */}
        <SvgButton onClick={() => setOnline((o) => !o)} label={online ? 'Cut the Wi-Fi link' : 'Restore the Wi-Fi link'} pressed={!online}>
          <rect x={link.x1} y={midY - 26} width={link.x2 - link.x1} height={52} fill="transparent" />
          {online ? (
            <line x1={link.x1} x2={link.x2} y1={midY} y2={midY} stroke={ui.blue} strokeWidth="3" strokeDasharray="7 5" />
          ) : (
            <>
              <line x1={link.x1} x2={(link.x1 + link.x2) / 2 - 12} y1={midY} y2={midY} stroke={ui.ink2} strokeWidth="3" strokeDasharray="7 5" />
              <line x1={(link.x1 + link.x2) / 2 + 12} x2={link.x2} y1={midY} y2={midY} stroke={ui.ink2} strokeWidth="3" strokeDasharray="7 5" />
              <path d={`M${(link.x1 + link.x2) / 2 - 9},${midY - 9} l18,18 m0,-18 l-18,18`} stroke={ui.bad} strokeWidth="3.5" />
            </>
          )}
          <text x={(link.x1 + link.x2) / 2} y={midY + 30} textAnchor="middle" fontSize={fs - 1} fill={online ? ui.blue : ui.bad} fontWeight="700">
            {online ? (narrow ? 'Wi-Fi: click' : 'Wi-Fi (click to cut)') : 'Wi-Fi cut'}
          </text>
        </SvgButton>
        {sending && (
          <circle r="6" cy={midY} cx={reduced ? (link.x1 + link.x2) / 2 : link.x1} fill={ui.blue}>
            {!reduced && <animate attributeName="cx" from={link.x1} to={link.x2} dur="1.4s" repeatCount="indefinite" />}
          </circle>
        )}
        {answerOnly && <circle r="3.5" cy={midY} cx={(link.x1 + link.x2) / 2} fill={ui.ok} />}
        <text x={(link.x1 + link.x2) / 2 + (narrow ? 6 : 0)} y={midY - 34} textAnchor="middle" fontSize={narrow ? fs - 2 : fs - 1} fill={ui.ink2}>
          {narrow ? '' : 'sends: '}
          <tspan fontWeight="700" fill={sending ? ui.bad : ui.ok}>{sending ? 'every clip' : answerOnly ? 'only the answer' : 'nothing'}</tspan>
        </text>

        {/* cloud */}
        <Cloud x={cloud.x} y={midY - 6} s={cloud.s} />
        <text x={cloud.x} y={midY + 66} textAnchor="middle" fontSize={fs} fill={ui.ink} fontWeight="700">cloud server</text>
        {where === 'cloud' && !online && (
          <text x={(link.x1 + link.x2) / 2} y={midY + 52} textAnchor="middle" fontSize={fs - 1} fill={ui.bad} fontWeight="800">no answer</text>
        )}

        {/* the model, draggable between the two */}
        <g
          {...drag}
          role="button"
          tabIndex={0}
          aria-label={`The model, now ${where === 'device' ? 'on the board' : 'on the cloud server'}. Press Enter to move it.`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow')) {
              e.preventDefault();
              move();
            }
          }}
          transform={`translate(${blockX} ${midY - 4})`}
          className="fk-drag"
        >
          <rect x={-blockW / 2 - 8} y="-28" width={blockW + 16} height="56" fill="transparent" />
          <rect x={-blockW / 2} y="-18" width={blockW} height="36" rx="8" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          <text y="5" textAnchor="middle" fontSize={fs} fill="#fff" fontWeight="800">the model</text>
        </g>

        {/* checks */}
        {CHECKS.map(([k, t], i) => {
          const col = narrow ? 0 : i % 2;
          const row = narrow ? i : Math.floor(i / 2);
          const x = narrow ? 14 : 30 + col * 340;
          const y = checksY + row * (narrow ? 30 : 32);
          const ok = p[k];
          return (
            <g key={k} transform={`translate(${x} ${y})`}>
              <circle r="10" cx="10" cy="-5" fill={ok ? ui.ok : ui.bad} />
              <text x="10" y="0" textAnchor="middle" fontSize="13" fill="#fff" fontWeight="800">{ok ? '✓' : '✗'}</text>
              <text x="28" y="0" fontSize={fs} fill={ui.ink}>{t}</text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
