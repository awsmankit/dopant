// The 3D stage for board figures (lazy-loaded by BoardView.jsx, so three.js is fetched only when a 3D
// board is shown). Two layouts:
//   kind="board"   one board, every figure part clickable, camera presets (angled, top, front);
//   kind="lineup"  several boards on one cutting mat, to the same scale, each board one click target.
// Scene units: 1 = 10 mm. The studio light, shadows and finishes are the hardware3d realism kit's.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Stage3D, Label3D, useReducedMotion } from '../three.jsx';
import { Studio } from '../../hardware3d/realism.jsx';
import Board3D from './Board3D.jsx';
import { LAYOUTS, boardExtent, pickBoxes, undersideDepth } from './layouts.js';

const S = 0.1;

/** Camera position and target for a preset, fitted to the canvas aspect so the board fills the view. */
function presetView(name, box, aspect, fov) {
  const w = box.w;
  const d = box.d;
  const vf = (fov * Math.PI) / 180;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  // Distance at which a w x d footprint fits, seen from a direction tilted `tilt` from vertical.
  // Width fits with a small margin; depth needs more, because the near edge is closer to the camera.
  const fit = (tilt, margin) => {
    const visD = d * Math.cos(tilt) + box.h * Math.sin(tilt);
    return Math.max((1 + (margin - 1) * 0.4) * (w / 2 / Math.tan(hf / 2)), margin * (visD / 2 / Math.tan(vf / 2))) + box.h;
  };
  const target = [0, box.h * 0.25, box.z ?? 0];
  if (name === 'top') {
    const r = fit(0.12, 1.12);
    return { position: [0, r * Math.cos(0.12), (box.z ?? 0) + r * Math.sin(0.12)], target: [0, 0, box.z ?? 0] };
  }
  if (name === 'front') {
    const tilt = 1.25;
    const r = fit(tilt, 1.35);
    return { position: [0, r * Math.cos(tilt) + box.h * 0.3, (box.z ?? 0) + r * Math.sin(tilt)], target: [0, box.h * 0.3, box.z ?? 0] };
  }
  const tilt = 0.82;
  const r = fit(tilt, name === 'lineup' ? 1.12 : 1.42);
  const yaw = name === 'lineup' ? 0 : -0.32;
  return { position: [Math.sin(yaw) * r * Math.sin(tilt), r * Math.cos(tilt), (box.z ?? 0) + Math.cos(yaw) * r * Math.sin(tilt)], target };
}

/** Puts the camera on a preset at first render, then glides to each new preset (stops when the reader orbits). */
function ViewRig({ view, box, fov }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const goal = useRef(null);
  const placed = useRef(false);
  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    if (!controls) return undefined;
    const v = presetView(view.name, box, aspect, fov);
    const g = { pos: new THREE.Vector3(...v.position), target: new THREE.Vector3(...v.target) };
    if (!placed.current || reduced) {
      placed.current = true;
      camera.position.copy(g.pos);
      controls.target.copy(g.target);
      controls.update();
      invalidate();
      return undefined;
    }
    goal.current = g;
    invalidate();
    const stop = () => {
      goal.current = null;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
    // view.n re-triggers the same preset; aspect refits on resize.
  }, [view.name, view.n, aspect, box, fov, controls, camera, invalidate, reduced]);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-5 * Math.min(delta, 0.1));
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.003 && controls.target.distanceTo(g.target) < 0.003) goal.current = null;
    else invalidate();
  });
  return null;
}

/** One board centred on the origin, resting on the stage (its lowest pin tails touch y = 0). */
function SingleBoard({ board: id, selected, onSelect, names, view, fov }) {
  const layout = LAYOUTS[id];
  const [hovered, setHovered] = useState(null);
  const e = useMemo(() => boardExtent(layout), [layout]);
  const lift = undersideDepth(layout);
  const cx = (e.x0 + e.x1) / 2;
  const cz = (e.y0 + e.y1) / 2;
  const box = useMemo(() => ({ w: (e.x1 - e.x0) * S, d: (e.y1 - e.y0) * S, h: (e.top + lift) * S }), [e, lift]);
  const picks = useMemo(() => pickBoxes(layout), [layout]);
  const sel = picks[selected];
  const labelAt = sel && [
    ((sel[0].x0 + sel[0].x1) / 2 - cx) * S,
    (Math.max(...sel.map((b) => b.top)) + lift + 4) * S,
    ((sel[0].y0 + sel[0].y1) / 2 - cz) * S,
  ];
  return (
    <>
      <ViewRig view={view} box={box} fov={fov} />
      <group scale={S}>
        <group position={[-cx, lift, -cz]}>
          <Board3D id={id} selected={selected} hovered={hovered} onPick={onSelect} onHover={setHovered} />
        </group>
      </group>
      {labelAt && names?.[selected] && (
        <Label3D position={labelAt} active>
          {names[selected]}
        </Label3D>
      )}
    </>
  );
}

function drawMat(w, h, k) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2c4d43';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let mm = 0; mm <= Math.max(w, h); mm += 5) {
    const major = mm % 10 === 0;
    ctx.strokeStyle = major ? 'rgba(220,236,226,0.42)' : 'rgba(220,236,226,0.16)';
    ctx.lineWidth = major ? 2 : 1;
    if (mm <= w) {
      ctx.beginPath();
      ctx.moveTo(mm * k, 0);
      ctx.lineTo(mm * k, c.height);
      ctx.stroke();
    }
    if (mm <= h) {
      ctx.beginPath();
      ctx.moveTo(0, mm * k);
      ctx.lineTo(c.width, mm * k);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(230,242,234,0.75)';
  ctx.font = `600 ${3.2 * k}px sans-serif`;
  ctx.fillText('10 mm grid', 2.2 * k, c.height - 2.2 * k);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const GAP = 16; // mm between boards

/**
 * Boards side by side, front edges on one line, each turned by `turn` (degrees clockwise from above, as
 * in kit/boards/BoardImage.jsx) and resting on a cutting mat with a 10 mm grid.
 */
function Lineup({ boards, selected, onSelect, view, fov }) {
  const [hovered, setHovered] = useState(null);
  const placed = useMemo(() => {
    const items = boards.map((b) => {
      const l = LAYOUTS[b.layout];
      const side = Math.abs(b.turn ?? 0) === 90;
      return { ...b, l, fw: side ? l.h : l.w, fd: side ? l.w : l.h, lift: undersideDepth(l) };
    });
    const total = items.reduce((a, it) => a + it.fw, 0) + GAP * (items.length - 1);
    return items.map((it, i) => {
      const before = items.slice(0, i).reduce((a, o) => a + o.fw + GAP, 0);
      return { ...it, xc: -total / 2 + before + it.fw / 2, zc: -it.fd / 2 };
    });
  }, [boards]);
  const span = placed.reduce((a, it) => a + it.fw, 0) + GAP * (placed.length - 1);
  const depth = Math.max(...placed.map((it) => it.fd));
  const mat = useMemo(() => {
    const w = Math.ceil((span + 30) / 10) * 10;
    const h = Math.ceil((depth + 34) / 10) * 10;
    return { w, h, tex: drawMat(w, h, 8) };
  }, [span, depth]);
  useEffect(() => () => mat.tex.dispose(), [mat]);
  const box = useMemo(() => ({ w: (span + 12) * S, d: (depth + 20) * S, h: 1.4, z: (-depth / 2 + 4) * S }), [span, depth]);
  return (
    <>
      <ViewRig view={view} box={box} fov={fov} />
      <group scale={S}>
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, -depth / 2 + 4]} receiveShadow>
          <planeGeometry args={[mat.w, mat.h]} />
          <meshStandardMaterial map={mat.tex} roughness={0.85} />
        </mesh>
        {placed.map((it) => (
          <group key={it.key} position={[it.xc, it.lift, it.zc]} rotation-y={(-(it.turn ?? 0) * Math.PI) / 180}>
            <group position={[-it.l.w / 2, 0, -it.l.h / 2]}>
              <Board3D id={it.layout} maxPx={1024} pickMode="board" boardPick={it.key} selected={selected} hovered={hovered} onPick={onSelect} onHover={setHovered} />
            </group>
          </group>
        ))}
      </group>
      {placed.map((it) => (
        <Label3D key={it.key} position={[it.xc * S, 0.05, 0.75]} active={selected === it.key} onClick={() => onSelect(it.key)}>
          {it.label}
        </Label3D>
      ))}
    </>
  );
}

/**
 * kind 'board': { board, selected, onSelect, names, view }; kind 'lineup': { boards: [{ key, layout,
 * turn, label }], selected, onSelect, view }. `view`: { name: 'angle' | 'top' | 'front' | 'lineup', n }.
 */
export default function BoardScene({ kind = 'board', label, view, narrow, ...rest }) {
  const fov = narrow ? 34 : 30;
  const span = kind === 'lineup' ? 16 : 7;
  return (
    <Stage3D
      camera={{ position: [0, 10, 12], fov }}
      label={label}
      minDistance={kind === 'lineup' ? 4 : 2}
      maxDistance={kind === 'lineup' ? 60 : 30}
      studio={<Studio span={span} shadowY={0.001} contact={0.55} contactScale={span * 2.4} contactFar={2} shadowSize={kind === 'lineup' ? 1024 : 2048} />}
    >
      {kind === 'lineup' ? <Lineup view={view} fov={fov} {...rest} /> : <SingleBoard view={view} fov={fov} {...rest} />}
    </Stage3D>
  );
}
