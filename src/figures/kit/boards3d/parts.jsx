// Parametric 3D models of the parts on a development board, in millimetres. Each part is drawn in its
// own frame: origin at the centre of its footprint on the board's top surface, y up, and connectors
// opening towards -x. Board3D.jsx turns and places them. Sizes come from dims.js (each value cited
// there); repeated pieces (header pins, package pads, socket contacts) are instanced.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Billboard } from '@react-three/drei';
import { DIMS } from './dims.js';
import { localBox } from './layouts.js';
import { M, boxGeo, cylGeo, sharedGeo } from './materials.js';
import { cropTexture, markTexture } from './artTexture.js';

const P = 2.54;

// ---------- building blocks ----------

/** A box centred at `p` ([x, y, z]) with size `s` ([w, h, d]), optional rounded edges `r`. */
function B({ s, p = [0, 0, 0], m, r = 0, shadow = true, ...rest }) {
  return <mesh geometry={boxGeo(s[0], s[1], s[2], r)} material={m} position={p} castShadow={shadow} receiveShadow {...rest} />;
}

/** Instanced copies of one geometry at `pts` ([x, y, z] or [x, y, z, rotY]). */
export function Inst({ geo, m, pts, shadow = true }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    pts.forEach(([x, y, z, ry = 0], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, ry, 0);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
    ref.current.computeBoundingBox();
  }, [pts]);
  if (!pts.length) return null;
  return <instancedMesh key={pts.length} ref={ref} args={[geo, m, pts.length]} castShadow={shadow} receiveShadow />;
}

/** Disposes a texture made for this part when the part unmounts (or the texture is replaced). */
function useDisposable(t) {
  useEffect(() => () => t?.dispose(), [t]);
  return t;
}

/** A flat printed / laser-marked face lying on top of a part at height y (texture upright from +z). */
function Decal({ w, d, y, map, look }) {
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, ...look }),
    [map, look],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  if (!map) return null;
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y, 0]} material={mat} receiveShadow>
      <planeGeometry args={[w, d]} />
    </mesh>
  );
}

const MOLD_TOP = { color: '#ffffff', metalness: 0, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.5 };
const METAL_TOP = { color: '#ffffff', metalness: 0.95, roughness: 0.32 };

/** A gull-wing lead leaving a body side at z = from (height y) and landing at z = to; dir +1 or -1 in z. */
function Gull({ x, from, to, y, w, t = 0.15, dir = 1 }) {
  const m = M().tin;
  const mid = from + (to - from) * 0.4;
  const zc = (a, b) => (dir * (a + b)) / 2;
  return (
    <>
      <B s={[w, t, Math.abs(mid - from)]} p={[x, y, zc(from, mid)]} m={m} shadow={false} />
      <B s={[w, y, t]} p={[x, y / 2, dir * mid]} m={m} shadow={false} />
      <B s={[w, t, Math.abs(to - mid)]} p={[x, t / 2, zc(mid, to)]} m={m} shadow={false} />
    </>
  );
}

// ---------- pin headers and sockets ----------

/**
 * Pin header, 2.54 mm: n positions along x, `rows` along z. Male (plastic strip, gold square pins with a
 * pointed tip), female (tall housing with a square opening per position), or `under`: soldered pointing
 * down, as on boards that plug into a breadboard (only the soldered stubs show on top).
 */
export function Header({ n, rows = 1, female = false, under = false, t = 1.6 }) {
  const D = DIMS.header;
  const H = DIMS.socket.body;
  // Every instanced piece's positions, computed once: [x, z] per position, then lifted per piece.
  const at = useMemo(() => {
    const xz = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) xz.push([(i - (n - 1) / 2) * P, (j - (rows - 1) / 2) * P]);
    const lift = (y) => xz.map(([x, z]) => [x, y, z]);
    const top = D.body + D.above - 0.6;
    const len = top + t + D.tail;
    return {
      len,
      upLen: D.above + D.body + t + 1.0,
      socket: lift(H / 2),
      hole: lift(H + 0.002),
      tail: lift(-t - 1.5),
      solderBelow: lift(-t - 0.37),
      solderAbove: lift(0.37),
      plastic: lift(D.body / 2),
      plasticBelow: lift(-t - D.body / 2),
      shaft: lift(top - len / 2),
      shaftDown: lift((1.0 - (D.above + D.body + t)) / 2),
      tip: lift(top + 0.3),
    };
  }, [n, rows, t, D.body, D.above, D.tail, H]);
  const m = M();
  const solderGeo = sharedGeo('solder', () => new THREE.CylinderGeometry(0.95, 0.42, 0.75, 14));
  const solderUpGeo = sharedGeo('solderUp', () => new THREE.CylinderGeometry(0.42, 0.95, 0.75, 14));

  if (female) {
    return (
      <>
        <Inst geo={boxGeo(2.5, H, 2.5, 0.12)} m={m.nylon} pts={at.socket} />
        <Inst geo={sharedGeo('sockethole', () => new THREE.BoxGeometry(1.02, 0.04, 1.02))} m={m.cavity} pts={at.hole} shadow={false} />
        <Inst geo={boxGeo(0.64, 3.0, 0.4)} m={m.tin} pts={at.tail} />
        <Inst geo={solderGeo} m={m.solder} pts={at.solderBelow} shadow={false} />
      </>
    );
  }
  const plasticGeo = boxGeo(2.46, D.body, 2.46, 0.22);
  if (under) {
    // Plastic under the board, pins pointing down; on top only a soldered stub.
    return (
      <>
        <Inst geo={plasticGeo} m={m.nylon} pts={at.plasticBelow} />
        <Inst geo={boxGeo(D.pin, at.upLen, D.pin)} m={m.pin} pts={at.shaftDown} />
        <Inst geo={solderUpGeo} m={m.solder} pts={at.solderAbove} shadow={false} />
      </>
    );
  }
  return (
    <>
      <Inst geo={plasticGeo} m={m.nylon} pts={at.plastic} />
      <Inst geo={boxGeo(D.pin, at.len, D.pin)} m={m.pin} pts={at.shaft} />
      <Inst geo={sharedGeo('pintip', () => new THREE.ConeGeometry(0.45, 0.6, 4).rotateY(Math.PI / 4))} m={m.pin} pts={at.tip} shadow={false} />
      <Inst geo={solderGeo} m={m.solder} pts={at.solderBelow} shadow={false} />
    </>
  );
}

// ---------- connectors (all open towards -x) ----------

/** A dark rectangular (or rounded) opening in the -x face of a box of length w, centred at (y, z). */
function Opening({ w, y, size, r = 0.2, depth = 0.8 }) {
  return <B s={[depth, size[1], size[0]]} p={[-w / 2 + depth / 2 - 0.02, y, 0]} m={M().cavity} r={r} shadow={false} />;
}

export function UsbB() {
  const { w, d, h, opening } = DIMS.usbB;
  const m = M();
  const oy = h * 0.52;
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={0.35} />
      <Opening w={w} y={oy} size={opening} r={0.4} depth={1.2} />
      {/* the moulded insert with its contacts, seen through the opening */}
      <B s={[6.5, 3.6, 5.6]} p={[-w / 2 + 4.2, oy, 0]} m={m.nylonWhite} r={0.2} />
      {[-1, 1].map((s) => (
        <B key={s} s={[2.5, 0.9, 0.5]} p={[w / 2 - 3, 0.45, s * (d / 2 + 0.2)]} m={m.shell} />
      ))}
    </>
  );
}

export function DcJack() {
  const { w, d, h, bore, pin } = DIMS.dcJack;
  const m = M();
  const cy = h - d / 2;
  return (
    <>
      <B s={[w - 2, h, d]} p={[1, h / 2, 0]} m={m.nylon} r={0.5} />
      <B s={[2.2, h * 0.86, d * 0.92]} p={[-w / 2 + 1.1, (h * 0.86) / 2, 0]} m={m.nylon} r={0.4} />
      <mesh geometry={cylGeo(bore / 2, bore / 2, 0.6, 32)} material={m.cavity} position={[-w / 2 - 0.27, cy, 0]} rotation-z={Math.PI / 2} />
      <mesh geometry={cylGeo(pin / 2, pin / 2, 3, 16)} material={m.tin} position={[-w / 2 + 1.2, cy, 0]} rotation-z={Math.PI / 2} />
    </>
  );
}

export function MicroUsb() {
  const { w, d, h, opening } = DIMS.microUsb;
  const m = M();
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={0.35} />
      <Opening w={w} y={h / 2} size={opening} r={0.45} depth={0.9} />
      <B s={[1.6, 0.55, 3.9]} p={[-w / 2 + 1.5, h / 2 + 0.15, 0]} m={m.nylon} shadow={false} />
      {[-1, 1].map((s) => (
        <B key={s} s={[1.3, 1.2, 0.3]} p={[-w / 2 + 0.6, 0.6, s * (d / 2 + 0.1)]} m={m.shell} />
      ))}
    </>
  );
}

export function UsbC() {
  const { w, d, h, opening } = DIMS.usbC;
  const m = M();
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={h * 0.44} />
      <Opening w={w} y={h / 2} size={opening} r={opening[1] * 0.45} depth={1.0} />
      <B s={[2.4, 0.7, 5.6]} p={[-w / 2 + 2.2, h / 2, 0]} m={m.nylon} r={0.15} shadow={false} />
    </>
  );
}

export function MicroHdmi() {
  const { w, d, h, opening } = DIMS.microHdmi;
  const m = M();
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={0.3} />
      <Opening w={w} y={h / 2} size={opening} r={0.3} depth={1.0} />
      <B s={[2.4, 0.6, 4.2]} p={[-w / 2 + 2.2, h / 2 + 0.2, 0]} m={m.nylon} shadow={false} />
    </>
  );
}

export function Rj45() {
  const { w, d, h } = DIMS.rj45;
  const m = M();
  const oy = h * 0.47;
  const contacts = useMemo(() => Array.from({ length: 8 }, (_, i) => [-w / 2 + 1.6, oy + 2.6, (i - 3.5) * 1.02]), [w, oy]);
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={0.4} />
      <Opening w={w} y={oy} size={[11.8, 7.0]} r={0.3} depth={2.2} />
      <B s={[2.2, 2.2, 3.6]} p={[-w / 2 + 1.1 - 0.02, oy - 4.2, 0]} m={m.cavity} shadow={false} />
      <Inst geo={boxGeo(2.2, 0.25, 0.35)} m={m.gold} pts={contacts} shadow={false} />
      {[[-1, '#4cff7a'], [1, '#ffb43a']].map(([s, c]) => (
        <mesh key={s} position={[-w / 2 - 0.03, 1.6, s * 5.6]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[2.6, 1.6]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.25} roughness={0.3} />
        </mesh>
      ))}
    </>
  );
}

export function UsbA2({ w: wIn, usb3 = false }) {
  const { d, h } = DIMS.usbA2;
  const w = wIn ?? DIMS.usbA2.w;
  const m = M();
  const ports = [h * 0.28, h * 0.72];
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shell} r={0.35} />
      {ports.map((y) => (
        <group key={y}>
          <Opening w={w} y={y} size={[12.4, 5.2]} r={0.2} depth={1.6} />
          <B s={[1.4, 1.8, 11.0]} p={[-w / 2 + 1.6, y + 0.9, 0]} m={usb3 ? m.nylonBlue : m.nylon} r={0.15} shadow={false} />
        </group>
      ))}
    </>
  );
}

export function AvJack() {
  const { w, d, h, barrel } = DIMS.avJack;
  const m = M();
  const cy = h / 2 + 0.2;
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.nylon} r={0.5} />
      <mesh geometry={cylGeo(2.5, 2.5, barrel, 28)} material={m.nylon} position={[-w / 2 - barrel / 2, cy, 0]} rotation-z={Math.PI / 2} castShadow />
      <mesh geometry={cylGeo(1.75, 1.75, 0.5, 24)} material={m.cavity} position={[-w / 2 - barrel - 0.2, cy, 0]} rotation-z={Math.PI / 2} />
    </>
  );
}

/** Raspberry Pi 4 camera / display connector: 15-way 1.0 mm, vertical, with a sliding lock on top. */
export function Ffc15() {
  const { l, w, h } = DIMS.ffc15;
  const m = M();
  const legs = useMemo(() => {
    const out = [];
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) out.push([(i - 7) * 1.0, 0.1, s * (w / 2 + 0.35)]);
    return out;
  }, [w]);
  return (
    <>
      <B s={[l, h - 1.3, w]} p={[0, (h - 1.3) / 2, 0]} m={m.nylon} r={0.2} />
      <B s={[l - 1.2, 1.3, w - 0.5]} p={[0, h - 0.65, 0]} m={m.latch} r={0.15} />
      <B s={[l - 4, 0.05, 0.6]} p={[0, h + 0.002, 0]} m={m.cavity} shadow={false} />
      <Inst geo={boxGeo(0.35, 0.2, 0.7)} m={m.tin} pts={legs} shadow={false} />
    </>
  );
}

/** Raspberry Pi 5 MIPI / PCIe connector: 0.5 mm FFC, low profile with a flip-lock actuator. */
export function Ffc22({ l: lIn, w: wIn }) {
  const l = lIn ?? DIMS.ffc22.l;
  const w = wIn ?? DIMS.ffc22.w;
  const { h } = DIMS.ffc22;
  const m = M();
  const n = Math.round((l - 3) / 0.5);
  const legs = useMemo(() => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 0.5, 0.06, -w / 2 - 0.25]), [n, w]);
  return (
    <>
      <B s={[l, h * 0.6, w]} p={[0, (h * 0.6) / 2, 0]} m={m.nylon} r={0.15} />
      <B s={[l - 1.6, h * 0.4, w * 0.55]} p={[0, h * 0.8, w * 0.18]} m={m.latch} r={0.1} />
      <Inst geo={boxGeo(0.22, 0.12, 0.55)} m={m.gold} pts={legs} shadow={false} />
    </>
  );
}

/** JST SH 1.0 mm side-entry header (fan, UART, RTC battery on the Pi 5). Opens towards +z. */
export function Jst({ n }) {
  const { d, h } = DIMS.jstSh;
  const w = (n - 1) * DIMS.jstSh.pitch + 3.0;
  const m = M();
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.nylonWhite} r={0.15} />
      <B s={[w - 1.2, h - 0.9, 0.6]} p={[0, h / 2 + 0.1, d / 2 - 0.28]} m={m.cavity} shadow={false} />
      {[-1, 1].map((s) => (
        <B key={s} s={[0.6, 0.9, 1.4]} p={[s * (w / 2 + 0.3), 0.45, -d / 2 + 0.9]} m={m.tin} shadow={false} />
      ))}
    </>
  );
}

// ---------- packages ----------

/** Small metal terminations along the four bottom edges of a QFN, as seen from the side. */
function QfnPads({ w, d, pitch = 0.5 }) {
  const pts = useMemo(() => {
    const out = [];
    const along = (len) => Math.max(0, Math.floor((len - 1.0) / pitch));
    const nx = along(w);
    const nz = along(d);
    for (let i = 0; i < nx; i++) {
      const x = (i - (nx - 1) / 2) * pitch;
      out.push([x, 0.1, d / 2, 0], [x, 0.1, -d / 2, 0]);
    }
    for (let i = 0; i < nz; i++) {
      const z = (i - (nz - 1) / 2) * pitch;
      out.push([w / 2, 0.1, z, Math.PI / 2], [-w / 2, 0.1, z, Math.PI / 2]);
    }
    return out;
  }, [w, d, pitch]);
  return <Inst geo={boxGeo(0.24, 0.2, 0.08)} m={M().tin} pts={pts} shadow={false} />;
}

/** Marking for a part's top: a crop of the board art (`decal` rect) or generated text (`mark`). */
function useTop(art, p, w, d, text) {
  return useDisposable(useMemo(() => {
    if (p.decal && art) return cropTexture(art, p.decal);
    if (p.mark) return markTexture(w, d, p.mark, text);
    return null;
  }, [art, p.decal, p.mark, w, d, text]));
}

const INK_MOLD = { dot: true };
const INK_LID = { bg: '#c6c9cd', fg: '#7d8186', weight: 700 };

export function Qfn({ p, art }) {
  const [w, d] = p.size;
  const h = p.h ?? DIMS.qfn.h;
  const m = M();
  const top = useTop(art, p, w, d, INK_MOLD);
  return (
    <>
      <B s={[w, h - 0.05, d]} p={[0, 0.05 + (h - 0.05) / 2, 0]} m={m.mold} r={0.05} />
      {p.leads !== false && <QfnPads w={w} d={d} pitch={w >= 7 ? 0.4 : 0.5} />}
      {top ? (
        <Decal w={w - 0.1} d={d - 0.1} y={h + 0.002} map={top} look={MOLD_TOP} />
      ) : (
        <mesh position={[-w / 2 + Math.min(w, d) * 0.18, h + 0.003, -d / 2 + Math.min(w, d) * 0.18]} rotation-x={-Math.PI / 2} material={m.nylon}>
          <circleGeometry args={[Math.min(w, d) * 0.07, 16]} />
        </mesh>
      )}
    </>
  );
}

export function Fbga({ p, art }) {
  const [w, d] = p.size;
  const { h } = DIMS.fbga;
  const m = M();
  const top = useTop(art, p, w, d, INK_MOLD);
  return (
    <>
      <B s={[w, 0.25, d]} p={[0, 0.2, 0]} m={m.substrate} r={0.04} />
      <B s={[w - 0.1, h - 0.3, d - 0.1]} p={[0, 0.3 + (h - 0.3) / 2, 0]} m={m.mold} r={0.06} />
      {top && <Decal w={w - 0.3} d={d - 0.3} y={h + 0.002} map={top} look={MOLD_TOP} />}
    </>
  );
}

/** A processor under a nickel-plated heat spreader, on its package substrate. */
export function Soc({ p, art }) {
  const [w, d] = p.size;
  const [lw, ld] = p.lid;
  const { h, substrate } = DIMS.soc;
  const m = M();
  const top = useTop(art, p, lw, ld, INK_LID);
  return (
    <>
      <B s={[w, substrate, d]} p={[0, substrate / 2, 0]} m={m.substrate} r={0.08} />
      <B s={[lw, h - substrate, ld]} p={[0, substrate + (h - substrate) / 2, 0]} m={m.shell} r={0.45} />
      {top && <Decal w={lw - 1.0} d={ld - 1.0} y={h + 0.002} map={top} look={METAL_TOP} />}
    </>
  );
}

/** DIP-28 in a 0.3 in socket; pin 1 (notch and dimple) at -x. */
export function Dip28({ p }) {
  const D = DIMS.dip28;
  const S = DIMS.dipSocket;
  const m = M();
  const xs = useMemo(() => Array.from({ length: 14 }, (_, i) => (i - 6.5) * D.pitch), [D.pitch]);
  const rowZ = D.rows / 2;
  const y0 = S.h + D.standoff; // chip body bottom
  const contacts = useMemo(() => xs.flatMap((x) => [[x, S.h + 0.002, rowZ], [x, S.h + 0.002, -rowZ]]), [xs, rowZ, S.h]);
  const shoulders = useMemo(() => xs.flatMap((x) => [[x, y0 + 0.75, (rowZ + D.w / 2) / 2 + 0.05], [x, y0 + 0.75, -((rowZ + D.w / 2) / 2 + 0.05)]]), [xs, rowZ, y0, D.w]);
  const legs = useMemo(() => xs.flatMap((x) => [[x, S.h + (y0 + 0.75 - S.h) / 2 - 0.3, rowZ], [x, S.h + (y0 + 0.75 - S.h) / 2 - 0.3, -rowZ]]), [xs, rowZ, y0, S.h]);
  const top = useDisposable(useMemo(() => markTexture(D.l - 1.2, D.w - 1.2, p.mark ?? [], { fg: '#8e8e92' }), [p.mark, D.l, D.w]));
  const legH = y0 + 0.75 - S.h + 0.6;
  return (
    <>
      {/* socket: two rails with a contact per pin, end bars and a middle bridge */}
      {[-1, 1].map((s) => (
        <B key={s} s={[S.l, S.h, 2.5]} p={[0, S.h / 2, s * (S.w / 2 - 1.25)]} m={m.nylon} r={0.2} />
      ))}
      {[-1, 1].map((s) => (
        <B key={s} s={[1.4, S.h * 0.8, S.w - 4]} p={[s * (S.l / 2 - 0.7), (S.h * 0.8) / 2, 0]} m={m.nylon} r={0.15} />
      ))}
      <B s={[1.2, S.h * 0.55, S.w - 4]} p={[0, (S.h * 0.55) / 2, 0]} m={m.nylon} />
      <Inst geo={boxGeo(1.0, 0.04, 0.9)} m={m.cavity} pts={contacts} shadow={false} />
      {/* the chip */}
      <B s={[D.l, D.body, D.w]} p={[0, y0 + D.body / 2, 0]} m={m.mold} r={0.35} />
      <Inst geo={boxGeo(1.45, 0.26, rowZ - D.w / 2 + 0.35)} m={m.tin} pts={shoulders} />
      <Inst geo={boxGeo(0.48, legH, 0.26)} m={m.tin} pts={legs} />
      <mesh geometry={cylGeo(1.0, 1.0, 0.3, 24, false, 0, Math.PI)} material={m.cavity} position={[-D.l / 2 + 0.0, y0 + D.body - 0.12, 0]} />
      <mesh position={[-D.l / 2 + 2.3, y0 + D.body + 0.004, D.w / 2 - 1.5]} rotation-x={-Math.PI / 2} material={m.nylon}>
        <circleGeometry args={[0.55, 20]} />
      </mesh>
      {/* On the Uno the marking reads left to right with the USB on the left, i.e. with pin 1 at the
          far right: the text is turned half a turn from the package's pin-1-left frame. */}
      {top && (
        <group rotation-y={Math.PI}>
          <Decal w={D.l - 1.2} d={D.w - 1.2} y={y0 + D.body + 0.002} map={top} look={MOLD_TOP} />
        </group>
      )}
    </>
  );
}

/** SOT-223: body, three leads towards +z, the wide tab towards -z. */
export function Sot223() {
  const D = DIMS.sot223;
  const m = M();
  return (
    <>
      <B s={[D.l, D.h - 0.1, D.w]} p={[0, 0.1 + (D.h - 0.1) / 2, 0]} m={m.mold} r={0.12} />
      {[-1, 0, 1].map((i) => (
        <Gull key={i} x={i * D.pitch} from={D.w / 2} to={D.span / 2} y={0.85} w={D.lead} />
      ))}
      <Gull x={0} from={D.w / 2} to={D.span / 2} y={0.85} w={D.tab} dir={-1} />
    </>
  );
}

/** SOT-23 (3 leads) or SOT-23-5. */
export function Sot23({ leads = 3 }) {
  const D = DIMS.sot23;
  const m = M();
  const near = leads === 5 ? [-1, 0, 1] : [-1, 1];
  const far = leads === 5 ? [-1, 1] : [0];
  return (
    <>
      <B s={[D.l, D.h - 0.05, D.w]} p={[0, 0.05 + (D.h - 0.05) / 2, 0]} m={m.mold} r={0.06} />
      {near.map((i) => (
        <Gull key={`n${i}`} x={i * D.pitch} from={D.w / 2} to={D.span / 2} y={0.5} w={D.lead} t={0.12} />
      ))}
      {far.map((i) => (
        <Gull key={`f${i}`} x={i * D.pitch} from={D.w / 2} to={D.span / 2} y={0.5} w={D.lead} t={0.12} dir={-1} />
      ))}
    </>
  );
}

/** The ESP32-WROOM-32E: its own PCB with the printed antenna at +x, a metal shield, castellated pads. */
export function Wroom({ p, art }) {
  const D = DIMS.module;
  const m = M();
  const [sx, sy, sw, sd] = p.shield;
  const [mx, my] = p.decal;
  const cx = sx + sw / 2 - (mx + D.l / 2);
  const cz = sy + sd / 2 - (my + D.w / 2);
  const shieldH = D.h - D.pcb;
  // The module PCB top: the art crop, with the meandered inverted-F antenna drawn in copper under the
  // black mask (shape illustrative, after Espressif's module photos).
  const pcbTop = useDisposable(useMemo(
    () =>
      art &&
      cropTexture(art, p.decal, (ctx, k) => {
        const x0 = (sx + sw - mx + 0.6) * k;
        const x1 = (D.l - 0.5) * k;
        ctx.fillStyle = '#121214';
        ctx.fillRect(x0 - 0.3 * k, 0, x1 - x0 + 0.8 * k, D.w * k);
        ctx.strokeStyle = '#5c4a2c';
        ctx.lineWidth = 0.42 * k;
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        const yTop = 1.3 * k;
        const yBot = (D.w - 1.6) * k;
        const steps = 7;
        const dx = (x1 - x0 - 0.8 * k) / steps;
        ctx.moveTo(x0, D.w * k * 0.62);
        ctx.lineTo(x0 + 0.4 * k, D.w * k * 0.62);
        ctx.lineTo(x0 + 0.4 * k, yBot);
        for (let i = 0; i < steps; i++) {
          const x = x0 + 0.4 * k + i * dx;
          ctx.lineTo(x, i % 2 ? yBot : yTop);
          ctx.lineTo(x + dx, i % 2 ? yBot : yTop);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x0, D.w * k * 0.62);
        ctx.lineTo(x0, D.w * k * 0.8);
        ctx.stroke();
      }, 768),
    [art, p.decal, sx, sw, mx, D.l, D.w],
  ));
  const shieldTop = useDisposable(useMemo(() => art && cropTexture(art, [sx + 0.2, sy + 0.2, sw - 0.4, sd - 0.4], null, 768), [art, sx, sy, sw, sd]));
  const pads = useMemo(() => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const x = cx + (i - 6.5) * D.pitch;
      out.push([x, D.pcb / 2, D.w / 2], [x, D.pcb / 2, -D.w / 2]);
    }
    for (let i = 0; i < 10; i++) out.push([-D.l / 2, D.pcb / 2, (i - 4.5) * D.pitch, Math.PI / 2]);
    return out;
  }, [cx, D.pitch, D.w, D.l, D.pcb]);
  const padGeo = cylGeo(0.42, 0.42, D.pcb + 0.04, 12, true, Math.PI / 2, Math.PI);
  return (
    <>
      <B s={[D.l, D.pcb, D.w]} p={[0, D.pcb / 2, 0]} m={m.nylon} r={0.06} />
      {pcbTop && <Decal w={D.l - 0.12} d={D.w - 0.12} y={D.pcb + 0.002} map={pcbTop} look={{ ...MOLD_TOP, roughness: 0.4, clearcoat: 0.6 }} />}
      <B s={[sw, shieldH, sd]} p={[cx, D.pcb + shieldH / 2, cz]} m={m.shell} r={0.25} />
      {shieldTop && (
        <group position={[cx, 0, cz]}>
          <Decal w={sw - 0.4} d={sd - 0.4} y={D.h + 0.002} map={shieldTop} look={METAL_TOP} />
        </group>
      )}
      <Inst geo={padGeo} m={m.gold} pts={pads} shadow={false} />
    </>
  );
}

export function Resonator() {
  const D = DIMS.resonator;
  const m = M();
  return (
    <>
      <B s={[D.l - 0.1, D.h, D.w]} p={[0, D.h / 2, 0]} m={m.ceramic} r={0.12} />
      {[-1, 0, 1].map((s) => (
        <B key={s} s={[s ? 0.42 : 0.5, D.h * (s ? 1.02 : 0.25), D.w + 0.04]} p={[s * (D.l / 2 - 0.21), (D.h * (s ? 1.02 : 0.25)) / 2, 0]} m={m.tin} shadow={false} />
      ))}
    </>
  );
}

export function Crystal() {
  const D = DIMS.crystal;
  const m = M();
  return (
    <>
      <B s={[D.l, 0.28, D.w]} p={[0, 0.14, 0]} m={m.nylonBeige} r={0.05} />
      <B s={[D.l - 0.25, D.h - 0.28, D.w - 0.25]} p={[0, 0.28 + (D.h - 0.28) / 2, 0]} m={m.shell} r={0.18} />
    </>
  );
}

/** SMD aluminium electrolytic: plastic seat, aluminium can, the dark half-moon marks the negative side (+z). */
export function Elcap() {
  const D = DIMS.elcap;
  const m = M();
  const seat = 0.6;
  const top = useDisposable(useMemo(() => {
    const n = 256;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d0d4d9';
    ctx.fillRect(0, 0, n, n);
    ctx.fillStyle = '#16161a';
    ctx.beginPath();
    ctx.arc(n / 2, n / 2, n / 2, Math.PI * 0.18, Math.PI * 0.82);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,72,76,0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(n * 0.3, n / 2);
    ctx.lineTo(n * 0.7, n / 2);
    ctx.moveTo(n / 2, n * 0.3);
    ctx.lineTo(n / 2, n * 0.7);
    ctx.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []));
  const topMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: top, metalness: 0.85, roughness: 0.3 }), [top]);
  useEffect(() => () => topMat.dispose(), [topMat]);
  return (
    <>
      <B s={[D.base, seat, D.base]} p={[0, seat / 2, 0]} m={m.nylon} r={0.2} />
      <mesh geometry={cylGeo(D.d / 2, D.d / 2, D.h - seat - 0.25, 40)} material={m.alu} position={[0, seat + (D.h - seat - 0.25) / 2, 0]} castShadow receiveShadow />
      <mesh geometry={cylGeo(D.d / 2 - 0.25, D.d / 2, 0.25, 40)} material={m.alu} position={[0, D.h - 0.125, 0]} castShadow />
      <mesh position={[0, D.h + 0.002, 0]} rotation-x={-Math.PI / 2} rotation-z={0} material={topMat}>
        <circleGeometry args={[D.d / 2 - 0.25, 40]} />
      </mesh>
      {[-1, 1].map((s) => (
        <B key={s} s={[1.4, 0.2, 0.7]} p={[s * (D.base / 2 + 0.5), 0.1, 0]} m={m.tin} shadow={false} />
      ))}
    </>
  );
}

/** Chip resistor or ceramic capacitor with tinned ends. */
export function Chip({ size, kind = 'res' }) {
  const [l, w, hr] = DIMS.chip[size];
  const h = kind === 'cap' ? Math.min(w, 0.9) : hr;
  const m = M();
  const end = l * 0.2;
  return (
    <>
      <B s={[l - 2 * end + 0.02, h, w]} p={[0, h / 2, 0]} m={kind === 'cap' ? m.mlcc : m.resistor} r={0.04} />
      {[-1, 1].map((s) => (
        <B key={s} s={[end, h + 0.02, w + 0.02]} p={[s * (l / 2 - end / 2), h / 2, 0]} m={m.tin} r={0.04} shadow={false} />
      ))}
    </>
  );
}

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, n, n);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Chip LED: white body, coloured lens; `on` makes it glow (with a soft halo). */
export function Led({ size, color, on = false }) {
  const [l, w, h] = DIMS.led[size];
  const m = M();
  const lens = useMemo(
    () =>
      on
        ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false })
        : new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.85 }),
    [color, on],
  );
  useEffect(() => () => lens.dispose(), [lens]);
  const end = l * 0.18;
  return (
    <>
      <B s={[l - 2 * end, h * 0.45, w]} p={[0, (h * 0.45) / 2, 0]} m={m.ledBody} shadow={false} />
      <B s={[l - 2 * end - 0.1, h * 0.55, w - 0.1]} p={[0, h * 0.45 + (h * 0.55) / 2, 0]} m={lens} r={0.08} shadow={false} />
      {[-1, 1].map((s) => (
        <B key={s} s={[end, h * 0.5, w]} p={[s * (l / 2 - end / 2), h * 0.25, 0]} m={m.tin} shadow={false} />
      ))}
      {on && (
        <Billboard position={[0, h + 0.3, 0]}>
          <mesh>
            <planeGeometry args={[w * 7, w * 7]} />
            <meshBasicMaterial map={glowTexture()} color={color} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </>
  );
}

/** SMD tactile switch: plastic base, metal cover plate, round actuator (`cap` colour). */
export function Tact({ type, cap = '#18181a' }) {
  const D = DIMS[type];
  const m = M();
  const capMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: cap, roughness: 0.4, clearcoat: 0.4 }), [cap]);
  useEffect(() => () => capMat.dispose(), [capMat]);
  const plate = type === 'tact6' ? 0.3 : 0.5;
  const base = D.h - plate;
  const legs = type === 'tact6' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  return (
    <>
      <B s={[D.w, base, D.d]} p={[0, base / 2, 0]} m={m.nylon} r={0.2} />
      <B s={[D.w + 0.1, plate, D.d + 0.1]} p={[0, base + plate / 2, 0]} m={m.shell} r={0.1} />
      <mesh geometry={cylGeo(D.cap / 2, D.cap / 2, D.top - D.h + 0.1, 32)} material={capMat} position={[0, D.h + (D.top - D.h) / 2 - 0.05, 0]} castShadow />
      {legs.map(([sx, sz]) => (
        <B key={`${sx}${sz}`} s={[0.8, 0.2, 0.6]} p={[sx * (D.w / 2 + 0.35), 0.1, sz * (D.d / 2 - 0.8)]} m={m.tin} shadow={false} />
      ))}
    </>
  );
}

/** The Pico's BOOTSEL button: metal frame, white actuator. */
export function Bootsel() {
  const D = DIMS.bootsel;
  const m = M();
  return (
    <>
      <B s={[D.w, D.h, D.d]} p={[0, D.h / 2, 0]} m={m.shell} r={0.15} />
      <B s={[D.w * 0.72, D.top - D.h + 0.1, D.d * 0.78]} p={[0, D.h + (D.top - D.h) / 2 - 0.05, 0]} m={m.nylonWhite} r={0.35} />
    </>
  );
}

/** Raspberry Pi 5 power button: a side-pressed switch at the board edge, actuator towards -x. */
export function SideButton({ size }) {
  const [w, d] = size;
  const { h } = DIMS.sideButton;
  const m = M();
  return (
    <>
      <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.shellDark} r={0.2} />
      <B s={[1.0, h * 0.55, d * 0.5]} p={[-w / 2 - 0.4, h / 2, 0]} m={m.nylon} r={0.2} />
    </>
  );
}

/** Shield can over a radio (Pi 4 / Pi 5 wireless). */
export function Can({ size }) {
  const [w, d] = size;
  const { h } = DIMS.can;
  return <B s={[w, h, d]} p={[0, h / 2, 0]} m={M().shell} r={0.2} />;
}

export function Inductor({ size }) {
  const [w, d] = size;
  const { h } = DIMS.inductor;
  return <B s={[w, h, d]} p={[0, h / 2, 0]} m={M().mold} r={0.2} />;
}

/** microSD socket on the underside, with a card in it whose end shows past the board edge (-x). */
export function MicroSd({ t }) {
  const { shell, card } = DIMS.microSd;
  const m = M();
  const b = localBox({ t: 'microSd' }, t);
  return (
    <>
      <B s={[b.w, shell, b.d]} p={[0, -t - shell / 2, 0]} m={m.shell} r={0.15} />
      <B s={[card[1], card[2], card[0]]} p={[-b.w / 2 + card[1] / 2 - 3.2, -t - shell / 2, 0]} m={m.nylon} r={0.3} />
    </>
  );
}

/** One placement's model, by type. */
export function PartModel({ p, art, t }) {
  switch (p.t) {
    case 'header': return <Header n={p.n} rows={p.rows} female={p.female} under={p.under} t={t} />;
    case 'usbB': return <UsbB />;
    case 'dcJack': return <DcJack />;
    case 'microUsb': return <MicroUsb />;
    case 'usbC': return <UsbC />;
    case 'microHdmi': return <MicroHdmi />;
    case 'rj45': return <Rj45 />;
    case 'usbA2': return <UsbA2 w={p.w} usb3={p.usb3} />;
    case 'avJack': return <AvJack />;
    case 'ffc15': return <Ffc15 />;
    case 'ffc22': return <Ffc22 l={p.l} w={p.w} />;
    case 'jst': return <Jst n={p.n} />;
    case 'qfn': return <Qfn p={p} art={art} />;
    case 'fbga': return <Fbga p={p} art={art} />;
    case 'soc': return <Soc p={p} art={art} />;
    case 'dip28': return <Dip28 p={p} />;
    case 'sot223': return <Sot223 />;
    case 'sot23': return <Sot23 leads={p.leads} />;
    case 'module': return <Wroom p={p} art={art} />;
    case 'resonator': return <Resonator />;
    case 'crystal': return <Crystal />;
    case 'elcap': return <Elcap />;
    case 'chip': return <Chip size={p.size} kind={p.kind} />;
    case 'led': return <Led size={p.size} color={p.color} on={p.on} />;
    case 'tact6': case 'tact4': return <Tact type={p.t} cap={p.cap} />;
    case 'bootsel': return <Bootsel />;
    case 'sideButton': return <SideButton size={p.size} />;
    case 'can': return <Can size={p.size} />;
    case 'inductor': return <Inductor size={p.size} />;
    case 'microSd': return <MicroSd t={t} />;
    default: return null;
  }
}
