import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { Stage3D, Label3D, Draggable3D, useDamped } from '../kit/three.jsx';
import { si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Slab, CameraRig } from './parts3d.jsx';
import { SiStudio } from './realismSilicon.jsx';
import { siFinish, tint } from './realismSiliconKit.js';
import { LAYERS, VIA_NAMES, BLOCK, GAP, layerBases, wireSegments, viaSites, netShapes, rPerMm, tracksPerMm, timesMet5 } from './metalStackModel.js';

const HALF = BLOCK / 2;
const BASES = layerBases(0);
const MAX_EXPLODE = 1.0;
const SEGMENTS = wireSegments();
const VIAS = viaSites(SEGMENTS);
const NET = netShapes(0);

const VIEWS = {
  persp: { position: [12.6, 10.2, 15.6], target: [0, 3.9, 0] },
  section: { position: [0, 4, 26], target: [0, 3.6, 0] },
  top: { position: [0, 28, 0.01], target: [0, 3, 0] },
};

// Boxes for one layer's wires: vertical layers run along z, horizontal along x.
function wireBoxes(li) {
  const l = LAYERS[li];
  const y0 = BASES[li];
  return SEGMENTS.filter((s) => s.layer === li).map((s) =>
    l.dir === 'v'
      ? { c: [s.track, y0 + l.thickness / 2, (s.a + s.b) / 2], s: [l.minWidth, l.thickness, s.b - s.a] }
      : { c: [(s.a + s.b) / 2, y0 + l.thickness / 2, s.track], s: [s.b - s.a, l.thickness, l.minWidth] },
  );
}

// Vias between layer i and i + 1, in coordinates local to a group whose origin is the top of layer i.
function viaBoxes(i) {
  return VIAS.filter((v) => v.below === i).map((v) => ({ c: [v.x, GAP / 2, v.z], s: [v.size, GAP, v.size] }));
}

// Real finishes: li1 is titanium nitride, the metals aluminium, the vias tungsten. Each layer keeps a tint
// of its KLayout colour so the layers can still be told apart.
const LAYER_LOOK = LAYERS.map((l) => {
  const base = l.id === 'li1' ? siFinish.titaniumNitride : siFinish.aluminium;
  return { ...base, metalness: 0.75, roughness: 0.34, color: tint(base.color, l.color, l.id === 'li1' ? 0.3 : 0.5), glowColor: l.color };
});
const DIFF_LOOK = { ...siFinish.siliconDoped, color: tint(siFinish.siliconDoped.color, '#4f9a52', 0.35) };
const POLY_LOOK = { ...siFinish.poly, color: tint(siFinish.poly.color, '#c0392b', 0.4) };
const NET_LOOK = { color: ui.accent, metalness: 0.5, roughness: 0.35 };

function Boxes({ boxes, look, glow = 0, onClick, onOver, onOut }) {
  const { glowColor, ...mat } = look;
  const ref = useRef();
  const n = Math.max(1, boxes.length);
  useEffect(() => {
    const m = ref.current;
    const d = new THREE.Object3D();
    boxes.forEach((b, i) => {
      d.position.set(...b.c);
      d.scale.set(...b.s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.count = boxes.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.computeBoundingBox?.();
  }, [boxes]);
  return (
    <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} castShadow receiveShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <boxGeometry />
      <meshPhysicalMaterial {...mat} emissive={glow ? (glowColor ?? mat.color) : '#000000'} emissiveIntensity={glow} />
    </instancedMesh>
  );
}

function Stack({ explode, setExplode, selected, setSelected, view, compact }) {
  const e = useDamped(explode);
  const layerRefs = useRef([]);
  const viaRefs = useRef([]);
  const [hover, setHover] = useState(-1);
  const dragStart = useRef(null);
  const gl = useThree((s) => s.gl);
  const wires = useMemo(() => LAYERS.map((_, i) => wireBoxes(i)), []);
  const vias = useMemo(() => LAYERS.slice(0, -1).map((_, i) => viaBoxes(i)), []);
  const netVias = useMemo(
    () => LAYERS.slice(0, -1).map((_, i) => NET.vias.filter((v) => v.below === i).map((v) => ({ c: [(v.min[0] + v.max[0]) / 2, GAP / 2, (v.min[2] + v.max[2]) / 2], s: [v.max[0] - v.min[0], GAP, v.max[2] - v.min[2]] }))),
    [],
  );

  useFrame(() => {
    const ex = e.current;
    LAYERS.forEach((l, i) => {
      if (layerRefs.current[i]) layerRefs.current[i].position.y = i * ex;
      const v = viaRefs.current[i];
      if (v) {
        v.position.y = BASES[i] + l.thickness + i * ex;
        v.scale.y = (GAP + ex) / GAP;
      }
    });
  });

  const pick = (i) => (ev) => {
    if (ev.delta > 4) return;
    ev.stopPropagation();
    setSelected(i);
  };
  const over = (i) => (ev) => {
    ev.stopPropagation();
    setHover(i);
    gl.domElement.style.cursor = 'grab';
  };
  const out = () => setHover(-1);

  return (
    <group>
      <CameraRig preset={VIEWS[view]} />
      {/* silicon with a row of transistors: diffusion, poly gates and contacts up to li1 (illustrative) */}
      <Slab min={[-HALF, -0.5, -HALF]} max={[HALF, 0, HALF]} mat="silicon" />
      <Slab min={[-HALF + 0.3, 0, -1.4]} max={[HALF - 0.3, 0.04, 1.4]} mat={DIFF_LOOK} />
      {[-2.3, -1.15, 0, 1.15, 2.3].map((x) => (
        <Slab key={x} min={[x - 0.08, 0.04, -1.9]} max={[x + 0.08, 0.22, 1.9]} mat={POLY_LOOK} />
      ))}
      {[-1.72, -0.57, 0.57, 1.72].map((x) => (
        <Slab key={x} min={[x - 0.08, 0.04, -0.08]} max={[x + 0.08, BASES[0], 0.08]} mat="tungsten" />
      ))}
      {!compact && <Label3D position={[-HALF + 0.9, 0.05, HALF]} tone="muted">transistors</Label3D>}

      <Draggable3D
        axis="y"
        onDragStart={(p) => {
          // Which layer was grabbed? Moving the pointer by dy should move that layer by dy.
          let k = 1;
          let best = Infinity;
          LAYERS.forEach((l, i) => {
            const d = Math.abs(BASES[i] + l.thickness / 2 + i * e.current - p.y);
            if (d < best) [best, k] = [d, Math.max(1, i)];
          });
          dragStart.current = { y: p.y, ex: explode, k };
        }}
        onDrag={(p) => {
          const s = dragStart.current;
          if (!s) return;
          setExplode(Math.min(MAX_EXPLODE, Math.max(0, s.ex + (p.y - s.y) / s.k)));
        }}
        onDragEnd={() => {
          dragStart.current = null;
        }}
      >
        {LAYERS.map((l, i) => {
          const glow = selected === i ? 0.55 : hover === i ? 0.3 : 0;
          return (
            <group key={l.id} ref={(g) => (layerRefs.current[i] = g)}>
              <Boxes boxes={wires[i]} look={LAYER_LOOK[i]} glow={glow} onClick={pick(i)} onOver={over(i)} onOut={out} />
              {NET.pads
                .filter((p) => p.layer === i)
                .map((p, j) => (
                  <Slab key={j} min={p.min} max={p.max} mat={{ color: ui.accent, metalness: 0.5, roughness: 0.35 }} emissive={ui.accent} emissiveIntensity={0.25} />
                ))}
              {i === NET.run.layer && <Slab min={NET.run.min} max={NET.run.max} mat={{ color: ui.accent, metalness: 0.5, roughness: 0.35 }} emissive={ui.accent} emissiveIntensity={0.25} />}
              <Label3D
                position={view === 'section' ? [HALF + (compact ? 0.6 : 1.4), BASES[i] + l.thickness / 2, HALF] : [HALF + 0.4, BASES[i] + l.thickness / 2, -HALF - (compact ? 0.4 : 1.2)]}
                active={selected === i}
                onClick={() => setSelected(i)}
              >
                {compact ? l.id : `${l.id} · ${l.thickness} µm thick`}
              </Label3D>
              {i === NET.run.layer && !compact && (
                <Label3D position={[NET.run.min[0], BASES[i] + l.thickness + 0.3, 0]} tone="accent">
                  long wire climbs to met4
                </Label3D>
              )}
            </group>
          );
        })}
        {LAYERS.slice(0, -1).map((l, i) => (
          <group key={VIA_NAMES[i]} ref={(g) => (viaRefs.current[i] = g)} position-y={BASES[i] + l.thickness}>
            <Boxes boxes={vias[i]} look={siFinish.tungsten} />
            <Boxes boxes={netVias[i]} look={NET_LOOK} />
          </group>
        ))}
      </Draggable3D>
    </group>
  );
}

const fmtNum = (v) => v.toLocaleString('en-GB', { maximumFractionDigits: 1 });

export default function MetalStackCrossSection() {
  const [explode, setExplode] = useState(0);
  const [selected, setSelected] = useState(1);
  const [view, setView] = useState('persp');
  const [compact, setCompact] = useState(false);
  const l = LAYERS[selected];
  const r = rPerMm(l);
  const times = timesMet5(l);

  // One short intro: the stack eases apart a little after it mounts (useDamped skips the glide under
  // reduced motion).
  useEffect(() => {
    const t = setTimeout(() => setExplode(0.45), 400);
    return () => clearTimeout(t);
  }, []);

  return (
    <FigureFrame
      title="Thin, dense wires at the bottom; thick, sparse wires on top"
      kind="3d"
      aspect="4 / 3"
      hint="Drag any metal layer up to pull the stack apart, then click a layer to read its numbers."
      caption="The SKY130 wiring stack above the transistors. Each layer runs at right angles to the one below, and vias join them. Going up, wires get thicker, wider and further apart: a millimetre of met1 is 893 Ω, of met5 only 17.8 Ω, but met5 fits ten times fewer wires. So short local hops stay low, and long wires (orange) and the power grid climb to the top."
      illustrative="layer thicknesses, widths and pitches are drawn to scale from the SKY130 LEF values in the chapter; the insulating gaps between layers are not given there and are a uniform 0.35 µm here, the oxide is hidden, and which tracks carry wires is invented. li1 is finished as titanium nitride, as in SKY130; the metals as aluminium and the vias as tungsten, typical of a 130 nm process. Each layer keeps a tint of its KLayout colour so you can tell them apart; real metal layers are all the same grey."
      description={`A 6.8 by 6.8 micrometre patch of the SKY130 metal stack. From the bottom: li1 0.1 µm thick, met1 and met2 0.35 µm, met3 and met4 0.8 µm, met5 1.2 µm. Directions alternate vertical, horizontal, starting with li1 vertical. Pitch grows from 0.34 µm on met1 to 3.4 µm on met5. An orange signal wire climbs through vias from li1 to met4, runs 5.2 µm along met4 and comes back down. Selected layer: ${l.id}, ${l.dir === 'h' ? 'horizontal' : 'vertical'}, pitch ${l.pitch} µm, minimum width ${l.minWidth} µm, thickness ${l.thickness} µm, sheet resistance ${l.sheetR} Ω per square, 1 mm at minimum width ${fmtNum(r)} Ω, ${fmtNum(times)} times met5.`}
      controls={
        <>
          <Segmented label="Layer" value={selected} onChange={setSelected} options={LAYERS.map((x, i) => ({ value: i, label: x.id }))} />
          <Readout label="Direction" value={l.dir === 'h' ? 'horizontal' : 'vertical'} />
          <Readout label="Thickness" value={`${l.thickness} µm`} />
          <Readout label="Pitch" value={`${l.pitch} µm`} />
          <Readout label="Wires per mm" value={fmtNum(Math.round(tracksPerMm(l)))} />
          <Readout label="1 mm of min-width wire" value={`${si(r, 'Ω')}${selected === 5 ? '' : ` (${times < 10 ? times.toFixed(1) : Math.round(times).toLocaleString('en-GB')}× met5)`}`} tone={times > 20 ? 'bad' : times < 2 ? 'good' : undefined} />
          <p style={{ flexBasis: '100%', margin: 0, fontSize: '0.9rem', color: ui.ink2 }} aria-live="polite">
            <strong>{l.id}</strong>: {l.note} Sheet resistance {l.sheetR} Ω/sq, minimum width {l.minWidth} µm.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Button onClick={() => setExplode(explode > 0.6 ? 0 : MAX_EXPLODE)}>{explode > 0.6 ? 'Close up' : 'Pull apart'}</Button>
          </div>
          <Segmented
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: 'persp', label: '3D' },
              { value: 'section', label: 'Cross-section' },
              { value: 'top', label: 'Top' },
            ]}
          />
        </>
      }
    >
      <Stage3D studio={<SiStudio span={8} shadowY={-0.51} shadowScale={20} />} camera={{ position: VIEWS.persp.position, fov: 32 }} target={VIEWS.persp.target} label="3D model of the SKY130 metal stack" minDistance={6} maxDistance={40} shadowY={-0.51}>
        <SizeWatch onChange={setCompact} />
        <Stack explode={explode} setExplode={setExplode} selected={selected} setSelected={setSelected} view={view} compact={compact} />
      </Stage3D>
    </FigureFrame>
  );
}

function SizeWatch({ onChange }) {
  const w = useThree((s) => s.size.width);
  useEffect(() => onChange(w < 560), [w, onChange]);
  return null;
}
