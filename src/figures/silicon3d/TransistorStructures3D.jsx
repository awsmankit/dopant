import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { Stage3D, Label3D, Draggable3D, useDamped } from '../kit/three.jsx';
import { ui } from '../kit/theme.js';
import { Slab, Dimension, CameraRig } from './parts3d.jsx';
import { SiStudio } from './realismSilicon.jsx';
import { siFinish } from './realismSiliconKit.js';
import { useNarrow } from './useNarrow.js';
import { FIN, SHEET, GATE_SIDES, finWeff, finsWidth, sheetWeff, stackWeff } from './deviceWidthModel.js';

// Scene units: 1 unit = 10 nm for the fin and sheet dimensions the chapter gives (fin 40 × 6 nm,
// sheets 20 × 5 nm). Pitches, spacings and gate length have no value in the chapter and are drawn at
// convenient sizes. Current flows along z (source at the back, drain at the front).
const U = 10; // nm per unit
const GZ = 1; // gate spans z −GZ..GZ
const ZB = 3.2; // device half-depth
const GAP = 0.05; // the highlighted channel faces sit in this gap between channel and gate
const LIFT_MAX = 5;
const TOUCHED = '#f0b323'; // colour for channel faces the gate touches
const STI = 'sti'; // trench-isolation oxide, glassy (realismSiliconKit.js)
const GHOST = { ...siFinish.siliconDoped, transparent: true, opacity: 0.2 }; // see-through drain
// Gold channel faces: an emissive accent over the real materials, so the lesson's colour stays readable.
const FACE = { color: '#e3a10f', metalness: 0, roughness: 0.4 };

const DEVICES = [
  { id: 'planar', cx: -8, name: 'Planar', short: 'Planar' },
  { id: 'finfet', cx: 0, name: 'FinFET', short: 'FinFET' },
  { id: 'gaa', cx: 8, name: 'Nanosheet (GAA)', short: 'GAA' },
];

const VIEWS_WIDE = {
  all: { position: [8, 13.6, 25.5], target: [0, 4.2, 0] },
  planar: { position: [-3, 10, 17], target: [-8, 3.4, 0] },
  finfet: { position: [6, 13, 23.5], target: [0, 5.2, 0] },
  gaa: { position: [14, 13, 23.5], target: [8, 5.2, 0] },
};
// Narrow screens get a taller stage, so pull the camera back to keep all three devices in view.
const VIEWS_NARROW = Object.fromEntries(
  Object.entries(VIEWS_WIDE).map(([k, v]) => [
    k,
    { target: v.target, position: v.position.map((p, i) => v.target[i] + (p - v.target[i]) * (k === 'all' ? 1.9 : 1.15)) },
  ]),
);


// ---- Geometry of each structure: channel boxes, the faces the gate touches, and the gate pieces. ----
const FIN_H = FIN.h / U; // 4
const FIN_W = FIN.w / U; // 0.6
const FIN_PITCH = 1.6; // drawn, not from the chapter
const STI_TOP = 2.0;
const SH_W = SHEET.w / U; // 2
const SH_T = SHEET.t / U; // 0.5
const SH_Y = [2.6, 3.9, 5.2]; // sheet bottoms; the spacing is drawn, not from the chapter

function facesAround([x0, y0], [x1, y1], sides) {
  // Thin slabs on the requested sides of a channel cross-section [x0..x1] × [y0..y1], within the gate.
  const f = [];
  if (sides.includes('top')) f.push({ min: [x0, y1, -GZ], max: [x1, y1 + GAP, GZ] });
  if (sides.includes('bottom')) f.push({ min: [x0, y0 - GAP, -GZ], max: [x1, y0, GZ] });
  if (sides.includes('left')) f.push({ min: [x0 - GAP, y0, -GZ], max: [x0, y1 + GAP, GZ] });
  if (sides.includes('right')) f.push({ min: [x1, y0, -GZ], max: [x1 + GAP, y1 + GAP, GZ] });
  return f;
}

function build(id, cx) {
  const g = (x0, y0, x1, y1) => ({ min: [cx + x0, y0, -GZ], max: [cx + x1, y1, GZ] });
  if (id === 'planar') {
    return {
      base: [
        { min: [cx - 3, 0, -ZB], max: [cx + 3, 2, ZB], mat: 'silicon', body: true },
        { min: [cx - 2.4, 1.4, -ZB - 0.004], max: [cx + 2.4, 2.004, -GZ], mat: 'siliconDoped' },
        { min: [cx - 2.4, 1.4, GZ], max: [cx + 2.4, 2.004, ZB + 0.004], mat: 'siliconDoped' },
      ],
      faces: facesAround([cx - 2.4, 0], [cx + 2.4, 2], ['top']),
      gate: [{ ...g(-2.6, 2 + GAP, 2.6, 2.15), mat: 'highK' }, { ...g(-2.6, 2.15, 2.6, 3.6), mat: 'gateMetal' }],
      gateTop: 3.6,
    };
  }
  if (id === 'finfet') {
    const xs = [-FIN_PITCH, 0, FIN_PITCH].map((d) => cx + d);
    const top = STI_TOP + FIN_H;
    const gate = [{ ...g(-2.6, top + GAP, 2.6, top + 1.3), mat: 'gateMetal' }];
    const edges = [cx - 2.6, ...xs.flatMap((x) => [x - FIN_W / 2 - GAP, x + FIN_W / 2 + GAP]), cx + 2.6];
    for (let i = 0; i < edges.length; i += 2) gate.push({ min: [edges[i], STI_TOP, -GZ], max: [edges[i + 1], top + GAP, GZ], mat: 'gateMetal' });
    return {
      base: [
        { min: [cx - 3, 0, -ZB], max: [cx + 3, 1.5, ZB], mat: 'silicon', body: true },
        { min: [cx - 3, 1.5, -ZB], max: [cx + 3, STI_TOP, ZB], mat: STI },
        ...xs.map((x) => ({ min: [x - FIN_W / 2, 1.5, -ZB], max: [x + FIN_W / 2, top, ZB + 0.05], mat: 'silicon' })),
        { min: [cx - 2.4, STI_TOP, -ZB], max: [cx + 2.4, top + 0.4, -GZ - 0.25], mat: 'siliconDoped' },
        { min: [cx - 2.4, STI_TOP, GZ + 0.25], max: [cx + 2.4, top + 0.4, ZB], mat: GHOST },
      ],
      faces: xs.flatMap((x) => facesAround([x - FIN_W / 2, STI_TOP], [x + FIN_W / 2, top], ['top', 'left', 'right'])),
      gate,
      gateTop: top + 1.3,
      xs,
    };
  }
  // gate-all-around nanosheets
  const top = SH_Y[2] + SH_T;
  const gate = [
    { ...g(-2.4, top + GAP, 2.4, top + 1.3), mat: 'gateMetal' },
    { ...g(-2.4, STI_TOP, -SH_W / 2 - GAP, top + GAP), mat: 'gateMetal' },
    { ...g(SH_W / 2 + GAP, STI_TOP, 2.4, top + GAP), mat: 'gateMetal' },
    { ...g(-SH_W / 2 - GAP, STI_TOP, SH_W / 2 + GAP, SH_Y[0] - GAP), mat: 'gateMetal' },
    { ...g(-SH_W / 2 - GAP, SH_Y[0] + SH_T + GAP, SH_W / 2 + GAP, SH_Y[1] - GAP), mat: 'gateMetal' },
    { ...g(-SH_W / 2 - GAP, SH_Y[1] + SH_T + GAP, SH_W / 2 + GAP, SH_Y[2] - GAP), mat: 'gateMetal' },
  ];
  return {
    base: [
      { min: [cx - 3, 0, -ZB], max: [cx + 3, 1.5, ZB], mat: 'silicon', body: true },
      { min: [cx - 3, 1.5, -ZB], max: [cx + 3, STI_TOP, ZB], mat: STI },
      ...SH_Y.map((y) => ({ min: [cx - SH_W / 2, y, -ZB + 0.6], max: [cx + SH_W / 2, y + SH_T, ZB + 0.05], mat: 'silicon' })),
      { min: [cx - 2.2, STI_TOP, -ZB], max: [cx + 2.2, top + 0.4, -GZ - 0.25], mat: 'siliconDoped' },
      { min: [cx - 2.2, STI_TOP, GZ + 0.25], max: [cx + 2.2, top + 0.4, ZB], mat: GHOST },
    ],
    faces: SH_Y.flatMap((y) => facesAround([cx - SH_W / 2, y], [cx + SH_W / 2, y + SH_T], ['top', 'bottom', 'left', 'right'])),
    gate,
    gateTop: top + 1.3,
  };
}

const GEOMETRY = Object.fromEntries(DEVICES.map((d) => [d.id, build(d.id, d.cx)]));

function Gate({ device, lift, setLift }) {
  const { gate, gateTop } = GEOMETRY[device.id];
  const group = useRef();
  const damped = useDamped(lift, 16);
  const start = useRef({ y: 0, lift: 0 });
  const [hover, setHover] = useState(false);
  useFrame(() => {
    if (group.current) group.current.position.y = damped.current;
  });
  return (
    <group ref={group}>
      <Draggable3D
        axis="y"
        onDragStart={(p) => {
          start.current = { y: p.y, lift };
        }}
        onDrag={(p) => setLift(Math.min(LIFT_MAX, Math.max(0, start.current.lift + p.y - start.current.y)))}
      >
        <group onPointerOver={() => setHover(true)} onPointerOut={() => setHover(false)}>
          {gate.map((b, i) => (
            <Slab key={i} {...b} emissive={ui.accent} emissiveIntensity={hover ? 0.12 : 0} />
          ))}
          {/* the grip: shows the gate can be grabbed */}
          <mesh position={[device.cx, gateTop + 0.32, 0]}>
            <boxGeometry args={[1.4, 0.36, 0.7]} />
            <meshStandardMaterial color={ui.accent} emissive={ui.accent} emissiveIntensity={hover ? 0.5 : 0.18} roughness={0.4} />
          </mesh>
          <mesh position={[device.cx, gateTop + 0.32, 0]}>
            <boxGeometry args={[1.9, 0.7, 1.1]} />
            <meshBasicMaterial color={ui.accent} transparent opacity={hover ? 0.3 : 0.14} depthWrite={false} />
          </mesh>
        </group>
      </Draggable3D>
    </group>
  );
}

function Device({ device, lift, setLift, selected, onSelect, compact }) {
  const geo = GEOMETRY[device.id];
  const [hover, setHover] = useState(false);
  const { cx } = device;
  const sides = GATE_SIDES[device.id];
  return (
    <group>
      {geo.base.map((b, i) => (
        <Slab
          key={i}
          {...b}
          highlight={b.body && (hover || selected)}
          onClick={b.body ? (e) => (e.stopPropagation(), onSelect(device.id)) : undefined}
          onPointerOver={b.body ? () => setHover(true) : undefined}
          onPointerOut={b.body ? () => setHover(false) : undefined}
        />
      ))}
      {geo.faces.map((f, i) => (
        <Slab key={`f${i}`} {...f} round={false} mat={FACE} emissive={TOUCHED} emissiveIntensity={0.3} />
      ))}
      <Gate device={device} lift={lift} setLift={setLift} />
      <Label3D position={[cx, -0.2, ZB + 0.9]} active={selected} onClick={() => onSelect(device.id)}>
        {compact ? `${device.short} · ${sides}` : `${device.name} · gate on ${sides} side${sides > 1 ? 's' : ''}`}
      </Label3D>
      {!compact && device.id === 'finfet' && (
        <>
          <Dimension from={[geo.xs[2] + 0.6, STI_TOP, ZB + 0.15]} to={[geo.xs[2] + 0.6, STI_TOP + FIN_H, ZB + 0.15]} tick={0.3} />
          <Label3D position={[geo.xs[2] + 1.35, STI_TOP + FIN_H / 2, ZB + 0.15]} tone="muted">H {FIN.h} nm</Label3D>
          <Label3D position={[geo.xs[1], STI_TOP + FIN_H + 0.75, ZB + 0.2]} tone="muted">W {FIN.w} nm</Label3D>
          <Dimension from={[geo.xs[0], 1.0, ZB + 0.1]} to={[geo.xs[1], 1.0, ZB + 0.1]} tick={0.3} />
          <Label3D position={[(geo.xs[0] + geo.xs[1]) / 2, 0.55, ZB + 0.1]} tone="muted">fin pitch</Label3D>
        </>
      )}
      {!compact && device.id === 'gaa' && (
        <>
          <Dimension from={[cx - SH_W / 2, SH_Y[2] + SH_T + 0.35, ZB + 0.2]} to={[cx + SH_W / 2, SH_Y[2] + SH_T + 0.35, ZB + 0.2]} tick={0.3} />
          <Label3D position={[cx, SH_Y[2] + SH_T + 0.85, ZB + 0.2]} tone="muted">{SHEET.w} × {SHEET.t} nm sheets</Label3D>
        </>
      )}
      {!compact && device.id === 'planar' && (
        <>
          <Label3D position={[cx + 1.6, 2.2, ZB - 0.2]} tone="muted">drain</Label3D>
        </>
      )}
    </group>
  );
}

function Scene({ lifts, setLift, focus, setFocus, views }) {
  const compact = useThree((s) => s.size.width) < 560;
  return (
    <group>
      <CameraRig preset={views[focus]} />
      {DEVICES.map((d) => (
        <Device key={d.id} device={d} lift={lifts[d.id]} setLift={(v) => setLift(d.id, v)} selected={focus === d.id} onSelect={setFocus} compact={compact} />
      ))}
    </group>
  );
}

const DETAIL = {
  planar: {
    width: 'drawn width (any value)',
    steps: 'continuous',
    text: 'The gate sits on the top surface only. At short channel lengths the drain reaches under it and the transistor leaks.',
  },
  finfet: {
    width: `${FIN.count} fins × ${finWeff()} nm = ${finsWidth(FIN.count)} nm`,
    steps: `whole fins of ${finWeff()} nm (2H + W)`,
    text: `The gate drapes over each fin's top and both sides. Width comes in whole fins: 170 nm of width needs 2 fins, which give ${finsWidth(2)} nm.`,
  },
  gaa: {
    width: `${SHEET.count} sheets × ${sheetWeff()} nm = ${stackWeff()} nm`,
    steps: 'sheet width can be drawn wider or narrower',
    text: `The gate fills the gaps between sheets, so it touches all four sides of each one: ${SHEET.count} × (2 × ${SHEET.w} + 2 × ${SHEET.t}) nm = ${stackWeff()} nm.`,
  },
};

export default function TransistorStructures3D() {
  const [lifts, setLifts] = useState({ planar: 0, finfet: 0, gaa: 0 });
  const [focus, setFocus] = useState('all');
  const setLift = (id, v) => setLifts((l) => ({ ...l, [id]: v }));
  const anyLifted = Object.values(lifts).some((v) => v > 0.5);
  const d = DETAIL[focus];
  const narrow = useNarrow();
  const views = narrow ? VIEWS_NARROW : VIEWS_WIDE;

  return (
    <FigureFrame
      title="Planar, FinFET and nanosheet: how far the gate wraps the channel"
      kind="3d"
      aspect={narrow ? '4 / 3' : '16 / 9'}
      hint="Drag a gate's orange grip upward to lift it off the channel and see which channel faces it was touching (gold). Click a transistor to zoom in."
      caption={`Gold marks the channel surface the gate touches: one face on a planar transistor, three on each fin, all four on each nanosheet. More gate contact means the drain has less influence, so the transistor turns off cleanly at short channel lengths. The cost is that width comes in whole fins (${finWeff()} nm each here) or whole sheets.`}
      illustrative={`fin ${FIN.h} × ${FIN.w} nm and sheet ${SHEET.w} × ${SHEET.t} nm are the chapter's invented example sizes; fin pitch, sheet spacing, gate length and the planar device are drawn at convenient sizes, and the gate dielectric is omitted. No foundry's dimensions. Surfaces are finished as the real materials: dark crystalline silicon, glassy trench oxide and a satin metal gate.`}
      description={`Three transistors side by side, current flowing from a source at the back to a see-through drain at the front. Planar: a flat channel with the gate on its top face only (1 side). FinFET: three vertical fins, ${FIN.h} nm tall and ${FIN.w} nm wide, with the gate over the top and both sides of each (3 sides, ${finWeff()} nm of width per fin, ${finsWidth(FIN.count)} nm for three fins). Nanosheet gate-all-around: three horizontal sheets ${SHEET.w} nm wide and ${SHEET.t} nm thick with gate material filling the gaps (4 sides, ${stackWeff()} nm). Each gate can be lifted to show the gold channel faces it touches. Gates lifted: ${DEVICES.filter((x) => lifts[x.id] > 0.5).map((x) => x.name).join(', ') || 'none'}.`}
      controls={
        <>
          {focus === 'all' ? (
            <>
              <Readout label="Planar: gate on" value="1 side" />
              <Readout label="FinFET: gate on" value="3 sides" />
              <Readout label="Nanosheet: gate on" value="4 sides" />
            </>
          ) : (
            <>
              <Readout label="Gate touches" value={`${GATE_SIDES[focus]} side${GATE_SIDES[focus] > 1 ? 's' : ''}`} />
              <Readout label="Effective width" value={d.width} />
              <Readout label="Width comes in" value={d.steps} />
            </>
          )}
          <Button onClick={() => setLifts(anyLifted ? { planar: 0, finfet: 0, gaa: 0 } : { planar: 4, finfet: 4, gaa: 4 })}>
            {anyLifted ? 'Lower all gates' : 'Lift all gates'}
          </Button>
          <Segmented
            label="Look at"
            value={focus}
            onChange={setFocus}
            options={[
              { value: 'all', label: 'All three' },
              { value: 'planar', label: 'Planar' },
              { value: 'finfet', label: 'FinFET' },
              { value: 'gaa', label: 'Nanosheet' },
            ]}
          />
          {d && <p style={{ flex: '1 1 100%', margin: 0, fontSize: '0.92rem', color: ui.ink2 }}>{d.text}</p>}
        </>
      }
    >
      <Stage3D key={narrow ? 'n' : 'w'} studio={<SiStudio span={13} shadowScale={30} />} camera={{ position: views.all.position, fov: 32 }} target={views.all.target} label="3D models of planar, FinFET and nanosheet transistors" minDistance={6} maxDistance={40}>
        <Scene lifts={lifts} setLift={setLift} focus={focus} setFocus={setFocus} views={views} />
      </Stage3D>
      <span style={{ position: 'absolute', left: 10, top: 8, font: '600 12px/1.3 var(--sans)', color: ui.ink2, pointerEvents: 'none' }}>
        <span style={{ color: TOUCHED }}>■</span> channel face the gate touches &nbsp; <span style={{ color: siFinish.gateMetal.color }}>■</span> gate
      </span>
    </FigureFrame>
  );
}
