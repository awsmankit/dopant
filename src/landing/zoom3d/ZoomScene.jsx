// The 3D "Zoom in" stage: one Vega 10 graphics card at true scale, from the whole board down to its
// transistors in one continuous zoom. Loaded lazily by ../ZoomStory.jsx; it shares the three.js chunk
// with the hero.
//
// How the scale works: see zoomPath.js. Each level of detail (board, package, die surface +
// transistors) lives in its own group, in its own units (mm or nm) about its own origin; every frame
// the rig places each group relative to the current focus in 64-bit JavaScript numbers and hides the
// levels that would be too big or too small to matter, so nothing is drawn at an impossible size.
import { useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Studio } from '../../figures/hardware3d/realism.jsx';
import { ORIGINS, PKG, DIE } from './vega10.js';
import { FRAMES, RADIUS, FOV, frameAt } from './zoomPath.js';
import { ZoomState } from './state.js';
import Board from './Board.jsx';
import Package from './Package.jsx';
import DieSurface from './DieSurface.jsx';
import FinFets from './FinFets.jsx';

const DEG = Math.PI / 180;
const BG = '#141a24';
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Places a level group: origin (mm) relative to the focus, `unit` mm per local unit. */
function place(group, origin, unit, f, visible = true) {
  if (!group) return;
  group.visible = visible;
  group.position.set((origin[0] - f.focus[0]) * f.s, (origin[1] - f.focus[1]) * f.s, (origin[2] - f.focus[2]) * f.s);
  group.scale.setScalar(unit * f.s);
}

// The outline of where the next step dives in, drawn over the model at each resting step.
const LENSES = [
  { origin: [ORIGINS.package[0], PKG.zHeight + 0.2, ORIGINS.package[2]], w: PKG.size + 2, d: PKG.size + 2 },
  { origin: [ORIGINS.die[0], PKG.zHeight + 0.02, ORIGINS.die[2]], w: DIE.w + 0.8, d: DIE.d + 0.8 },
  { origin: [ORIGINS.spot[0], PKG.zHeight, ORIGINS.spot[2]], w: 1.2, d: 1.2 },
];

function Lens({ live, index }) {
  const group = useRef(null);
  const bars = useRef([]);
  const { origin, w, d } = LENSES[index];
  useFrame(() => {
    const g = group.current;
    const f = live.current.frame;
    if (!g || !f) return;
    const o = live.current.reduced ? (Math.round(f.p) === index ? 1 : 0) : 1 - smooth(0.06, 0.28, Math.abs(f.p - index));
    place(g, origin, 1, f, o > 0.01);
    if (o <= 0.01) return;
    const t = 0.022 / f.s; // about 3 px at any zoom, in mm
    const spots = [
      [0, -d / 2, w + t, t],
      [0, d / 2, w + t, t],
      [w / 2, 0, t, d + t],
      [-w / 2, 0, t, d + t],
    ];
    bars.current.forEach((bar, i) => {
      const [x, z, sx, sz] = spots[i];
      bar.position.set(x, 0, z);
      bar.scale.set(sx, t * 0.2, sz);
      bar.material.opacity = o * 0.95;
    });
  });
  return (
    <group ref={group}>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            bars.current[i] = el;
          }}
          renderOrder={10}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#f0b323" transparent depthTest={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Rig({ progressRef, state, levels, reduced }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const cur = useRef(null);
  const fog = useRef(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const target = progressRef.current;
    const st = state.current;
    let moving = false;
    if (reduced || cur.current === null) cur.current = target;
    else {
      cur.current = THREE.MathUtils.damp(cur.current, target, 3.4, dt);
      if (Math.abs(cur.current - target) < 0.0005) cur.current = target;
      else moving = true;
    }
    if (moving) st.relax(dt);
    const f = { ...frameAt(cur.current), p: cur.current };
    st.setZoom(
      f,
      smooth(Math.log(FRAMES[1].s * 1.25), Math.log(FRAMES[2].s * 0.97), Math.log(f.s)),
      smooth(Math.log(FRAMES[3].s / 6), Math.log(FRAMES[3].s / 1.6), Math.log(f.s)),
      reduced,
    );

    const el = Math.min(88, Math.max(8, f.el + st.pitch)) * DEG;
    const az = (f.az + st.yaw) * DEG;
    camera.position.set(RADIUS * Math.cos(el) * Math.sin(az), RADIUS * Math.sin(el), RADIUS * Math.cos(el) * Math.cos(az));
    camera.lookAt(0, 0, 0);

    const { board, pkg, nm } = levels;
    // Levels of detail: the board is gone once the view is under 2 mm wide, the package under 0.1 mm;
    // the transistors rise out of the die drawing below a view about 4 µm wide (FinFets.jsx).
    place(board.current, ORIGINS.board, 1, f, f.s < 3);
    place(pkg.current, ORIGINS.package, 1, f, f.s < 60);
    place(nm.current, ORIGINS.spot, 1e-6, f);
    // Fog only at the transistors, where the patch ends behind the focus.
    if (fog.current) {
      fog.current.near = f.s > 600 ? 13 : 1e4;
      fog.current.far = f.s > 600 ? 27 : 2e4;
    }
    if (st.takeDirty() || moving) invalidate();
  }, -1);
  return <fog ref={fog} attach="fog" args={[BG, 1e4, 2e4]} />;
}

/** Calls onReady once the first frame with every texture created has been drawn. */
function Ready({ onReady }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => onReady?.());
  });
  return null;
}

export default function ZoomScene({ progressRef, wakeRef, reduced, selected, onPick, onReady, label }) {
  const live = useRef(null);
  if (live.current === null) live.current = new ZoomState();
  const levels = { board: useRef(null), pkg: useRef(null), nm: useRef(null) };
  const invalidateRef = useRef(null);
  const [small] = useState(() => window.innerWidth < 700);

  // Drag to turn: mouse turns and tilts; touch only turns, so vertical swipes still scroll the page.
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const touch = e.pointerType === 'touch';
    let x = e.clientX;
    let y = e.clientY;
    const move = (m) => {
      const dx = m.clientX - x;
      const dy = m.clientY - y;
      x = m.clientX;
      y = m.clientY;
      live.current.dragging = true;
      live.current.turn(-dx * 0.25, touch ? 0 : dy * 0.2);
      invalidateRef.current?.();
    };
    const up = () => {
      live.current.dragging = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (!step) return;
    e.preventDefault();
    live.current.turn(step[0], step[1]);
    invalidateRef.current?.();
  };

  return (
    <div
      className="zs3"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="img"
      aria-label={label}
      aria-roledescription="3D model, arrow keys turn it"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, small ? 1.5 : 1.75]}
        camera={{ fov: FOV, near: 0.5, far: 80, position: [0, 6, 8] }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(state) => {
          invalidateRef.current = state.invalidate;
          wakeRef.current = state.invalidate; // eslint-disable-line react/immutability
        }}
        onPointerMissed={(e) => {
          if (e.type === 'click') onPick(null);
        }}
      >
        <Rig progressRef={progressRef} state={live} levels={levels} reduced={reduced} />
        <Studio shadowY={0} span={7} exposure={1.2} contact={0} shadowSize={small ? 1024 : 2048} />
        <group ref={levels.board}>
          <Board selected={selected} onPick={onPick} />
        </group>
        <group ref={levels.pkg}>
          <Package selected={selected} onPick={onPick} />
        </group>
        <group ref={levels.nm}>
          <DieSurface live={live} selected={selected} onPick={onPick} />
          <FinFets live={live} selected={selected} onPick={onPick} />
        </group>
        {[0, 1, 2].map((i) => (
          <Lens key={i} live={live} index={i} />
        ))}
        <Ready onReady={onReady} />
      </Canvas>
    </div>
  );
}

