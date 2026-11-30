import { useCallback, useRef, useState } from 'react';
import * as THREE from 'three';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { Stage3D, Label3D } from '../kit/three.jsx';
import { ExplodeLayer, Pick, CameraRig, PartList, ButtonRow, DetailCard, ControlPanel } from './sceneKit.jsx';
import { partState, useDriver, useCanvasTexture, useLift, useNarrow, rowStyle } from './sceneHooks.js';
import { RealMat, Studio } from './realism.jsx';
import { finish as F, weaveMap } from './realismKit.js';
import { LAYERS, VIAS, BOARD_MM, viaSpans, viaConnects, viaVisibleFrom, layerDetail, nominalMicron } from './pcbStackup.js';

// A piece of a 4-layer board cut through a row of vias, so the front face is a microsection. Layers can
// be peeled apart. Thicknesses are exaggerated (copper especially) and the geometry is simplified.

const W = 5; // x extent
const D = 2.6; // depth (z from -D to 0)
const GAP = 0.36;
const LIFT = (8 * GAP) / 2;
const TARGET = [0, 0.55, -1.0];
const VIEWS = {
  perspective: { position: [5.4, 4.6, 7.4], target: TARGET },
  section: { position: [0, 0.9, 9.2], target: TARGET },
  top: { position: [0, 9.6, 2.4], target: [0, 0.4, -1.1] },
  bottom: { position: [0.4, -7.5, 3.4], target: [0, 0.4, -1.1] },
};
const farther = (v, k) => ({ ...v, position: v.position.map((c, i) => v.target[i] + (c - v.target[i]) * k) });
const VIEWS_NARROW = Object.fromEntries(Object.entries(VIEWS).map(([key, v]) => [key, farther(v, 1.15)]));

const THICK = { mask: 0.035, signal: 0.06, plane: 0.03, prepreg: 0.22, core: 0.46 };
const heightOf = (l) => (l.kind === 'mask' ? THICK.mask : l.kind === 'copper' ? (l.oz === 1 ? THICK.signal : THICK.plane) : l.id === 'core' ? THICK.core : THICK.prepreg);
// Assembled bottom of each layer.
const BOTTOM = {};
{
  let y = 0.02;
  for (const l of LAYERS) {
    BOTTOM[l.id] = y;
    y += heightOf(l);
  }
}

const VIA_X = { 'via-through': -1.5, 'via-blind': 0, 'via-buried': 1.5 };
const R_DRILL = 0.1;
const R_PAD = 0.19;
const R_ANTI = 0.29;
const SLOT = { half: 0.27, len: 1.5 }; // gap cut in a plane for the buried via's short traces

// ---------- shapes (built once; v = depth into the board, so the front edge is v = 0) ----------

function slabShape(notches) {
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  for (const n of [...notches].sort((a, b) => a.x - b.x)) {
    if (n.len) {
      s.lineTo(n.x - n.half, 0);
      s.lineTo(n.x - n.half, n.len);
      s.lineTo(n.x + n.half, n.len);
      s.lineTo(n.x + n.half, 0);
    } else {
      s.lineTo(n.x - n.r, 0);
      s.absarc(n.x, 0, n.r, Math.PI, 0, true);
    }
  }
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, D);
  s.lineTo(-W / 2, D);
  s.closePath();
  return s;
}

function halfRing(rIn, rOut) {
  const s = new THREE.Shape();
  s.moveTo(rOut, 0);
  s.absarc(0, 0, rOut, 0, Math.PI, false);
  s.lineTo(-rIn, 0);
  s.absarc(0, 0, rIn, Math.PI, 0, true);
  s.closePath();
  return s;
}

// Notches each layer needs where vias cross it.
function notchesFor(layer) {
  const out = [];
  for (const v of VIAS) {
    if (!viaSpans(v, layer)) continue;
    const x = VIA_X[v.id];
    if (layer.kind === 'dielectric') out.push({ x, r: R_DRILL });
    else if (layer.kind === 'copper') {
      if (v.id === 'via-buried') out.push({ x, ...SLOT });
      else out.push({ x, r: viaConnects(v, layer) ? R_DRILL : R_ANTI });
    }
  }
  return out;
}
const SHAPES = Object.fromEntries(LAYERS.map((l) => [l.id, slabShape(l.kind === 'mask' ? [] : notchesFor(l))]));
const PAD_SHAPE = halfRing(R_DRILL, R_PAD);

function Extruded({ shape, h, y, children, shadow = true }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y} castShadow={shadow} receiveShadow>
      <extrudeGeometry args={[shape, { depth: h, bevelEnabled: false, curveSegments: 20 }]} />
      {children}
    </mesh>
  );
}

// ---------- silkscreen ----------

function drawSilk(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const px = (x) => ((x + W / 2) / W) * w;
  const pz = (v) => h - (v / D) * h; // canvas bottom = front edge
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.font = 'bold 54px sans-serif';
  ctx.strokeRect(px(-1.85), pz(2.25), px(-1.15) - px(-1.85), pz(1.45) - pz(2.25));
  ctx.fillText('R7', px(-1.8), pz(2.32));
  ctx.strokeRect(px(-0.4), pz(1.45), px(0.4) - px(-0.4), pz(0.65) - pz(1.45));
  ctx.fillText('C3', px(0.5), pz(0.8));
  ctx.strokeRect(px(1.0), pz(2.4), px(2.3) - px(1.0), pz(1.2) - pz(2.4));
  ctx.beginPath();
  ctx.arc(px(1.15), pz(2.25), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText('U2', px(1.45), pz(1.0));
}

// ---------- per-layer contents ----------

const COLORS = { prepreg: '#d9c48f', core: '#c9b27a' };
// Rolled / plated copper: a little rougher than polished section copper, so thin layers read as copper.
const CU = { ...F.copper, roughness: 0.36 };

function Trace({ x0, z0, x1, z1, y, h, state, w = 0.11 }) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  return (
    <mesh position={[(x0 + x1) / 2, y + h / 2, (z0 + z1) / 2]} rotation-y={Math.atan2(x1 - x0, z1 - z0)} castShadow receiveShadow>
      <boxGeometry args={[w, h, len]} />
      <RealMat state={state} {...CU} />
    </mesh>
  );
}

function SmdPad({ x, z, y, h, state, sx = 0.26, sz = 0.34 }) {
  return (
    <mesh position={[x, y + h / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[sx, h, sz]} />
      <RealMat state={state} {...CU} roughness={0.25} />
    </mesh>
  );
}

function LayerBody({ layer, state, silk }) {
  const weave = weaveMap();
  const y = BOTTOM[layer.id];
  const h = heightOf(layer);
  if (layer.kind === 'mask') {
    return (
      <>
        <Extruded shape={SHAPES[layer.id]} h={h} y={y} shadow={false}>
          <RealMat state={state} {...F.pcbMask} />
        </Extruded>
        {layer.id === 'mask-top' && (
          <mesh rotation-x={-Math.PI / 2} position={[0, y + h + 0.002, -D / 2]}>
            <planeGeometry args={[W, D]} />
            {/* silkscreen: matte white epoxy ink printed on the mask */}
            <meshStandardMaterial key={state} map={silk} color="#f4f1e8" roughness={0.85} transparent depthWrite={false} opacity={state === 'dim' ? 0.3 : 1} />
          </mesh>
        )}
      </>
    );
  }
  if (layer.kind === 'dielectric') {
    return (
      <Extruded shape={SHAPES[layer.id]} h={h} y={y}>
        {/* group 0: top and bottom faces; group 1: the walls, where the cut shows the glass weave */}
        <RealMat attach="material-0" state={state} {...F.fr4} color={layer.id === 'core' ? COLORS.core : COLORS.prepreg} />
        <RealMat attach="material-1" state={state} {...F.fr4} color={layer.id === 'core' ? COLORS.core : COLORS.prepreg} map={weave} />
      </Extruded>
    );
  }
  if (layer.copper === 1) {
    return (
      <>
        <Trace x0={-1.5} z0={-R_PAD + 0.02} x1={-1.5} z1={-1.45} y={y} h={h} state={state} />
        <SmdPad x={-1.5} z={-1.62} y={y} h={h} state={state} />
        <SmdPad x={-1.5} z={-2.08} y={y} h={h} state={state} />
        <Trace x0={0} z0={-R_PAD + 0.02} x1={0} z1={-0.8} y={y} h={h} state={state} />
        <SmdPad x={0} z={-0.86} y={y} h={h} state={state} sx={0.34} sz={0.22} />
        <SmdPad x={0} z={-1.24} y={y} h={h} state={state} sx={0.34} sz={0.22} />
        {[1.2, 1.5, 1.8, 2.1].map((x) => (
          <Trace key={x} x0={x} z0={-1.0} x1={x} z1={-2.25} y={y} h={h} state={state} w={0.08} />
        ))}
      </>
    );
  }
  if (layer.copper === 4) {
    return (
      <>
        <Trace x0={-1.5} z0={-R_PAD + 0.02} x1={-1.5} z1={-0.7} y={y} h={h} state={state} />
        <Trace x0={-1.5} z0={-0.7} x1={1.2} z1={-0.7} y={y} h={h} state={state} />
        <Trace x0={-2.2} z0={-1.6} x1={1.9} z1={-1.6} y={y} h={h} state={state} w={0.08} />
      </>
    );
  }
  // Planes, plus the buried via's short trace in the gap cut for it.
  const xb = VIA_X['via-buried'];
  return (
    <>
      <Extruded shape={SHAPES[layer.id]} h={h} y={y}>
        <RealMat state={state} {...CU} />
      </Extruded>
      <Trace x0={xb} z0={-R_PAD + 0.02} x1={xb} z1={-SLOT.len + 0.22} y={y} h={h} state={state} w={0.1} />
    </>
  );
}

/** The parts of one via that sit inside one layer: barrel segment, plus a pad where it joins copper. */
function ViaSegment({ via, layer, state }) {
  const y = BOTTOM[layer.id];
  const h = heightOf(layer);
  const x = VIA_X[via.id];
  const pad = layer.kind === 'copper' && (viaConnects(via, layer) || via.id === 'via-buried') && (layer.copper === 1 || layer.copper === 4 || via.id === 'via-buried');
  return (
    <group position-x={x}>
      <mesh position-y={y + h / 2} castShadow receiveShadow>
        <cylinderGeometry args={[R_DRILL - 0.006, R_DRILL - 0.006, h + 0.002, 24, 1, true, Math.PI / 2, Math.PI]} />
        <RealMat state={state} {...CU} side={THREE.DoubleSide} />
      </mesh>
      {pad && (
        <Extruded shape={PAD_SHAPE} h={h} y={y}>
          <RealMat state={state} {...CU} />
        </Extruded>
      )}
    </group>
  );
}

const LABEL_X = W / 2 + 0.05;

function Scene({ explode, setExplode, selected, onSelect, hovered, onHover, view, showLabels }) {
  const groups = useRef({});
  const [liftRef, applyLift] = useLift();
  const silk = useCanvasTexture(1024, 532, drawSilk);

  useDriver(
    explode,
    (t) => {
      for (const l of LAYERS) {
        const g = groups.current[l.id];
        if (g) g.position.y = l.index * GAP * t;
      }
      applyLift(LIFT * t);
    },
    { from: 0 },
  );

  const layerProps = { groups, explode, setExplode, onSelect, onHover };
  const viaState = (v) => partState(v.id, selected, hovered);
  const layerState = (l) => {
    const s = partState(l.id, selected, hovered);
    // When a via is selected, keep the layers it joins solid so the learner sees where it lands.
    const via = VIAS.find((v) => v.id === selected);
    if (via && viaConnects(via, l)) return 'normal';
    return s;
  };

  return (
    <>
      <CameraRig view={view} liftRef={liftRef} />
      {LAYERS.map((l) => (
        <ExplodeLayer key={l.id} id={l.id} travel={l.index * GAP} {...layerProps}>
          <LayerBody layer={l} state={layerState(l)} silk={silk} />
          {VIAS.filter((v) => viaSpans(v, l)).map((v) => (
            <Pick key={v.id} id={v.id} onSelect={onSelect} onHover={onHover}>
              <ViaSegment via={v} layer={l} state={viaState(v)} />
            </Pick>
          ))}
          {(showLabels || selected === l.id) && (
            <Label3D position={[LABEL_X, BOTTOM[l.id] + heightOf(l) / 2, -1.3]} active={selected === l.id} tone={l.kind === 'copper' ? 'default' : 'muted'} onClick={() => onSelect(l.id)}>
              {l.kind === 'copper' ? `${l.short} · ${l.oz} oz` : l.short}
            </Label3D>
          )}
          {l.id === 'mask-top' &&
            VIAS.filter((v) => v.from === 1).map((v) => (
              <Label3D key={v.id} position={[VIA_X[v.id], BOTTOM[l.id] + 0.3, 0.05]} active={selected === v.id} onClick={() => onSelect(v.id)}>
                {v.name}
              </Label3D>
            ))}
          {l.id === 'core' && (
            <Label3D position={[VIA_X['via-buried'], BOTTOM.core + THICK.core / 2, 0.12]} active={selected === 'via-buried'} onClick={() => onSelect('via-buried')}>
              Buried via
            </Label3D>
          )}
        </ExplodeLayer>
      ))}
    </>
  );
}

export default function Pcb4LayerStackup() {
  const [explode, setExplode] = useState(0.25);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [view, setView] = useState(null);
  const narrow = useNarrow();
  const views = narrow ? VIEWS_NARROW : VIEWS;
  const go = (key) => setView({ ...views[key], n: Date.now() });
  const select = useCallback((id) => setSelected((s) => (s === id ? null : id)), []);

  const layer = LAYERS.find((l) => l.id === selected);
  const via = VIAS.find((v) => v.id === selected);
  const part = layer ? { name: layer.name, detail: layerDetail(layer) } : via ? { name: via.name, detail: via.detail } : null;
  const seen = via ? viaVisibleFrom(via) : null;
  const topDown = [...LAYERS].reverse();

  return (
    <FigureFrame
      title="A 4-layer board, peeled apart"
      kind="3d"
      aspect={narrow ? '1 / 1' : '16 / 10'}
      hint="Drag the top layer upward to peel the board apart, then click each via to see which layers it joins."
      caption={`A 4-layer, ${BOARD_MM} mm board is signal, ground, power, signal: two solid planes sandwiched between the outer signal layers. A through via reaches every layer, a blind via stops at L2, and a buried via between L2 and L3 cannot be seen from outside at all.`}
      illustrative="the board is cut through a row of vias so the front face is a cross-section; thicknesses, copper especially, are exaggerated, and the traces are only a sketch."
      description={`A piece of a ${BOARD_MM} mm, 4-layer printed circuit board, shown in 3D and cut through its vias. From the top: solder mask with silkscreen, L1 top copper (signal, 1 oz, about 35 µm), prepreg, L2 ground plane (0.5 oz, about 17.5 µm), core, L3 power plane (0.5 oz), prepreg, L4 bottom copper (signal, 1 oz) and the bottom solder mask. A through via joins L1 and L4 and passes the planes through clearance holes; a blind via joins L1 to the L2 ground plane; a buried via joins short traces on L2 and L3 and is not visible from either surface. The layers are ${Math.round(explode * 100)} % peeled apart.${part ? ` Selected: ${part.name}.` : ''}`}
      controls={
        <ControlPanel>
          <div style={{ ...rowStyle, gap: 8 }}>
            <Readout label="Copper layers" value="4" />
            <Readout label="Board thickness" value={`${BOARD_MM} mm`} />
            <Readout label="Outer copper (L1, L4)" value={`1 oz ≈ ${nominalMicron(1)} µm`} />
            <Readout label="Inner copper (L2, L3)" value={`0.5 oz ≈ ${nominalMicron(0.5)} µm`} />
            {via && <Readout label={`${via.name} joins`} value={`L${via.from} to L${via.to}`} tone="good" />}
            {via && <Readout label="Seen from outside" value={seen.length ? seen.join(' and ') : 'neither side'} tone={seen.length ? undefined : 'bad'} />}
          </div>
          <div style={{ ...rowStyle, gap: 16 }}>
            <ButtonRow
              label="Board"
              items={[
                { label: 'Pressed together', onClick: () => setExplode(0), active: explode === 0 },
                { label: 'Peel apart', onClick: () => setExplode(1), active: explode === 1 },
              ]}
            />
            <ButtonRow
              label="View"
              items={[
                { label: 'Perspective', onClick: () => go('perspective') },
                { label: 'Cut face', onClick: () => go('section') },
                { label: 'From top', onClick: () => go('top') },
                { label: 'From bottom', onClick: () => go('bottom') },
              ]}
            />
          </div>
          <PartList label="Vias" parts={VIAS.map((v) => ({ id: v.id, short: v.name }))} selected={selected} onSelect={setSelected} />
          <PartList label="Layers, top to bottom" parts={topDown} selected={selected} onSelect={setSelected} />
          <DetailCard part={part} empty="Click a layer or a via in the model, or pick one above." />
        </ControlPanel>
      }
    >
      <Stage3D key={narrow ? 'n' : 'w'} studio={<Studio shadowY={-0.6} contactFar={3.5} />} camera={{ position: views.perspective.position, fov: 30 }} target={TARGET} minDistance={3} maxDistance={20} label="3D model of a 4-layer circuit board cut through three vias. Drag the top layer up to peel the layers apart; drag elsewhere to rotate. The buttons below do the same with a keyboard.">
        <Scene
          explode={explode}
          setExplode={setExplode}
          selected={selected}
          onSelect={select}
          hovered={hovered}
          onHover={setHovered}
          view={view}
          showLabels={!narrow && explode >= 0.45}
        />
      </Stage3D>
    </FigureFrame>
  );
}
