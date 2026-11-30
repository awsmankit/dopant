import { useCallback, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { Stage3D, Label3D } from '../kit/three.jsx';
import { ui, signal as sig } from '../kit/theme.js';
import { ExplodeLayer, GridInstances, CameraRig, PartList, PathLine, ButtonRow, DetailCard, ControlPanel } from './sceneKit.jsx';
import { partState, useDriver, useLift, useNarrow, rowStyle } from './sceneHooks.js';
import { RealBox, RealMat, Studio } from './realism.jsx';
import { finish, section, useCutFace, usePhotoTexture } from './realismKit.js';
import dieTopPhoto from './fiji-die-top.webp';
import { PARTS, TOP_INDEX, LADDER, PATHS, connectionInfo } from './packageStack.js';

// A 2.5D package cut in half through the middle, so the front face is the cross-section. Layers can be
// dragged apart. Units are arbitrary and every thickness is exaggerated; see the `illustrative` note.

const GAP = 0.42; // explode spacing per index
const DEPTH = 2.6; // depth of the half model (z from -DEPTH to 0)
const LIFT = (TOP_INDEX * GAP) / 2; // keep the camera on the middle of the stack as it grows
const TARGET = [0, 0.9, -1.1];
const VIEWS = {
  perspective: { position: [6.3, 5.0, 9.6], target: TARGET },
  section: { position: [0, 1.3, 11.4], target: TARGET },
  top: { position: [0, 11.5, 3.2], target: [0, 0.6, -1.2] },
};
// Narrow screens: the same views from further away, so the full width of the package fits.
const farther = (v, k) => ({ ...v, position: v.position.map((c, i) => v.target[i] + (c - v.target[i]) * k) });
const VIEWS_NARROW = Object.fromEntries(Object.entries(VIEWS).map(([key, v]) => [key, farther(v, 1.08)]));

// Assembled heights (y) of each layer.
const Y = {
  balls: 0.12,
  subBot: 0.24,
  subTop: 0.64,
  c4: 0.69,
  intBot: 0.74,
  intTop: 0.92,
  micro: 0.945,
  dieBot: 0.97,
  dieTop: 1.52,
  timTop: 1.56,
  lidTop: 1.7,
};
const HBM_X = 1.6;
const HBM_W = 1.0;
const HBM_D = 1.2;
const LOGIC_W = 1.9;
const LOGIC_D = 2.1;
const DRAM_H = 0.05;
const DRAM_GAP = 0.0094;
const BASE_H = 0.075;

// ---------- cut-face textures (drawn in code; illustrative) ----------

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Each draw runs three times (colour, metalness, roughness): paint with ctx.fillStyle = ink(S.x).
const S = section;

function drawSubstrateFace(ctx, w, h, ink) {
  const rnd = seeded(7);
  ctx.fillStyle = ink(S.core); // glass-fibre core laminate
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink(S.buildUp); // build-up dielectric
  ctx.fillRect(0, 0, w, h * 0.32);
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  ctx.fillStyle = ink(S.solderMask);
  ctx.fillRect(0, 0, w, h * 0.05);
  ctx.fillRect(0, h * 0.95, w, h * 0.05);
  ctx.fillStyle = ink(S.copper);
  for (const y of [0.09, 0.17, 0.25, 0.73, 0.81, 0.89]) {
    let x = 0;
    while (x < w) {
      const len = 30 + rnd() * 160;
      if (rnd() > 0.25) ctx.fillRect(x, y * h, len, h * 0.035);
      x += len + 6 + rnd() * 20;
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = (i + 0.5) * (w / 18);
    ctx.fillRect(x - 5, h * 0.3, 10, h * 0.4); // plated through-holes in the core
  }
}

function drawInterposerFace(ctx, w, h, ink) {
  ctx.fillStyle = ink(S.silicon);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink(S.dielectric); // wiring layers (dielectric) on top
  ctx.fillRect(0, 0, w, h * 0.32);
  const xOf = (x) => ((x + 2.35) / 4.7) * w;
  ctx.fillStyle = ink(S.copper);
  for (const y of [0.05, 0.14, 0.23]) {
    for (let x = 0; x < w; x += 22) ctx.fillRect(x, y * h, 13, h * 0.05);
  }
  // long die-to-die wires (processor to HBM), the reason the interposer exists
  ctx.fillStyle = ink(S.copperDark);
  for (const [a, b] of [[0.55, 1.2], [-1.2, -0.55]]) ctx.fillRect(xOf(a), h * 0.14, xOf(b) - xOf(a), h * 0.07);
  // TSVs every 0.3 units
  ctx.fillStyle = ink(S.copper);
  for (let x = -2.2; x <= 2.21; x += 0.3) ctx.fillRect(xOf(x) - 5, h * 0.32, 10, h * 0.68);
}

function drawLogicFace(ctx, w, h, ink) {
  ctx.fillStyle = ink(S.silicon);
  ctx.fillRect(0, 0, w, h);
  // face-down: transistors and wiring are at the bottom
  const band = [S.siliconDark, S.copper, S.lowK, S.copper, S.lowK];
  band.forEach((c, i) => {
    ctx.fillStyle = ink(c);
    ctx.fillRect(0, h * (0.86 + i * 0.028), w, h * 0.026);
  });
}

function drawDramFace(ctx, w, h, ink) {
  ctx.fillStyle = ink(S.silicon);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink(S.lowK);
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.fillStyle = ink(S.copper);
  for (let i = 0; i < 7; i++) ctx.fillRect((i + 0.5) * (w / 7) - 4, 0, 8, h);
}

// ---------- geometry helpers ----------

function Shapes({ id, state, tex }) {
  const F = finish;
  const shadow = { castShadow: true, receiveShadow: true };
  switch (id) {
    case 'balls':
      return (
        <GridInstances nx={14} nz={6} pitch={0.4} y={Y.balls} z0={-1.3} {...shadow}>
          <sphereGeometry args={[0.12, 24, 16]} />
          <RealMat state={state} {...F.solder} />
        </GridInstances>
      );
    case 'substrate':
      return <RealBox size={[6, Y.subTop - Y.subBot, DEPTH]} y={Y.subBot} state={state} face={tex.substrate} look={F.substrate} radius={0.03} />;
    case 'c4':
      return (
        <>
          <GridInstances nx={28} nz={15} pitch={0.16} y={Y.c4} z0={-1.24} {...shadow}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <RealMat state={state} {...F.solder} />
          </GridInstances>
          <RealBox size={[4.7, 0.1, 2.5]} y={Y.subTop} state={state} look={F.underfill} />
        </>
      );
    case 'interposer':
      return <RealBox size={[4.7, Y.intTop - Y.intBot, 2.5]} y={Y.intBot} state={state} face={tex.interposer} look={F.interposer} />;
    case 'micro':
      return (
        <>
          {[
            { nx: 25, nz: 27, x0: 0, z0: -1.05 },
            { nx: 13, nz: 15, x0: HBM_X, z0: -0.6 },
            { nx: 13, nz: 15, x0: -HBM_X, z0: -0.6 },
          ].map((g, i) => (
            <GridInstances key={i} nx={g.nx} nz={g.nz} pitch={0.075} y={Y.micro} x0={g.x0} z0={g.z0} {...shadow}>
              <cylinderGeometry args={[0.022, 0.022, 0.05, 10]} />
              <RealMat state={state} {...F.copper} />
            </GridInstances>
          ))}
          <RealBox size={[LOGIC_W, 0.05, LOGIC_D]} y={Y.intTop} state={state} look={F.underfill} />
          <RealBox size={[HBM_W, 0.05, HBM_D]} x={HBM_X} y={Y.intTop} state={state} look={F.underfill} />
          <RealBox size={[HBM_W, 0.05, HBM_D]} x={-HBM_X} y={Y.intTop} state={state} look={F.underfill} />
        </>
      );
    case 'logic':
      return <RealBox size={[LOGIC_W, Y.dieTop - Y.dieBot, LOGIC_D]} y={Y.dieBot} state={state} face={tex.logic} look={F.silicon} top={tex.dieTop} />;
    case 'hbm':
      return (
        <>
          {[HBM_X, -HBM_X].map((x) => (
            <group key={x}>
              <RealBox size={[HBM_W, BASE_H, HBM_D]} x={x} y={Y.dieBot} state={state} face={tex.dram} look={F.silicon} />
              {Array.from({ length: 8 }, (_, i) => (
                <RealBox
                  key={i}
                  size={[HBM_W, DRAM_H, HBM_D]}
                  x={x}
                  y={Y.dieBot + BASE_H + DRAM_GAP + i * (DRAM_H + DRAM_GAP)}
                  state={state}
                  face={tex.dram}
                  look={F.silicon}
                />
              ))}
            </group>
          ))}
        </>
      );
    case 'tim':
      return (
        <>
          <RealBox size={[LOGIC_W, Y.timTop - Y.dieTop, LOGIC_D]} y={Y.dieTop} state={state} look={F.indium} />
          {[HBM_X, -HBM_X].map((x) => (
            <RealBox key={x} size={[HBM_W, Y.timTop - Y.dieTop, HBM_D]} x={x} y={Y.dieTop} state={state} look={F.indium} />
          ))}
        </>
      );
    case 'lid': {
      const lid = { state, look: F.lid, radius: 0.04 };
      return (
        <>
          <RealBox size={[5.8, Y.lidTop - Y.timTop, 2.55]} y={Y.timTop} {...lid} />
          {[-2.84, 2.84].map((x) => (
            <RealBox key={x} size={[0.12, Y.timTop - Y.subTop, 2.55]} x={x} y={Y.subTop} {...lid} />
          ))}
          <RealBox size={[5.8, Y.timTop - Y.subTop, 0.12]} y={Y.subTop} z={-2.43} {...lid} />
        </>
      );
    }
    default:
      return null;
  }
}

// Where each part's label sits (assembled coordinates).
const LABEL_AT = {
  balls: [2.75, Y.balls, -1.3],
  substrate: [3.1, 0.44, -1.3],
  c4: [2.45, Y.c4, -1.3],
  interposer: [2.45, 0.83, -1.3],
  micro: [2.2, Y.micro, -0.6],
  logic: [0, 1.25, 0.1],
  hbm: [HBM_X, Y.dieTop + 0.18, 0.1],
  tim: [2.2, Y.timTop - 0.02, -0.6],
  lid: [2.95, Y.lidTop - 0.05, -1.3],
};

// Paths drawn on the cut face: [x, y (assembled), explode index].
const PATH_POINTS = {
  signal: [
    [
      [0.7, 1.15, 5],
      [0.7, Y.micro, 4],
      [0.7, 0.88, 3],
      [1.35, 0.88, 3],
      [1.35, Y.micro, 4],
      [1.35, 1.01, 5],
      [1.35, 1.34, 5],
    ],
  ],
  power: [
    [
      [-1.7, -0.55, 0],
      [-1.7, Y.balls, 0],
      [-1.7, 0.44, 1],
      [-0.4, 0.44, 1],
      [-0.4, Y.c4, 2],
      [-0.4, 0.83, 3],
      [-0.4, Y.micro, 4],
      [-0.4, 1.2, 5],
    ],
  ],
  heat: [-HBM_X, 0, HBM_X].map((x) => [
    [x, 1.3, 5],
    [x, 1.54, 6],
    [x, 1.63, 7],
    [x, 2.25, 7],
  ]),
};
const PATH_COLOR = { signal: ui.blue, power: ui.bad, heat: sig.current };

function Scene({ explode, setExplode, selected, onSelect, hovered, onHover, path, view, showLabels }) {
  const groups = useRef({});
  const updaters = useRef(new Set());
  const [liftRef, applyLift] = useLift();
  const register = useCallback((fn) => {
    updaters.current.add(fn);
    return () => updaters.current.delete(fn);
  }, []);

  const tex = {
    substrate: useCutFace(1536, 102, drawSubstrateFace),
    interposer: useCutFace(2048, 80, drawInterposerFace),
    logic: useCutFace(512, 148, drawLogicFace),
    dram: useCutFace(512, 26, drawDramFace),
    dieTop: usePhotoTexture(dieTopPhoto),
  };

  useDriver(
    explode,
    (t) => {
      for (const p of PARTS) {
        const g = groups.current[p.id];
        if (g) g.position.y = p.index * GAP * t;
      }
      applyLift(LIFT * t);
      updaters.current.forEach((fn) => fn(t));
    },
    { from: 0 },
  );

  return (
    <>
      <CameraRig view={view} liftRef={liftRef} />
      {PARTS.map((p) => (
        <ExplodeLayer
          key={p.id}
          id={p.id}
          groups={groups}
          explode={explode}
          setExplode={setExplode}
          travel={p.index * GAP}
          onSelect={onSelect}
          onHover={onHover}
        >
          <Shapes id={p.id} state={partState(p.id, selected, hovered)} tex={tex} />
          {(showLabels || selected === p.id) && (
            <Label3D position={LABEL_AT[p.id]} active={selected === p.id} tone={selected && selected !== p.id ? 'muted' : 'default'} onClick={() => onSelect(p.id)}>
              {p.short}
              {connectionInfo(p.id) ? ` · ${connectionInfo(p.id).pitch}` : ''}
            </Label3D>
          )}
        </ExplodeLayer>
      ))}
      {path !== 'none' &&
        PATH_POINTS[path].map((pts, i) => <PathLine key={`${path}-${i}`} points={pts} color={PATH_COLOR[path]} register={register} gap={GAP} />)}
    </>
  );
}

export default function PackageCrossSection() {
  const [explode, setExplode] = useState(0.35);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [path, setPath] = useState('none');
  const [view, setView] = useState(null);
  const narrow = useNarrow();
  const select = useCallback((id) => setSelected((s) => (s === id ? null : id)), []);
  const part = PARTS.find((p) => p.id === selected);
  const conn = connectionInfo(selected);
  const views = narrow ? VIEWS_NARROW : VIEWS;
  const go = (key) => setView({ ...views[key], n: Date.now() });

  return (
    <FigureFrame
      title="Inside a 2.5D package: dies and HBM on a silicon interposer"
      kind="3d"
      aspect={narrow ? '1 / 1' : '16 / 10'}
      hint="Drag any layer upward to pull the package apart, and click a part to name it. Then switch on a path."
      caption="Every step up the stack, the connections get finer: board balls about 1 mm apart, C4 bumps 100 to 130 µm, micro-bumps 25 to 55 µm. Only the interposer's fine wiring can carry the thousand-plus wires between processor and memory."
      illustrative="the package is cut in half to show the section, thicknesses are exaggerated many times, and the bump and ball counts are far smaller than in a real package. It is not any specific product. The processor's top shows a real die photo of AMD's Fiji GPU (Fritzchens Fritz, CC0) for look only: it is not this chip's layout, and in a real package that face points down, so from above you would see plain silicon."
      description={`A 2.5D package cut in half, shown in 3D. From the bottom: solder balls (about 1 mm pitch), the organic package substrate, C4 bumps with underfill (100 to 130 µm pitch, 59 to 100 per mm²), the silicon interposer with wiring layers and through-silicon vias, micro-bumps with underfill (25 to 55 µm pitch, 331 to 1,600 per mm²), then a processor die in the centre with an HBM stack on each side (8 DRAM dies on a base die), a thermal interface layer and a metal lid. The layers are currently ${Math.round(explode * 100)} % pulled apart.${part ? ` Selected: ${part.name}.` : ''}${path !== 'none' ? ` ${PATHS[path].text}` : ''}`}
      controls={
        <ControlPanel>
          <div style={{ ...rowStyle, gap: 8 }}>
            {LADDER.map((l) => (
              <Readout key={l.id} label={`${l.name}: ${l.pitch}`} value={l.density} tone={selected === l.id ? 'good' : undefined} />
            ))}
          </div>
          <div style={{ ...rowStyle, gap: 16 }}>
            <Segmented
              label="Show a path"
              value={path}
              onChange={setPath}
              options={[{ value: 'none', label: 'None' }, ...Object.entries(PATHS).map(([value, p]) => ({ value, label: p.label }))]}
            />
            <ButtonRow
              label="Stack"
              items={[
                { label: 'Put together', onClick: () => setExplode(0), active: explode === 0 },
                { label: 'Pull apart', onClick: () => setExplode(1), active: explode === 1 },
              ]}
            />
            <ButtonRow
              label="View"
              items={[
                { label: 'Perspective', onClick: () => go('perspective') },
                { label: 'Cut face', onClick: () => go('section') },
                { label: 'Top', onClick: () => go('top') },
              ]}
            />
          </div>
          <PartList parts={PARTS} selected={selected} onSelect={setSelected} />
          {path !== 'none' && (
            <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: PATH_COLOR[path] === sig.current ? '#8a5a00' : PATH_COLOR[path] }}>
              {PATHS[path].text}
            </p>
          )}
          <DetailCard part={part} empty="Click a part in the model, or pick one above, to see what it does.">
            {conn && (
              <>
                {' '}
                <strong>
                  Pitch {conn.pitch}, so {conn.density}.
                </strong>
              </>
            )}
          </DetailCard>
        </ControlPanel>
      }
    >
      <Stage3D key={narrow ? 'n' : 'w'} studio={<Studio />} camera={{ position: views.perspective.position, fov: 30 }} target={TARGET} minDistance={4} maxDistance={22} label="3D model of a 2.5D chip package cut in half. Drag a layer up to pull the stack apart; drag elsewhere to rotate. The buttons below do the same with a keyboard.">
        <Scene
          explode={explode}
          setExplode={setExplode}
          selected={selected}
          onSelect={select}
          hovered={hovered}
          onHover={setHovered}
          path={path}
          view={view}
          showLabels={explode >= 0.3 && !narrow}
        />
      </Stage3D>
    </FigureFrame>
  );
}
