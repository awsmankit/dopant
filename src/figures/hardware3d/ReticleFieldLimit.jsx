import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { FIELD, GH100_MM2, HIGH_NA_FIELD, MASK, MASK_PLATE_MM, area, dieWithFieldAspect, exposures, fieldGrid, fieldShare } from './reticleModel.js';

// Where the reticle limit comes from. Left, to one scale: the mask and the 300 mm wafer tiled with
// exposure fields. Right, one field enlarged with a die the learner resizes by dragging its corner.
const fmt1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US');

export default function ReticleFieldLimit() {
  const [die, setDie] = useState(() => dieWithFieldAspect(GH100_MM2));
  const [highNa, setHighNa] = useState(false);
  const field = highNa ? HIGH_NA_FIELD : FIELD;
  const a = area(die);
  const nLow = exposures(die, FIELD);
  const nHigh = exposures(die, HIGH_NA_FIELD);
  const n = highNa ? nHigh : nLow;
  return (
    <FigureFrame
      title="The reticle limit: one exposure, one field"
      kind="interactive"
      hint="Drag the orange corner of the die. How big can it get before one exposure is not enough? Then switch on High-NA."
      caption="The scanner prints one 26 mm × 33 mm field (858 mm²) at a time, from a mask four times larger. A die must fit in one field or be stitched from several. High-NA EUV keeps the same mask but shrinks 8× in one direction, so its field is half as tall (429 mm²): an 814 mm² die that fits one ordinary field needs two High-NA exposures."
      illustrative="die, field, mask and wafer outlines are to scale. The gap between die and field edge stands for scribe lines and test structures; the tiling of fields on a real wafer is simplified."
      description={`Left, to one scale: a 152 mm mask plate holding a ${MASK.w} mm × ${MASK.h} mm pattern, reduced 4× to a ${FIELD.w} mm × ${FIELD.h} mm exposure field (858 mm²), tiled over a 300 mm wafer. Right: one field enlarged with a die of ${fmt1(die.w)} mm × ${fmt1(die.h)} mm = ${Math.round(a)} mm², ${Math.round(fieldShare(die) * 100)} % of the 858 mm² field. It needs ${nLow} exposure${nLow > 1 ? 's' : ''} on 0.33 NA EUV and ${nHigh} on High-NA EUV, whose field is ${HIGH_NA_FIELD.w} mm × ${HIGH_NA_FIELD.h} mm (429 mm²) because its optics reduce 4× in x and 8× in y from the same mask. The full GH100 die is 814 mm², 95 % of the field and 1.9 times the High-NA field.`}
      controls={
        <>
          <Readout label="Die" value={`${fmt1(die.w)} × ${fmt1(die.h)} mm`} />
          <Readout label="Die area" value={`${Math.round(a)} mm²`} />
          <Readout label="Share of the 858 mm² field" value={`${Math.round(fieldShare(die) * 100)} %`} />
          <Readout label="Exposures, 0.33 NA EUV" value={nLow === 1 ? '1' : `${nLow}, stitched`} tone={nLow > 1 ? 'bad' : 'good'} />
          <Readout label="Exposures, High-NA" value={nHigh === 1 ? '1' : `${nHigh}, stitched`} tone={nHigh > 1 ? 'bad' : 'good'} />
          <Toggle label="High-NA EUV field" checked={highNa} onChange={setHighNa} />
          <Button onClick={() => setDie(dieWithFieldAspect(GH100_MM2))}>814 mm² die</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', padding: '10px 12px', alignItems: 'flex-start', justifyContent: 'center' }}>
        <MaskAndWafer field={field} highNa={highNa} />
        <FieldZoom die={die} setDie={setDie} field={field} highNa={highNa} n={n} />
      </div>
    </FigureFrame>
  );
}

function MaskAndWafer({ field, highNa }) {
  const k = 1; // px per mm, mask and wafer to the same scale
  const W = 540;
  const H = 380;
  const plate = { x: 14, y: 70, s: MASK_PLATE_MM * k };
  const mask = { x: plate.x + (plate.s - MASK.w * k) / 2, y: plate.y + (plate.s - MASK.h * k) / 2 };
  const wc = { x: 380, y: 200, r: 150 * k };
  const fields = fieldGrid(field);
  const hi = fields.find((f) => f.x0 === 0 && f.y0 === 0) ?? fields[0];
  const fx = wc.x + hi.x0 * k;
  const fy = wc.y - (hi.y0 + field.h) * k;
  return (
    <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ flex: '1 1 340px', maxWidth: 620 }} role="img" aria-label="Mask and wafer to the same scale">
      <defs>
        <clipPath id="rfl-wafer">
          <circle cx={wc.x} cy={wc.y} r={wc.r} />
        </clipPath>
        <marker id="rfl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={ui.accent} />
        </marker>
      </defs>
      <text x={plate.x} y={22} fontSize="16" fontWeight="800" fill={ui.ink}>Mask (reticle)</text>
      <text x={plate.x} y={40} fontSize="14" fill={ui.ink2}>152 mm plate, pattern {MASK.w} × {MASK.h} mm</text>
      <rect x={plate.x} y={plate.y} width={plate.s} height={plate.s} fill="#dfe9f2" stroke={ui.ink} />
      <rect x={mask.x} y={mask.y} width={MASK.w * k} height={MASK.h * k} fill="#3a3f4a" stroke={ui.ink} />
      {/* a hint of pattern on the mask */}
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={mask.x + 10 + (i % 3) * 30} y={mask.y + 14 + Math.floor(i / 3) * 40} width={22} height={30} fill="#c9a24a" opacity="0.55" />
      ))}
      <text x={plate.x + plate.s / 2} y={plate.y + plate.s + 18} textAnchor="middle" fontSize="14" fill={ui.ink2}>{MASK.w} mm wide</text>

      <text x={wc.x - wc.r} y={22} fontSize="16" fontWeight="800" fill={ui.ink}>300 mm wafer, one field per exposure</text>
      <circle cx={wc.x} cy={wc.y} r={wc.r} fill="#c9d0db" stroke={ui.ink} strokeWidth="1.5" />
      <g clipPath="url(#rfl-wafer)">
        {fields.map((f, i) => (
          <rect key={i} x={wc.x + f.x0 * k} y={wc.y - (f.y0 + field.h) * k} width={field.w * k} height={field.h * k} fill={f.whole ? '#9fb3c8' : '#b7c2d0'} stroke="#fbeed6" strokeWidth="0.8" />
        ))}
      </g>
      <rect x={fx} y={fy} width={field.w * k} height={field.h * k} fill={ui.accent} stroke={ui.ink} strokeWidth="1.2" />
      <path d={`M${plate.x + plate.s + 6},${plate.y + plate.s / 2} C ${fx - 60},${plate.y + plate.s / 2} ${fx - 40},${fy + field.h / 2} ${fx - 3},${fy + field.h / 2}`} fill="none" stroke={ui.accent} strokeWidth="2.5" markerEnd="url(#rfl-arrow)" />
      <rect x={plate.x + plate.s + 4} y={plate.y + plate.s / 2 - 46} width={highNa ? 96 : 88} height={highNa ? 38 : 22} rx={6} fill={ui.paper} stroke={ui.accent} />
      <text x={plate.x + plate.s + 10} y={plate.y + plate.s / 2 - 30} fontSize="14" fontWeight="700" fill={ui.accent}>
        {highNa ? '4× in x,' : '4× smaller'}
      </text>
      {highNa && (
        <text x={plate.x + plate.s + 10} y={plate.y + plate.s / 2 - 14} fontSize="14" fontWeight="700" fill={ui.accent}>8× in y</text>
      )}
      <circle cx={wc.x} cy={wc.y + wc.r} r={5} fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
      <text x={wc.x} y={H - 6} textAnchor="middle" fontSize="14" fill={ui.ink2}>
        field {field.w} × {field.h} mm = {Math.round(area(field))} mm² {highNa ? '(High-NA)' : ''}
      </text>
    </svg>
  );
}

function FieldZoom({ die, setDie, field, highNa, n }) {
  const svgRef = useRef(null);
  const k = 6; // px per mm
  const W = 300;
  const H = 350;
  const cx = 150;
  const cy = 196;
  const fx = cx - (FIELD.w * k) / 2;
  const fy = cy - (FIELD.h * k) / 2;
  const clampW = (w) => Math.min(44, Math.max(4, w));
  const clampH = (h) => Math.min(48, Math.max(4, h));
  const dx = cx - (die.w * k) / 2;
  const dy = cy - (die.h * k) / 2;
  const fits = n === 1;
  // High-NA half field, centred like the full one (the mask is the same; the field is half as tall).
  const hfy = cy - (HIGH_NA_FIELD.h * k) / 2;
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ flex: '0 1 300px', maxWidth: 340, touchAction: 'none' }} role="group" aria-label="One exposure field, enlarged, with a resizable die">
      <text x={10} y={22} fontSize="14" fontWeight="800" fill={ui.ink}>One field, enlarged</text>
      <rect x={fx} y={highNa ? hfy : fy} width={FIELD.w * k} height={(highNa ? HIGH_NA_FIELD.h : FIELD.h) * k} fill="#f6e3c8" />
      <rect x={dx} y={dy} width={die.w * k} height={die.h * k} fill={fits ? '#6c7b92' : '#b50f27'} fillOpacity="0.72" stroke={ui.ink} strokeWidth="1.2" />
      {/* field outlines drawn over the die so the limit stays visible */}
      <rect x={fx} y={fy} width={FIELD.w * k} height={FIELD.h * k} fill="none" stroke={ui.ink} strokeWidth={highNa ? 1.2 : 2.2} strokeDasharray={highNa ? '5 4' : undefined} />
      <rect x={fx + 2} y={fy + 3} width={highNa ? 150 : 112} height={17} rx={8} fill={ui.paper} opacity="0.92" />
      <text x={fx + 8} y={fy + 15} fontSize="12" fontWeight="700" fill={ui.ink}>26 × 33 mm field{highNa ? ' (0.33 NA)' : ''}</text>
      {highNa && (
        <>
          <rect x={fx} y={hfy} width={HIGH_NA_FIELD.w * k} height={HIGH_NA_FIELD.h * k} fill="none" stroke={ui.accent} strokeWidth="2.5" />
          <text x={fx + FIELD.w * k + 4} y={hfy + 14} fontSize="12" fontWeight="700" fill={ui.accent}>High-NA</text>
          <text x={fx + FIELD.w * k + 4} y={hfy + 28} fontSize="12" fill={ui.accent}>26 × 16.5</text>
        </>
      )}
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" stroke="rgba(0,0,0,0.35)" strokeWidth="0.6">{Math.round(area(die))} mm²</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
        {fits ? 'fits one exposure' : `needs ${n} exposures`}
      </text>
      <DragHandle
        svgRef={svgRef}
        x={dx + die.w * k}
        y={dy + die.h * k}
        axis="xy"
        label="Die size"
        valueText={`${fmt1(die.w)} by ${fmt1(die.h)} millimetres, ${Math.round(area(die))} square millimetres, ${n} exposure${n > 1 ? 's' : ''}`}
        onDrag={(p) => setDie({ w: clampW((2 * (p.x - cx)) / k), h: clampH((2 * (p.y - cy)) / k) })}
        onStep={(dir, big) => {
          const f = 1 + dir * (big ? 0.1 : 0.02);
          setDie({ w: clampW(die.w * f), h: clampH(die.h * f) });
        }}
      />
      <text x={W - 10} y={22} textAnchor="end" fontSize="12" fill={ui.ink2}>{field === FIELD ? '0.33 NA' : 'High-NA'}</text>
    </svg>
  );
}
