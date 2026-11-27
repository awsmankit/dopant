import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { FIN, SHEET, TARGET_WIDTH, finWeff, finsNeeded, finsWidth, sheetWeff, stackWeff } from './deviceWidthModel.js';

// Schematic cross-sections drawn to one scale (S px per nm) for the dimensions the chapter gives: fins
// 6 nm wide and 40 nm tall, sheets 20 × 5 nm. Pitch, sheet spacing, gate length and the dielectric and
// work-function thicknesses have no value in the chapter; they are drawn at plausible sizes, unlabelled.
const W = 760;
const H = 452;
const S = 3.4; // px per nm
const YB = 352; // top of the isolation oxide / base of the channel
const STI = 10; // nm
const HK = 1.5; // high-k thickness, drawn
const WF = 3; // work-function metal, drawn
const CAP = 12; // gate metal above the channel, nm
const PITCH = 30; // fin pitch, drawn
const SPACE = 10; // sheet spacing, drawn
const LC = 200; // centre of the FinFET panel
const RC = 572; // centre of the nanosheet panel
const H_RANGE = [20, 60];
const SW_RANGE = [10, 40];

const C = {
  si: '#6c7b92',
  sti: '#dfe9f2',
  hk: '#9cc7b3',
  wf: '#c9a227',
  gate: '#7d6a8f',
  sd: '#8aa0c0',
  spacer: '#cfc8bd',
  dim: '#ffffff',
};

const LEGEND = [
  [C.si, 'silicon channel'],
  [C.hk, 'high-k'],
  [C.wf, 'work-function metal'],
  [C.gate, 'gate metal'],
];

const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
const px = (nm) => nm * S;

/** A rectangle given in nm about a panel origin (x from centre cx, y up from YB). */
function R({ cx, x0, x1, y0, y1, fill, stroke, ...rest }) {
  return <rect x={cx + px(x0)} y={YB - px(y1)} width={px(x1 - x0)} height={px(y1 - y0)} fill={fill} stroke={stroke} {...rest} />;
}

/** Gate stack around a channel rectangle: work-function metal then high-k, conformal. */
function Lined({ cx, x0, x1, y0, y1, sides = 'all' }) {
  const e = (d) => ({ x0: x0 - d, x1: x1 + d, y0: sides === 'all' ? y0 - d : y0, y1: y1 + d });
  return (
    <>
      <R cx={cx} {...e(HK + WF)} fill={C.wf} />
      <R cx={cx} {...e(HK)} fill={C.hk} />
      <R cx={cx} x0={x0} x1={x1} y0={y0} y1={y1} fill={C.si} />
    </>
  );
}

function DimV({ x, y0, y1, label, color = ui.ink, side = 'left' }) {
  return (
    <g stroke={color} fill={color} fontSize="12">
      <line x1={x} x2={x} y1={y0} y2={y1} strokeWidth="1.5" />
      <line x1={x - 5} x2={x + 5} y1={y0} y2={y0} strokeWidth="1.5" />
      <line x1={x - 5} x2={x + 5} y1={y1} y2={y1} strokeWidth="1.5" />
      <text
        x={side === 'left' ? x - 8 : side === 'right' ? x + 8 : x}
        y={side === 'top' ? Math.min(y0, y1) - 9 : (y0 + y1) / 2 + 4}
        textAnchor={side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'}
        stroke="none"
        fontWeight="700"
      >
        {label}
      </text>
    </g>
  );
}

function DimH({ y, x0, x1, label, color = ui.ink, above = true }) {
  return (
    <g stroke={color} fill={color} fontSize="12">
      <line x1={x0} x2={x1} y1={y} y2={y} strokeWidth="1.5" />
      <line x1={x0} x2={x0} y1={y - 5} y2={y + 5} strokeWidth="1.5" />
      <line x1={x1} x2={x1} y1={y - 5} y2={y + 5} strokeWidth="1.5" />
      <text x={(x0 + x1) / 2} y={above ? y - 8 : y + 16} textAnchor="middle" stroke="none" fontWeight="700">
        {label}
      </text>
    </g>
  );
}

function ScaleBar({ x, y }) {
  return (
    <g>
      <rect x={x} y={y} width={px(20)} height="5" fill={ui.ink} />
      <text x={x + px(20) / 2} y={y + 18} textAnchor="middle" fontSize="12" fill={ui.ink}>20 nm</text>
    </g>
  );
}

// ---------------- cut across the channel ----------------

function FinAcross({ h, svgRef, setH }) {
  const xs = [-PITCH, 0, PITCH];
  const half = PITCH + FIN.w / 2 + 12; // gate extends 12 nm past the outer fins
  const top = h + HK + WF + CAP;
  const finTopY = YB - px(h);
  return (
    <g>
      <R cx={LC} x0={-half} x1={half} y0={-STI - 9} y1={-STI} fill={C.si} />
      <R cx={LC} x0={-half} x1={half} y0={-STI} y1={0} fill={C.sti} />
      {xs.map((x) => (
        <R key={x} cx={LC} x0={x - FIN.w / 2} x1={x + FIN.w / 2} y0={-STI} y1={0} fill={C.si} />
      ))}
      <R cx={LC} x0={-half} x1={half} y0={0} y1={top} fill={C.gate} />
      <R cx={LC} x0={-half} x1={half} y0={0} y1={HK + WF} fill={C.wf} />
      <R cx={LC} x0={-half} x1={half} y0={0} y1={HK} fill={C.hk} />
      {xs.map((x) => (
        <Lined key={x} cx={LC} x0={x - FIN.w / 2} x1={x + FIN.w / 2} y0={0} y1={h} sides="top" />
      ))}
      {/* dimensions: H on the left, W above the middle fin, pitch in the substrate */}
      <line x1={LC + px(-half) - 18} x2={LC + px(-PITCH - FIN.w / 2)} y1={finTopY} y2={finTopY} stroke={ui.ink2} strokeDasharray="3 3" />
      <DimV x={LC + px(-half) - 12} y0={YB} y1={finTopY} label={`H ${h} nm`} side="top" />
      <DimH y={finTopY - px(HK + WF) - 10} x0={LC - px(FIN.w / 2)} x1={LC + px(FIN.w / 2)} label={`W ${FIN.w} nm`} color={C.dim} />
      <DimH y={YB + px(STI) + 24} x0={LC + px(-PITCH)} x1={LC} label="fin pitch" color={C.dim} />
      {setH && (
        <DragHandle
          svgRef={svgRef}
          x={LC + px(PITCH)}
          y={finTopY}
          axis="y"
          label="Fin height"
          valueText={`${h} nanometres, ${finWeff(h)} nanometres of width per fin`}
          onDrag={(p) => setH(Math.round(clamp((YB - p.y) / S, H_RANGE)))}
          onStep={(d, big) => setH(clamp(h + d * (big ? 5 : 1), H_RANGE))}
        />
      )}
    </g>
  );
}

function SheetsAcross({ w, svgRef, setW }) {
  const bottoms = [0, 1, 2].map((i) => SPACE + i * (SHEET.t + SPACE));
  const top = bottoms[2] + SHEET.t + HK + WF + CAP;
  const half = w / 2 + 14;
  const topSheetY = YB - px(bottoms[2] + SHEET.t);
  const rightEdgeX = RC + px(w / 2);
  return (
    <g>
      <R cx={RC} x0={-half} x1={half} y0={-STI - 9} y1={-STI} fill={C.si} />
      <R cx={RC} x0={-half} x1={half} y0={-STI} y1={0} fill={C.sti} />
      <R cx={RC} x0={-w / 2} x1={w / 2} y0={-STI} y1={0} fill={C.si} />
      <R cx={RC} x0={-half} x1={half} y0={0} y1={top} fill={C.gate} />
      <R cx={RC} x0={-half} x1={half} y0={0} y1={HK + WF} fill={C.wf} />
      <R cx={RC} x0={-half} x1={half} y0={0} y1={HK} fill={C.hk} />
      {bottoms.map((b) => (
        <Lined key={b} cx={RC} x0={-w / 2} x1={w / 2} y0={b} y1={b + SHEET.t} />
      ))}
      <DimH y={topSheetY - px(HK + WF) - 10} x0={RC - px(w / 2)} x1={rightEdgeX} label={`${w} nm`} color={C.dim} />
      {/* thickness and spacing, outside the gate on the right */}
      <line x1={rightEdgeX} x2={RC + px(half) + 18} y1={topSheetY} y2={topSheetY} stroke={ui.ink2} strokeDasharray="3 3" />
      <line x1={rightEdgeX} x2={RC + px(half) + 18} y1={topSheetY + px(SHEET.t)} y2={topSheetY + px(SHEET.t)} stroke={ui.ink2} strokeDasharray="3 3" />
      <line x1={rightEdgeX} x2={RC + px(half) + 18} y1={YB - px(bottoms[1] + SHEET.t)} y2={YB - px(bottoms[1] + SHEET.t)} stroke={ui.ink2} strokeDasharray="3 3" />
      <DimV x={RC + px(half) + 12} y0={topSheetY} y1={topSheetY + px(SHEET.t)} label={`t ${SHEET.t} nm`} side="right" />
      <DimV x={RC + px(half) + 12} y0={topSheetY + px(SHEET.t)} y1={YB - px(bottoms[1] + SHEET.t)} label="spacing" side="right" />
      {setW && (
        <DragHandle
          svgRef={svgRef}
          x={rightEdgeX}
          y={topSheetY + px(SHEET.t) / 2}
          axis="x"
          label="Sheet width"
          valueText={`${w} nanometres, ${stackWeff(SHEET.count, w)} nanometres of width for three sheets`}
          onDrag={(p) => setW(Math.round(clamp((2 * (p.x - RC)) / S, SW_RANGE)))}
          onStep={(d, big) => setW(clamp(w + d * (big ? 5 : 1), SW_RANGE))}
        />
      )}
    </g>
  );
}

// ---------------- cut along the channel ----------------

const LG = 18; // gate length, drawn
const SP = 6; // spacer, drawn

function FinAlong({ h }) {
  const half = 36;
  const sdIn = LG / 2 + SP;
  const top = h + HK + WF + CAP;
  return (
    <g>
      <R cx={LC} x0={-half} x1={half} y0={-STI - 9} y1={0} fill={C.si} />
      <R cx={LC} x0={-half} x1={half} y0={0} y1={h} fill={C.si} />
      {[-1, 1].map((s) => (
        <g key={s}>
          <R cx={LC} x0={s < 0 ? -half : sdIn} x1={s < 0 ? -sdIn : half} y0={4} y1={h + 6} fill={C.sd} />
          <R cx={LC} x0={s < 0 ? -sdIn : LG / 2} x1={s < 0 ? -LG / 2 : sdIn} y0={h} y1={top} fill={C.spacer} />
        </g>
      ))}
      <R cx={LC} x0={-LG / 2} x1={LG / 2} y0={h} y1={top} fill={C.gate} />
      <R cx={LC} x0={-LG / 2} x1={LG / 2} y0={h} y1={h + HK + WF} fill={C.wf} />
      <R cx={LC} x0={-LG / 2} x1={LG / 2} y0={h} y1={h + HK} fill={C.hk} />
      <text x={LC + px(-half + 12)} y={YB - px(h + 6) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">source</text>
      <text x={LC + px(half - 12)} y={YB - px(h + 6) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">drain</text>
      <text x={LC} y={YB - px(top) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">gate</text>
      <text x={LC} y={YB - px(h / 2) + 4} fontSize="12" fontWeight="700" fill={C.dim} textAnchor="middle">one fin, seen lengthwise</text>
      <DimV x={LC + px(-half) - 12} y0={YB} y1={YB - px(h)} label={`H ${h} nm`} />
    </g>
  );
}

function SheetsAlong() {
  const half = 36;
  const bottoms = [0, 1, 2].map((i) => SPACE + i * (SHEET.t + SPACE));
  const sdIn = LG / 2 + SP;
  const stackTop = bottoms[2] + SHEET.t;
  const top = stackTop + HK + WF + CAP;
  // gate segments: under each sheet and above the top one
  const gaps = [[0, bottoms[0]], [bottoms[0] + SHEET.t, bottoms[1]], [bottoms[1] + SHEET.t, bottoms[2]], [stackTop, top]];
  return (
    <g>
      <R cx={RC} x0={-half} x1={half} y0={-STI - 9} y1={0} fill={C.si} />
      {gaps.map(([a, b], i) => (
        <g key={i}>
          <R cx={RC} x0={-sdIn} x1={sdIn} y0={a} y1={b} fill={C.spacer} />
          <R cx={RC} x0={-LG / 2} x1={LG / 2} y0={a} y1={b} fill={C.wf} />
          <R cx={RC} x0={-LG / 2 + WF} x1={LG / 2 - WF} y0={a + (i === 0 ? 0 : HK + WF)} y1={b - (i === 3 ? 0 : HK + WF)} fill={C.gate} />
        </g>
      ))}
      {bottoms.map((b) => (
        <g key={b}>
          <R cx={RC} x0={-sdIn} x1={sdIn} y0={b - HK} y1={b + SHEET.t + HK} fill={C.hk} />
          <R cx={RC} x0={-half} x1={half} y0={b} y1={b + SHEET.t} fill={C.si} />
        </g>
      ))}
      {[-1, 1].map((s) => (
        <R key={s} cx={RC} x0={s < 0 ? -half : sdIn} x1={s < 0 ? -sdIn : half} y0={0} y1={stackTop + 6} fill={C.sd} />
      ))}
      <text x={RC + px(-half + 12)} y={YB - px(stackTop + 6) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">source</text>
      <text x={RC + px(half - 12)} y={YB - px(stackTop + 6) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">drain</text>
      <text x={RC} y={YB - px(top) - 8} fontSize="12" fontWeight="700" fill={ui.ink} textAnchor="middle">gate (also between the sheets)</text>
      <DimV x={RC + px(half) + 12} y0={YB - px(stackTop)} y1={YB - px(bottoms[2])} label={`${SHEET.t} nm`} side="right" />
    </g>
  );
}

// ---------------- the cut-direction inset ----------------

function CutInset({ cut, onToggle, x = 356, y = 40 }) {
  const w = 96;
  const h = 84;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`Top view. Current cut: ${cut === 'across' ? 'across the channel' : 'along the channel'}. Press to switch.`}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      }}
      style={{ cursor: 'pointer' }}
      className="fk-drag"
    >
      <rect x={x} y={y} width={w} height={h} rx="6" fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={x + 10} y={y + 22 + i * 14} width={w - 20} height="5" fill={C.si} />
      ))}
      <rect x={x + w / 2 - 7} y={y + 12} width="14" height={h - 30} fill={C.gate} opacity="0.85" />
      {cut === 'across' ? (
        <line x1={x + w / 2} x2={x + w / 2} y1={y + 6} y2={y + h - 14} stroke={ui.accent} strokeWidth="2.5" strokeDasharray="5 3" />
      ) : (
        <line x1={x + 6} x2={x + w - 6} y1={y + 38.5} y2={y + 38.5} stroke={ui.accent} strokeWidth="2.5" strokeDasharray="5 3" />
      )}
      <text x={x + w / 2} y={y + h - 3} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>current flows →</text>
      <text x={x + w / 2} y={y - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.accent}>
        cut {cut} ↻
      </text>
    </g>
  );
}

export default function FinNanosheetCrossSections() {
  const [h, setH] = useState(FIN.h);
  const [w, setW] = useState(SHEET.w);
  const [cut, setCut] = useState('across');
  const svgRef = useRef(null);
  const perFin = finWeff(h);
  const fins = finsNeeded(TARGET_WIDTH, perFin);
  const stack = stackWeff(SHEET.count, w);
  const across = cut === 'across';
  // Phones get the two sections stacked, with the top view and legend underneath.
  const narrow = useNarrow();
  const vw = narrow ? 400 : W;
  const vh = narrow ? 2 * H + 110 : H;

  return (
    <FigureFrame
      title="Reading FinFET and nanosheet cross-sections"
      kind="interactive"
      hint="Drag the orange dot on the right-hand fin to change the fin height, or the dot on the top sheet's edge to change the sheet width. Click the small top view to switch the cut."
      caption={`Cut across the channel to read a FinFET's fin height, width and pitch, or a nanosheet's sheet count, width and thickness. A taller fin gives more width per fin (2H + W), but a transistor still gets whole fins: 170 nm needs ${fins} fin${fins > 1 ? 's' : ''} at this height. A sheet's width can be drawn to any value, so the nanosheet's width changes smoothly.`}
      illustrative={`fin ${FIN.h} × ${FIN.w} nm and sheet ${SHEET.w} × ${SHEET.t} nm are the chapter's invented example sizes; pitch, sheet spacing, gate length and the dielectric and metal liners are drawn at plausible sizes with no values attached. Not any foundry's process.`}
      description={`Two schematic cross-sections at the same scale, with 20 nm scale bars. ${
        across
          ? `Cut across the channel. Left: three FinFET fins, ${FIN.w} nm wide and ${h} nm tall, each wrapped on top and both sides by a thin high-k layer, a work-function metal and the gate metal. Each fin gives 2H + W = ${perFin} nm of width, so a transistor needing ${TARGET_WIDTH} nm uses ${fins} fins (${finsWidth(fins, perFin)} nm). Right: three nanosheets, ${w} nm wide and ${SHEET.t} nm thick, each wrapped on all four sides; each gives ${sheetWeff(w)} nm, ${stack} nm for the stack.`
          : `Cut along the channel. Left: one fin seen lengthwise, ${h} nm tall, with source and drain at the ends and the gate on top between spacers; the fin width cannot be read in this cut. Right: three sheets running from source to drain with gate metal above each and in the gaps between them; the sheet width points into the page and cannot be read.`
      }`}
      controls={
        <>
          <Readout label="Fin height H" value={`${h} nm`} />
          <Readout label="Width per fin, 2H + W" value={`${perFin} nm`} />
          <Readout label={`Fins for ${TARGET_WIDTH} nm`} value={`${fins} → ${finsWidth(fins, perFin)} nm`} />
          <Readout label="Sheet width" value={`${w} nm`} />
          <Readout label="3 sheets, 3 × (2w + 2t)" value={`${stack} nm`} />
          <Segmented
            label="Cut"
            value={cut}
            onChange={setCut}
            options={[
              { value: 'across', label: 'Across the channel' },
              { value: 'along', label: 'Along the channel' },
            ]}
          />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${vw} ${vh}`} role="group" aria-label="Schematic cross-sections of a FinFET and a nanosheet transistor">
        <g>
          <text x={LC} y={22} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>FinFET, 3 fins</text>
          {across ? <FinAcross h={h} svgRef={svgRef} setH={setH} /> : <FinAlong h={h} />}
          {!across && (
            <text x={LC} y={44} textAnchor="middle" fontSize="12.5" fill={ui.bad} fontWeight="700">Fin width points into the page here</text>
          )}
          <ScaleBar x={24} y={H - 26} />
        </g>
        <g transform={narrow ? `translate(${LC - RC} ${H - 6})` : undefined}>
          <text x={RC} y={22} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>Nanosheet (GAA), 3 sheets</text>
          {across ? <SheetsAcross w={w} svgRef={svgRef} setW={setW} /> : <SheetsAlong />}
          {!across && (
            <text x={RC} y={44} textAnchor="middle" fontSize="12.5" fill={ui.bad} fontWeight="700">Sheet width points into the page here</text>
          )}
          <ScaleBar x={narrow ? RC - 176 : W - 24 - px(20)} y={H - 26} />
        </g>
        <CutInset cut={cut} onToggle={() => setCut(across ? 'along' : 'across')} {...(narrow ? { x: 290, y: 2 * H - 6 + 18 } : {})} />
        <g fontSize="11.5" fill={ui.ink2}>
          {LEGEND.map(([c, t], i) => (
            <g key={t} transform={narrow ? `translate(24 ${2 * H + 22 + i * 20})` : `translate(${190 + i * 100 + (i > 2 ? 30 : 0)} ${H - 12})`}>
              <rect x="0" y="-9" width="10" height="10" fill={c} />
              <text x="14" y="0">{t}</text>
            </g>
          ))}
        </g>
      </svg>
    </FigureFrame>
  );
}
