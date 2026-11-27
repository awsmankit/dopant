import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { FRONT, BACK, totalFrontTracks, frontSignalTracks, frontPowerTracks, isPowerTrack, metalLayersOnPath } from './backsidePowerModel.js';

// 2D cross-section. The learner grabs the power bump and drags it from the front of the die to the
// back; the drawing switches between the two arrangements as the bump crosses the transistor layer.
const W = 650;
const H = 515;
const X0 = 72;
const X1 = 472;
const SPAN = X1 - X0;
const POWER = '#c4372a';
const POWER_DARK = '#8f2219';
const SILICON = '#7d8aa0';
const DIELECTRIC = '#f3e6cf';

// Front layer thicknesses in px, bottom to top (thicker going up), and their y positions.
const THICK = [9, 9, 9, 12, 12, 16, 20, 26];
const GAP = 9;
const DEV_TOP = 258; // top of the transistor layer
const DEV_BOT = 292;
const layerY = [];
{
  let y = DEV_TOP - GAP;
  THICK.forEach((t, i) => {
    layerY[i] = { top: y - t, bot: y };
    y -= t + GAP;
  });
}
const BACK_THICK = [12, 20, 28];
const backY = [];
{
  let y = 306 + GAP;
  BACK_THICK.forEach((t, i) => {
    backY[i] = { top: y, bot: y + t };
    y += t + GAP;
  });
}
const BUMP_FRONT_Y = 38;
const BUMP_BACK_Y = 428;
const MID_Y = (DEV_TOP + DEV_BOT) / 2;

const trackX = (n, i) => X0 + ((i + 0.5) * SPAN) / n;
const SRC_X = [trackX(10, 0), trackX(10, 9)]; // transistor contacts sit under the M0 rails

// Orthogonal path through a list of [x, y] points: horizontal inside a layer, vertical between layers.
function ortho(points) {
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [px] = points[i - 1];
    d += ` L${px},${y} L${x},${y}`;
  }
  return d;
}

function pathPoints(mode, side) {
  // side 0: VDD on the left stack, side 1: VSS on the right stack (mirror image).
  const pick = (n) => (side === 0 ? 0 : n - 1);
  const pts = [];
  if (mode === 'front') {
    pts.push([trackX(2, pick(2)), BUMP_FRONT_Y + 14]);
    for (let i = FRONT.length - 1; i >= 0; i--) pts.push([trackX(FRONT[i].tracks, pick(FRONT[i].tracks)), (layerY[i].top + layerY[i].bot) / 2]);
    pts.push([SRC_X[side], DEV_TOP + 14]);
  } else {
    pts.push([trackX(2, pick(2)), BUMP_BACK_Y - 14]);
    for (let i = BACK.length - 1; i >= 0; i--) pts.push([trackX(BACK[i].tracks, pick(BACK[i].tracks)), (backY[i].top + backY[i].bot) / 2]);
    pts.push([SRC_X[side], (backY[0].top + backY[0].bot) / 2]);
    pts.push([SRC_X[side], DEV_TOP + 14]);
  }
  return pts;
}

function Bump({ x, y, label, ghost = false }) {
  return (
    <g opacity={ghost ? 0.35 : 1}>
      <ellipse cx={x} cy={y} rx={22} ry={14} fill={ghost ? 'none' : '#c9ccd1'} stroke={ghost ? POWER : '#7e848c'} strokeWidth={ghost ? 2 : 1.5} strokeDasharray={ghost ? '5 4' : undefined} />
      {label && (
        <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={ghost ? POWER : ui.ink}>
          {label}
        </text>
      )}
    </g>
  );
}

function Transistors() {
  // Four simplified transistors: gate (purple) between two contacts.
  const xs = [0.2, 0.4, 0.6, 0.8].map((f) => X0 + f * SPAN);
  return (
    <g>
      <rect x={X0} y={DEV_TOP} width={SPAN} height={DEV_BOT - DEV_TOP} fill="#c6ccd6" />
      {xs.map((x) => (
        <g key={x}>
          <rect x={x - 7} y={DEV_TOP + 6} width={14} height={DEV_BOT - DEV_TOP - 6} fill="#7d6a8f" />
          <rect x={x - 26} y={DEV_TOP} width={8} height={DEV_BOT - DEV_TOP - 8} fill="#8f949b" />
          <rect x={x + 18} y={DEV_TOP} width={8} height={DEV_BOT - DEV_TOP - 8} fill="#8f949b" />
        </g>
      ))}
      {SRC_X.map((x) => (
        <rect key={x} x={x - 5} y={DEV_TOP} width={10} height={DEV_BOT - DEV_TOP - 8} fill="#8f949b" />
      ))}
    </g>
  );
}

export default function BacksidePowerCrossSection() {
  const svgRef = useRef(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setCompact(e.contentRect.width < 520));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [bumpY, setBumpY] = useState(BUMP_FRONT_Y);
  const [dragging, setDragging] = useState(false);
  const mode = bumpY > MID_Y ? 'back' : 'front';
  const back = mode === 'back';
  const setMode = (m) => setBumpY(m === 'back' ? BUMP_BACK_Y : BUMP_FRONT_Y);
  const restY = back ? BUMP_BACK_Y : BUMP_FRONT_Y;
  const total = totalFrontTracks();
  const signals = frontSignalTracks(mode);
  const freed = frontPowerTracks('front');
  const vddX = trackX(2, 0);
  const vssX = trackX(2, 1);

  return (
    <FigureFrame
      title="Power from the back frees the front for signals"
      kind="interactive"
      hint="Drag the VDD power bump from the top of the die, through the transistors, to the back."
      caption={`In a conventional chip, power and signals share the front metal stack: the red power wires take tracks on every layer, including the rails inside each standard cell, and the supply climbs down all of the layers to reach a transistor. Moving the power network to the back hands those tracks to signals and feeds each transistor through a short nano-TSV. The price: a thinned, bonded wafer, and the heat now leaves through the front stack. Intel claims up to 10 times lower worst-case dynamic voltage droop and up to 11 % block-level area compaction for PowerVia (company claims, design-dependent).`}
      illustrative="the layer names, track counts and thicknesses are invented to make the counts readable; real stacks have more layers, and wires on alternate layers run across the page rather than along it."
      description={`Vertical cross-section of a chip, power ${back ? 'delivered from the back' : 'delivered from the front (conventional)'}. Front metal layers M0 to M7 sit above the transistors, thicker going up. ${back ? `The power network is on the back: three back-side layers BM0 to BM2 under a thinned silicon layer, with nano-TSVs into the transistor contacts, bumps on the back and a bonded carrier wafer on top. All ${total} front tracks in the drawing carry signals, and the supply crosses 3 metal layers and a nano-TSV.` : `Power wires (red) take ${freed} of the ${total} front tracks drawn, including the VDD and VSS rails in M0 at the edges of the standard cell, leaving ${signals} for signals (blue). The supply comes from bumps on top and crosses all 8 metal layers and a contact to reach a transistor.`}`}
      controls={
        <>
          <Readout label="Power enters from" value={back ? 'back side' : 'front side'} />
          <Readout label="Front tracks for signals" value={`${signals} of ${total}`} tone={back ? 'good' : undefined} />
          <Readout label="Supply path to a transistor" value={back ? `${metalLayersOnPath('back')} layers + nano-TSV` : `${metalLayersOnPath('front')} layers + contact`} tone={back ? 'good' : undefined} />
          <Readout label="Cell power rails" value={back ? 'below the cell' : 'inside the cell (M0)'} />
          <Button onClick={() => setMode(back ? 'front' : 'back')}>{back ? 'Power from the front' : 'Power from the back'}</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 820, margin: '0 auto' }} viewBox={`0 0 ${compact ? X1 + 12 : W} ${H}`} role="group" aria-label="Cross-section of a chip's metal stack, transistors and silicon, with the power network on the front or the back">
        <defs>
          <marker id="bsp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={signal.current} />
          </marker>
        </defs>

        {/* dielectric around the front stack */}
        <rect x={X0} y={layerY[7].top - 6} width={SPAN} height={DEV_TOP - layerY[7].top + 6} fill={DIELECTRIC} stroke="#dcc8a6" />

        {/* front layers */}
        {FRONT.map((l, i) => {
          const { top, bot } = layerY[i];
          const pitch = SPAN / l.tracks;
          const w = Math.min(pitch * 0.55, 18 + i * 9);
          return (
            <g key={l.name}>
              <text x={X0 - 8} y={(top + bot) / 2 + 4} textAnchor="end" fontSize="13" fill={ui.ink2}>
                {l.name}
              </text>
              {Array.from({ length: l.tracks }, (_, t) => {
                const power = isPowerTrack(mode, l, t);
                const wasPower = isPowerTrack('front', l, t);
                const x = trackX(l.tracks, t);
                return (
                  <g key={t}>
                    {back && wasPower && <rect x={x - w / 2 - 3} y={top - 3} width={w + 6} height={bot - top + 6} rx={3} fill="none" stroke={ui.accent} strokeWidth="2" />}
                    <rect x={x - w / 2} y={top} width={w} height={bot - top} rx={1.5} fill={power ? POWER : ui.blue} opacity={power ? 1 : 0.85} />
                  </g>
                );
              })}
            </g>
          );
        })}

        <Transistors />
        <text x={X0 - 8} y={(DEV_TOP + DEV_BOT) / 2 + 4} textAnchor="end" fontSize="11" fill={ui.ink2}>
          transistors
        </text>

        {/* the standard cell: from its M0 rails down to the transistors */}
        <rect x={SRC_X[0] - 14} y={layerY[0].top - 5} width={SRC_X[1] - SRC_X[0] + 28} height={DEV_BOT - layerY[0].top + 5} fill="none" stroke={ui.ink} strokeWidth="1.3" strokeDasharray="6 4" />

        {/* silicon and what lies below it */}
        {back ? (
          <g>
            <rect x={X0} y={DEV_BOT} width={SPAN} height={306 - DEV_BOT} fill={SILICON} />
            <text x={X0 - 8} y={303} textAnchor="end" fontSize="13" fill={ui.ink2}>thin Si</text>
            <rect x={X0} y={306} width={SPAN} height={backY[2].bot + GAP - 306} fill={DIELECTRIC} stroke="#dcc8a6" />
            {BACK.map((l, i) => {
              const { top, bot } = backY[i];
              const w = Math.min((SPAN / l.tracks) * 0.6, 40 + i * 30);
              return (
                <g key={l.name}>
                  <text x={X0 - 8} y={(top + bot) / 2 + 4} textAnchor="end" fontSize="13" fill={ui.ink2}>
                    {l.name}
                  </text>
                  {Array.from({ length: l.tracks }, (_, t) => (
                    <rect key={t} x={trackX(l.tracks, t) - w / 2} y={top} width={w} height={bot - top} rx={1.5} fill={POWER} />
                  ))}
                </g>
              );
            })}
            {/* nano-TSVs through the thinned silicon into the transistor contacts */}
            {SRC_X.map((x) => (
              <rect key={x} x={x - 4} y={DEV_BOT - 8} width={8} height={backY[0].top - DEV_BOT + 8} fill={POWER_DARK} />
            ))}
            <text x={SRC_X[0] + 10} y={backY[0].top - 2} fontSize="11" fontWeight="700" fill={POWER_DARK}>nano-TSV</text>
            {/* carrier wafer bonded on top */}
            <rect x={X0} y={10} width={SPAN} height={layerY[7].top - 18} rx={3} fill="#b8c0cc" stroke="#8d97a6" />
            <text x={(X0 + X1) / 2} y={36} textAnchor="middle" fontSize="12" fill={ui.ink}>bonded carrier wafer</text>
            <Bump x={vssX} y={BUMP_BACK_Y} label="VSS" />
          </g>
        ) : (
          <g>
            <rect x={X0} y={DEV_BOT} width={SPAN} height={452 - DEV_BOT} fill={SILICON} />
            <text x={(X0 + X1) / 2} y={385} textAnchor="middle" fontSize="13" fill="#eef1f6">silicon substrate</text>
            <Bump x={vssX} y={BUMP_FRONT_Y} label="VSS" />
          </g>
        )}

        {/* supply paths */}
        {[0, 1].map((side) => (
          <path key={side} d={ortho(pathPoints(mode, side))} fill="none" stroke={signal.current} strokeWidth="3.5" strokeLinejoin="round" markerEnd="url(#bsp-arrow)" opacity="0.95" />
        ))}

        {/* right-hand notes */}
        <g fontSize="13" fill={ui.ink}>
          <text x={X1 + 14} y={layerY[7].top + 8} fontWeight="700">FRONT</text>
          <text x={X1 + 14} y={layerY[7].top + 24} fill={ui.ink2}>{back ? 'signals only' : 'signals + power'}</text>
          <text x={X1 + 14} y={layerY[0].bot - 2} fill={back ? ui.accent : POWER} fontWeight="700">{back ? 'rails gone:' : 'cell rails'}</text>
          <text x={X1 + 14} y={layerY[0].bot + 13} fill={ui.ink2}>{back ? 'M0 free for wiring' : 'take M0 tracks'}</text>
          <text x={X1 + 14} y={DEV_TOP + 30} fill={ui.ink2}>- - one standard cell</text>
          {back ? (
            <>
              <text x={X1 + 14} y={backY[0].top + 8} fontWeight="700">BACK</text>
              <text x={X1 + 14} y={backY[0].top + 24} fill={ui.ink2}>power only</text>
              <text x={X1 + 14} y={34} fill={ui.ink2}>heat leaves</text>
              <text x={X1 + 14} y={49} fill={ui.ink2}>this way ↑</text>
            </>
          ) : (
            <>
              <text x={X1 + 14} y={432} fill={ui.ink2}>heat leaves</text>
              <text x={X1 + 14} y={448} fill={ui.ink2}>this way ↓</text>
            </>
          )}
        </g>

        {/* legend */}
        <g fontSize="13" fill={ui.ink2} transform={`translate(${X0}, ${H - 34})`}>
          <rect x={0} y={-10} width={14} height={10} fill={POWER} />
          <text x={20} y={0}>power</text>
          <rect x={90} y={-10} width={14} height={10} fill={ui.blue} />
          <text x={110} y={0}>signal track</text>
          <line x1={225} x2={245} y1={-5} y2={-5} stroke={signal.current} strokeWidth="3.5" />
          <text x={251} y={0}>supply path</text>
          <rect x={0} y={9} width={16} height={12} rx={2} fill="none" stroke={ui.accent} strokeWidth="2" />
          <text x={22} y={20}>track freed by moving power to the back</text>
        </g>

        {/* drop target for the other side, shown while the bump sits on one side */}
        <Bump x={vddX} y={back ? BUMP_FRONT_Y : BUMP_BACK_Y} label={dragging ? 'drop' : ''} ghost />
        {!dragging && !back && (
          <text x={vddX + 30} y={BUMP_BACK_Y + 5} fontSize="14" fill="#fff" fontWeight="700">drag the VDD bump here</text>
        )}

        <DragHandle
          svgRef={svgRef}
          x={vddX}
          y={bumpY}
          axis="y"
          label="Power bump position"
          valueText={back ? 'power from the back side' : 'power from the front side'}
          onDrag={(p) => {
            setDragging(true);
            setBumpY(Math.min(BUMP_BACK_Y, Math.max(BUMP_FRONT_Y, p.y)));
          }}
          onDragEnd={() => {
            setDragging(false);
            setBumpY(restY);
          }}
          onStep={(dir) => setMode(dir < 0 ? 'back' : 'front')}
          hitRadius={26}
        >
          <ellipse rx={22} ry={14} fill={POWER} stroke="#fff" strokeWidth="2" />
          <ellipse rx={28} ry={19} fill="none" stroke={ui.accent} strokeWidth="2" opacity="0.5" className="fk-drag__halo" />
          <text y={4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">VDD</text>
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
