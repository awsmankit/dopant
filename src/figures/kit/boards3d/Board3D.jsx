// One development board in 3D, in millimetres (board top-left corner at the origin, x right, z = the
// art's y down the board, y up; the top surface at y = 0). The PCB is a slab of the board's real
// thickness cut to its outline, with holes; its top shows the board's own artwork (artTexture.js). Parts
// come from parts.jsx at the positions in layouts.js. Clickable areas are invisible boxes around each
// part's footprint, grouped by figure part; the selected part gets an accent outline.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { ui } from '../theme.js';
import { LAYOUTS, outlinePoints, pickBoxes, boardExtent } from './layouts.js';
import { useBoardArt } from './artTexture.js';
import { M, cylGeo } from './materials.js';
import { PartModel, Inst } from './parts.jsx';

const TAU = Math.PI * 2;

/** The outline as a dense polyline in art coordinates: rounded corners and castellation notches. */
function outlinePolyline(layout) {
  const pts = outlinePoints(layout);
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i];
    if (!r) {
      out.push([x, y]);
      continue;
    }
    const [px, py] = pts[(i + n - 1) % n];
    const [nx, ny] = pts[(i + 1) % n];
    const a = Math.hypot(px - x, py - y);
    const b = Math.hypot(nx - x, ny - y);
    const p0 = [x + ((px - x) / a) * r, y + ((py - y) / a) * r];
    const p1 = [x + ((nx - x) / b) * r, y + ((ny - y) / b) * r];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      // quadratic Bézier through the corner: close to a circular fillet
      out.push([(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * x + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * y + t * t * p1[1]]);
    }
  }
  const c = layout.castellated;
  if (!c) return out;
  // Insert half-hole notches along the left (x = 0) and right (x = w) edges.
  const notch = (ex, yc, inward) => {
    const seg = [];
    for (let k = 0; k <= 10; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / 10;
      seg.push([ex + inward * Math.cos(a) * c.r, yc + Math.sin(a) * c.r]);
    }
    return seg;
  };
  const ys = Array.from({ length: c.n }, (_, i) => c.first + i * c.pitch);
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    const b = out[(i + 1) % out.length];
    res.push(a);
    if (Math.abs(a[0] - layout.w) < 1e-6 && Math.abs(b[0] - layout.w) < 1e-6 && b[1] > a[1]) {
      for (const y of ys) if (y > a[1] && y < b[1]) res.push(...notch(layout.w, y, -1));
    }
    if (Math.abs(a[0]) < 1e-6 && Math.abs(b[0]) < 1e-6 && b[1] < a[1]) {
      for (const y of [...ys].reverse()) if (y < a[1] && y > b[1]) res.push(...notch(0, y, 1).reverse());
    }
  }
  return res;
}

function boardShape(layout) {
  const poly = outlinePolyline(layout);
  const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)));
  for (const h of layout.holes) {
    const path = new THREE.Path();
    path.absarc(h.x, -h.y, h.d / 2, 0, TAU, true);
    shape.holes.push(path);
  }
  return shape;
}

/** The PCB: slab with plain mask on the underside and FR-4 edges, the artwork on top, plated holes. */
function Pcb({ layout, art }) {
  const t = layout.thickness;
  const { slab, top } = useMemo(() => {
    const shape = boardShape(layout);
    const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 16 });
    const topGeo = new THREE.ShapeGeometry(shape, 16);
    const pos = topGeo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[2 * i] = pos.getX(i) / layout.w;
      uv[2 * i + 1] = 1 + pos.getY(i) / layout.h;
    }
    topGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return { slab: slabGeo, top: topGeo };
  }, [layout, t]);
  useEffect(() => () => {
    slab.dispose();
    top.dispose();
  }, [slab, top]);

  const maskMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: art?.mask ?? layout.mask, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    [art, layout.mask],
  );
  const topMat = useMemo(
    () =>
      art
        ? new THREE.MeshPhysicalMaterial({ map: art.map, roughnessMap: art.orm, metalnessMap: art.orm, roughness: 1, metalness: 1, clearcoat: 0.45, clearcoatRoughness: 0.28 })
        : new THREE.MeshPhysicalMaterial({ color: layout.mask, roughness: 0.4, clearcoat: 0.7 }),
    [art, layout.mask],
  );
  useEffect(() => () => {
    maskMat.dispose();
    topMat.dispose();
  }, [maskMat, topMat]);

  const plated = useMemo(() => layout.holes.filter((h) => h.d <= 3).map((h) => [h.x, -t / 2, h.y, h.d]), [layout, t]);
  const groups = useMemo(() => {
    const by = new Map();
    for (const [x, y, z, d] of plated) {
      if (!by.has(d)) by.set(d, []);
      by.get(d).push([x, y, z]);
    }
    return [...by.entries()];
  }, [plated]);
  const castell = useMemo(() => {
    const c = layout.castellated;
    if (!c) return [];
    const out = [];
    for (let i = 0; i < c.n; i++) {
      const y = c.first + i * c.pitch;
      out.push([0, -t / 2, y, 0], [layout.w, -t / 2, y, Math.PI]);
    }
    return out;
  }, [layout, t]);
  const m = M();

  return (
    <group>
      <mesh geometry={slab} rotation-x={-Math.PI / 2} position-y={-t} material={[maskMat, m.fr4]} castShadow receiveShadow />
      <mesh geometry={top} rotation-x={-Math.PI / 2} position-y={0.002} material={topMat} receiveShadow />
      {groups.map(([d, pts]) => (
        <Inst key={d} geo={cylGeo(d / 2 + 0.01, d / 2 + 0.01, t + 0.01, 20, true)} m={(layout.art === 'pi4' || layout.art === 'pi5') ? m.tin : m.gold} pts={pts} shadow={false} />
      ))}
      {castell.length > 0 && (
        <Inst geo={cylGeo(layout.castellated.r + 0.01, layout.castellated.r + 0.01, t + 0.01, 12, true, 0, Math.PI)} m={m.gold} pts={castell} shadow={false} />
      )}
    </group>
  );
}

const HALO = { color: ui.accent, transparent: true, opacity: 0.16, depthWrite: false };
const PAD = 0.7;

/** An accent box around a footprint (selection or hover). */
function Halo({ b, strong }) {
  const w = b.x1 - b.x0 + 2 * PAD;
  const d = b.y1 - b.y0 + 2 * PAD;
  const h = b.top - b.bottom + 2 * PAD;
  return (
    <mesh position={[(b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.y0 + b.y1) / 2]} renderOrder={5} raycast={() => null}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial {...HALO} opacity={strong ? 0.07 : 0.04} />
      <Edges color={ui.accent} lineWidth={strong ? 2.5 : 1.5} />
    </mesh>
  );
}

const HIT = new THREE.MeshBasicMaterial({ visible: false });

/**
 * A board. `pickMode`: 'parts' (each figure part clickable) or 'board' (the whole board is one target,
 * id `boardPick`). `selected` / `hovered`: the current ids. `onPick(id)`, `onHover(id | null)`.
 */
export default function Board3D({ id, maxPx = 2048, pickMode = 'parts', boardPick, selected, hovered, onPick, onHover, showHalo = true }) {
  const layout = LAYOUTS[id];
  const art = useBoardArt(id, maxPx);
  const gl = useThree((s) => s.gl);
  const t = layout.thickness;
  const picks = useMemo(() => {
    if (pickMode === 'board') {
      const e = boardExtent(layout);
      return { [boardPick ?? id]: [{ ...e, bottom: Math.max(e.bottom, -t - 1) }] };
    }
    return pickBoxes(layout);
  }, [layout, pickMode, boardPick, id, t]);

  const handlers = (pid) => ({
    onClick: (e) => {
      if (e.delta > 6) return;
      e.stopPropagation();
      onPick?.(pid);
    },
    onPointerOver: (e) => {
      e.stopPropagation();
      gl.domElement.style.cursor = 'pointer';
      onHover?.(pid);
    },
    onPointerOut: () => {
      gl.domElement.style.cursor = '';
      onHover?.(null);
    },
  });

  return (
    <group>
      <Pcb layout={layout} art={art} />
      {layout.parts.map((p, i) => (
        <group key={i} position={[p.at[0], 0, p.at[1]]} rotation-y={(-(p.rot ?? 0) * Math.PI) / 180}>
          <PartModel p={p} art={art} t={t} />
        </group>
      ))}
      {Object.entries(picks).map(([pid, boxes]) =>
        boxes.map((b, i) => (
          <mesh
            key={`${pid}${i}`}
            material={HIT}
            position={[(b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.y0 + b.y1) / 2]}
            {...handlers(pid)}
          >
            <boxGeometry args={[b.x1 - b.x0 + 2 * PAD, b.top - b.bottom + 2 * PAD, b.y1 - b.y0 + 2 * PAD]} />
          </mesh>
        )),
      )}
      {showHalo && selected && picks[selected]?.map((b, i) => <Halo key={`s${i}`} b={b} strong />)}
      {showHalo && hovered && hovered !== selected && picks[hovered]?.map((b, i) => <Halo key={`h${i}`} b={b} />)}
    </group>
  );
}
