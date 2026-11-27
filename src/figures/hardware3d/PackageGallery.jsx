import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { Stage3D, Label3D } from '../kit/three.jsx';
import { ui, materials as mat } from '../kit/theme.js';
import { CameraRig, GridInstances, PartList, ButtonRow, DetailCard, ControlPanel } from './sceneKit.jsx';
import { useDriver, useCanvasTexture, useNarrow, setCursor, rowStyle } from './sceneHooks.js';
import { PACKAGES, IN, dualRowPins, quadPins, bgaBalls } from './packageGalleryModel.js';

// Seven common packages on a 5 mm grid, all at the same scale. Drag a package up or down to turn it
// over; click one to look closer. Shapes are simplified; sizes are typical, not any maker's drawing.

const S = 0.25; // scene units per millimetre
const MAT = { w: 80, d: 45 }; // mm
const OFFSET_X = -6; // mm, centres the layout on the mat
const AT = {
  dip28: [-14, -12],
  to92: [17, -12],
  do35: [31, -12],
  soic8: [-24, 9],
  tqfp32: [-9, 9],
  qfn32: [5, 9],
  bga: [19, 9],
};
const CENTRE_Y = { dip28: 4.5, to92: 7, do35: 0.95, soic8: 0.8, tqfp32: 0.7, qfn32: 0.5, bga: 0.8 }; // flip pivots (mm)
const LABEL_Y = { dip28: 9, to92: 15, do35: 4, soic8: 4, tqfp32: 4.5, qfn32: 4, bga: 4.5 };

const PLASTIC = { ...mat.plastic, color: '#262629' };
const LEAD = { color: '#cfd2d6', metalness: 0.85, roughness: 0.3 };
const PIN1 = { color: ui.accent, metalness: 0.3, roughness: 0.4, emissive: ui.accent, emissiveIntensity: 0.25 };
const TIN = { color: '#d7d9dc', metalness: 0.9, roughness: 0.28 };

const TARGET = [0, 0, -0.2];
const OVERVIEW = { position: [0, 19, 20.5], target: TARGET };
const FOCUS_OFFSET = { dip28: [2.4, 8.5, 11.5], to92: [2.2, 4.6, 6.8], do35: [2.2, 4.4, 6.4], soic8: [1.8, 4.2, 5.6], tqfp32: [2.2, 5.0, 6.6], qfn32: [1.8, 4.2, 5.6], bga: [2.2, 5.0, 6.6] };
const worldOf = (id) => [(AT[id][0] + OFFSET_X) * S, CENTRE_Y[id] * S, AT[id][1] * S];
const focusView = (id) => {
  const c = worldOf(id);
  const o = FOCUS_OFFSET[id];
  return { position: [c[0] + o[0], c[1] + o[1], c[2] + o[2]], target: c };
};

// ---------- reusable bits (all in mm) ----------

function Box({ size, at, m }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial {...m} />
    </mesh>
  );
}

/** A gull-wing lead leaving a body edge at distance `edge` from the centre, in direction (dx, dz). */
function GullWing({ x, z, dx, dz, edge, reach, y, w, m }) {
  const t = 0.18;
  const seg = (from, to, yy, h) => {
    const mid = (from + to) / 2;
    const len = Math.abs(to - from);
    const pos = [x + dx * mid, yy, z + dz * mid];
    const size = dx !== 0 ? [len, h, w] : [w, h, len];
    return <Box size={size} at={pos} m={m} />;
  };
  const bend = edge + reach * 0.35;
  return (
    <>
      {seg(edge - 0.1, bend, y, t)}
      <Box size={[dx !== 0 ? t : w, y, dx !== 0 ? w : t]} at={[x + dx * bend, y / 2, z + dz * bend]} m={m} />
      {seg(bend, edge + reach, t / 2, t)}
    </>
  );
}

/** The counter-clockwise numbering path, drawn over the top of a package, with an arrowhead and a "1". */
function NumberingArrow({ pins, y, shrink = 0.62, stride = 1 }) {
  const pts = useMemo(() => {
    const list = pins.filter((_, i) => i % stride === 0 || i === pins.length - 1);
    return list.map((p) => [p.x * shrink, y, p.z * shrink]);
  }, [pins, y, shrink, stride]);
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const q = useMemo(() => {
    const dir = new THREE.Vector3(tip[0] - prev[0], 0, tip[2] - prev[2]).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }, [tip, prev]);
  const first = pins[0];
  return (
    <>
      <Line points={pts} color={ui.accent} lineWidth={3} />
      <mesh position={tip} quaternion={q}>
        <coneGeometry args={[0.35, 0.9, 12]} />
        <meshBasicMaterial color={ui.accent} />
      </mesh>
      <mesh position={[first.x * shrink, y, first.z * shrink]}>
        <sphereGeometry args={[0.3, 12, 8]} />
        <meshBasicMaterial color={ui.accent} />
      </mesh>
    </>
  );
}

// ---------- packages ----------

function Dip28({ arrows }) {
  const pins = useMemo(() => dualRowPins(28, 0.1 * IN, 0.3 * IN), []);
  const L = 35.6;
  const W = 6.6;
  const y0 = 3.6;
  const H = 3.3;
  const rowZ = (0.3 * IN) / 2;
  return (
    <>
      <Box size={[L, H, W]} at={[0, y0 + H / 2, 0]} m={PLASTIC} />
      <mesh position={[-L / 2, y0 + H - 0.14, 0]}>
        <cylinderGeometry args={[1.0, 1.0, 0.3, 24]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.9} />
      </mesh>
      <mesh position={[-L / 2 + 2.2, y0 + H + 0.005, 1.7]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.6, 20]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.9} />
      </mesh>
      {pins.map((p) => {
        const s = p.side === 'near' ? 1 : -1;
        const m = p.n === 1 ? PIN1 : LEAD;
        return (
          <group key={p.n}>
            <Box size={[1.5, 0.3, rowZ - W / 2 + 0.3]} at={[p.x, y0 + 0.9, s * ((rowZ + W / 2) / 2)]} m={m} />
            <Box size={[0.5, y0 + 0.9, 0.26]} at={[p.x, (y0 + 0.9) / 2, s * rowZ]} m={m} />
          </group>
        );
      })}
      {arrows && <NumberingArrow pins={pins} y={y0 + H + 0.1} shrink={0.62} />}
    </>
  );
}

function To92() {
  const r = 2.4;
  const h = 4.6;
  const y0 = 8;
  return (
    <>
      <mesh position={[0, y0 + h / 2, 0]}>
        <cylinderGeometry args={[r, r, h, 32, 1, false, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial {...PLASTIC} side={THREE.DoubleSide} />
      </mesh>
      <Box size={[2 * r, h, 0.02]} at={[0, y0 + h / 2, 0]} m={PLASTIC} />
      {[-1.27, 0, 1.27].map((x) => (
        <Box key={x} size={[0.45, y0, 0.45]} at={[x, y0 / 2, -0.4]} m={LEAD} />
      ))}
    </>
  );
}

function Do35() {
  const r = 0.95;
  const L = 4;
  return (
    <group position-y={r}>
      <mesh rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[r, r, L, 28]} />
        <meshStandardMaterial color="#d77a2a" roughness={0.12} metalness={0.1} transparent opacity={0.82} />
      </mesh>
      <mesh rotation-z={Math.PI / 2} position-x={L / 2 - 0.6}>
        <cylinderGeometry args={[r + 0.02, r + 0.02, 0.55, 28]} />
        <meshStandardMaterial color="#111111" roughness={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation-z={Math.PI / 2} position-x={s * (L / 2 + 3.5)}>
          <cylinderGeometry args={[0.25, 0.25, 7, 12]} />
          <meshStandardMaterial {...(s > 0 ? PIN1 : LEAD)} />
        </mesh>
      ))}
    </group>
  );
}

function Soic8({ arrows }) {
  const pins = useMemo(() => dualRowPins(8, 1.27, 6.0), []);
  const y0 = 0.2;
  const H = 1.45;
  return (
    <>
      <Box size={[4.9, H, 3.9]} at={[0, y0 + H / 2, 0]} m={PLASTIC} />
      <mesh position={[-1.7, y0 + H + 0.005, 1.0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.35, 20]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.9} />
      </mesh>
      {pins.map((p) => (
        <GullWing key={p.n} x={p.x} z={0} dx={0} dz={p.side === 'near' ? 1 : -1} edge={1.95} reach={1.05} y={0.85} w={0.42} m={p.n === 1 ? PIN1 : LEAD} />
      ))}
      {arrows && <NumberingArrow pins={pins} y={y0 + H + 0.08} shrink={0.55} />}
    </>
  );
}

function Tqfp32({ arrows }) {
  const pins = useMemo(() => quadPins(32, 0.8, 9.0), []);
  const y0 = 0.1;
  const H = 1.0;
  const dir = { left: [-1, 0], right: [1, 0], near: [0, 1], far: [0, -1] };
  return (
    <>
      <Box size={[7, H, 7]} at={[0, y0 + H / 2, 0]} m={PLASTIC} />
      <mesh position={[-2.6, y0 + H + 0.005, -2.6]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.4, 20]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.9} />
      </mesh>
      {pins.map((p) => {
        const [dx, dz] = dir[p.side];
        return <GullWing key={p.n} x={dx ? 0 : p.x} z={dz ? 0 : p.z} dx={dx} dz={dz} edge={3.5} reach={1.0} y={0.6} w={0.37} m={p.n === 1 ? PIN1 : LEAD} />;
      })}
      {arrows && <NumberingArrow pins={pins} y={y0 + H + 0.08} shrink={0.62} stride={2} />}
    </>
  );
}

function Qfn32({ arrows }) {
  const pins = useMemo(() => quadPins(32, 0.5, 4.6), []);
  const H = 0.9;
  const y0 = 0.03;
  return (
    <>
      <Box size={[5, H, 5]} at={[0, y0 + H / 2, 0]} m={PLASTIC} />
      <mesh position={[-1.9, y0 + H + 0.005, -1.9]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.3, 20]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.9} />
      </mesh>
      {pins.map((p) => {
        const along = p.side === 'left' || p.side === 'right';
        return <Box key={p.n} size={along ? [0.4, 0.06, 0.25] : [0.25, 0.06, 0.4]} at={[p.x, 0.02, p.z]} m={p.n === 1 ? PIN1 : TIN} />;
      })}
      <Box size={[3.45, 0.06, 3.45]} at={[0, 0.02, 0]} m={TIN} />
      {arrows && <NumberingArrow pins={pins} y={y0 + H + 0.08} shrink={0.7} stride={2} />}
    </>
  );
}

const notA1 = (x, z) => !(x < -3.5 && z < -3.5);

function Bga() {
  const a1 = useMemo(() => bgaBalls(10, 0.8)[0], []);
  const r = 0.24;
  return (
    <>
      {/* 99 balls instanced, plus ball A1 on its own so it can be highlighted. */}
      <GridInstances nx={10} nz={10} pitch={0.8} y={r} keep={notA1}>
        <sphereGeometry args={[r, 14, 10]} />
        <meshStandardMaterial {...TIN} />
      </GridInstances>
      <mesh position={[a1.x, r, a1.z]}>
        <sphereGeometry args={[r, 14, 10]} />
        <meshStandardMaterial {...PIN1} />
      </mesh>
      <Box size={[9, 0.36, 9]} at={[0, 2 * r - 0.05 + 0.18, 0]} m={{ color: '#3d4a3a', roughness: 0.6 }} />
      <Box size={[8.2, 0.8, 8.2]} at={[0, 2 * r + 0.31 + 0.4, 0]} m={PLASTIC} />
      <mesh position={[-3.45, 2 * r + 0.31 + 0.81, -3.45]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.45, 3, Math.PI * 0.75]} />
        <meshStandardMaterial {...mat.gold} />
      </mesh>
    </>
  );
}

const BODIES = { dip28: Dip28, to92: To92, do35: Do35, soic8: Soic8, tqfp32: Tqfp32, qfn32: Qfn32, bga: Bga };

/** One package: drag it up or down to turn it over, click it to look closer. */
function Package({ pkg, angle, setAngle, selected, onSelect, arrows, showLabel }) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const spin = useRef();
  const drag = useRef(null);
  useDriver(angle, (a) => {
    if (spin.current) spin.current.rotation.x = a;
  });
  const Body = BODIES[pkg.id];
  const [x, z] = AT[pkg.id];
  const c = CENTRE_Y[pkg.id];
  const end = (e) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    e.target.releasePointerCapture?.(e.pointerId);
    const controls = get().controls;
    if (controls) controls.enabled = true;
    setCursor(gl, '');
    if (d.moved) setAngle(Math.round(d.last / Math.PI) * Math.PI);
    else onSelect(pkg.id);
  };
  return (
    <group position={[x + OFFSET_X, c, z]}>
      <group
        ref={spin}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.target.setPointerCapture?.(e.pointerId);
          drag.current = { y: e.nativeEvent.clientY, a: angle, last: angle, moved: false };
          const controls = get().controls;
          if (controls) controls.enabled = false;
          setCursor(gl, 'grabbing');
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          e.stopPropagation();
          const dy = e.nativeEvent.clientY - d.y;
          if (Math.abs(dy) > 4) d.moved = true;
          d.last = d.a + dy * 0.02;
          setAngle(d.last);
        }}
        onPointerUp={end}
        onPointerOver={() => !drag.current && setCursor(gl, 'grab')}
        onPointerOut={() => !drag.current && setCursor(gl, '')}
      >
        <group position-y={-c}>
          <Body arrows={arrows} />
        </group>
      </group>
      {showLabel && (
        <Label3D position={[0, LABEL_Y[pkg.id] - c, 0]} active={selected === pkg.id} onClick={() => onSelect(pkg.id)}>
          {pkg.pitchMm ? `${pkg.name} · ${pkg.pitchMm.toFixed(2)} mm` : pkg.name}
        </Label3D>
      )}
    </group>
  );
}

function drawMat(ctx, w, h) {
  ctx.fillStyle = '#f3e6cc';
  ctx.fillRect(0, 0, w, h);
  const px = w / MAT.w; // pixels per mm
  ctx.strokeStyle = '#dcc7a0';
  ctx.lineWidth = 2;
  for (let x = 0; x <= MAT.w; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x * px, 0);
    ctx.lineTo(x * px, h);
    ctx.stroke();
  }
  for (let y = 0; y <= MAT.d; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y * px);
    ctx.lineTo(w, y * px);
    ctx.stroke();
  }
  ctx.fillStyle = '#9b7b55';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('5 mm grid', 12, h - 14);
}

function Scene({ angles, setAngle, selected, onSelect, view, arrows, showLabels }) {
  const matTex = useCanvasTexture(1600, 900, drawMat);
  return (
    <>
      <CameraRig view={view} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]}>
        <planeGeometry args={[MAT.w * S, MAT.d * S]} />
        <meshStandardMaterial map={matTex} roughness={0.9} />
      </mesh>
      <group scale={S}>
        {PACKAGES.map((p) => (
          <Package
            key={p.id}
            pkg={p}
            angle={angles[p.id]}
            setAngle={(a) => setAngle(p.id, a)}
            selected={selected}
            onSelect={onSelect}
            arrows={arrows}
            showLabel={showLabels || selected === p.id}
          />
        ))}
      </group>
    </>
  );
}

const UPRIGHT = Object.fromEntries(PACKAGES.map((p) => [p.id, 0]));

export default function PackageGallery() {
  const [angles, setAngles] = useState(UPRIGHT);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState(null);
  const [arrows, setArrows] = useState(true);
  const narrow = useNarrow();
  const setAngle = useCallback((id, a) => setAngles((s) => ({ ...s, [id]: a })), []);
  const pkg = PACKAGES.find((p) => p.id === selected);
  const flipped = (id) => Math.round(angles[id] / Math.PI) % 2 !== 0;
  const anyFlipped = PACKAGES.some((p) => flipped(p.id));
  const overview = narrow ? { ...OVERVIEW, position: [0, 31, 21] } : OVERVIEW;

  const select = useCallback(
    (id) => {
      const next = selected === id ? null : id;
      setSelected(next);
      if (next) setView({ ...focusView(next), n: Date.now() });
    },
    [selected],
  );

  return (
    <FigureFrame
      title="Package types side by side, at the same scale"
      kind="3d"
      aspect={narrow ? '1 / 1' : '16 / 10'}
      hint="Drag a package up or down to turn it over, and click one to look closer. Find pin 1 on each."
      caption="Pin 1 is always marked (orange here): a notch or dot on a DIP, a dot at a corner of a TQFP or QFN, a band on a diode's cathode, a corner mark over ball A1 on a BGA. From above, pins count counter-clockwise from pin 1. Pitch shrinks from 2.54 mm on a DIP to 0.50 mm on a QFN, and a BGA hides its connections underneath."
      illustrative="bodies and leads are simplified, sizes are typical rather than any maker's outline drawing, and the BGA shows 100 balls as an example. Pin 1 and the numbering arrows are drawn in orange; on real parts only the mark is there."
      description={`Seven packages on a 5 mm grid, to the same scale: DIP-28 (through-hole, 2.54 mm pitch, notch at the pin 1 end), TO-92 (three leads, flat face, pin order varies), DO-35 (axial diode, band at the cathode), SOIC-8 (gull-wing, 1.27 mm pitch), TQFP-32 (gull-wing on four sides, dot at pin 1), QFN-32 (pads underneath and a central thermal pad, 0.50 mm pitch) and a BGA (balls underneath at 0.8 mm pitch, corner mark at A1). Orange arrows show pins numbered counter-clockwise from pin 1 as seen from above.${pkg ? ` Selected: ${pkg.name}, ${pkg.mount.toLowerCase()}. ${pkg.pin1}` : ''}${anyFlipped ? ' Some packages are turned over to show their undersides.' : ''}`}
      controls={
        <ControlPanel>
          <PartList label="Look at" parts={PACKAGES} selected={selected} onSelect={(id) => select(id ?? selected)} />
          <div style={{ ...rowStyle, gap: 16 }}>
            <ButtonRow
              label="Turn over"
              items={[
                { label: 'All upside down', onClick: () => setAngles(Object.fromEntries(PACKAGES.map((p) => [p.id, Math.PI]))), active: PACKAGES.every((p) => flipped(p.id)) },
                { label: 'All upright', onClick: () => setAngles(UPRIGHT), active: !anyFlipped },
                ...(pkg ? [{ label: `Turn ${pkg.name} over`, onClick: () => setAngle(pkg.id, angles[pkg.id] + Math.PI) }] : []),
              ]}
            />
            <ButtonRow
              label="Show"
              items={[
                { label: arrows ? 'Hide numbering arrows' : 'Show numbering arrows', onClick: () => setArrows((v) => !v), active: arrows },
                { label: 'Overview', onClick: () => { setSelected(null); setView({ ...overview, n: Date.now() }); } },
              ]}
            />
          </div>
          {pkg && (
            <div style={{ ...rowStyle, gap: 8 }}>
              <Readout label="Mounting" value={pkg.mount} />
              <Readout label="Pitch" value={pkg.pitchText} />
            </div>
          )}
          <DetailCard part={pkg ? { name: pkg.long, role: pkg.pin1.replace(/\.$/, ''), detail: pkg.note } : null} empty="Click a package (or pick one above) to see how it mounts, its pitch and its pin 1 mark." />
        </ControlPanel>
      }
    >
      <Stage3D key={narrow ? 'n' : 'w'} camera={{ position: overview.position, fov: 30 }} target={TARGET} minDistance={1.5} maxDistance={40} shadowY={0.001} label="3D models of seven electronic packages on a 5 mm grid. Drag a package up or down to turn it over; drag the background to rotate the view. The buttons below do the same with a keyboard.">
        <Scene angles={angles} setAngle={setAngle} selected={selected} onSelect={select} view={view} arrows={arrows} showLabels={!narrow} />
      </Stage3D>
    </FigureFrame>
  );
}
