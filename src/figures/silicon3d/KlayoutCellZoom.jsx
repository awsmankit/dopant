import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented, Toggle } from '../kit/controls.jsx';
import { Stage3D, Label3D, Draggable3D, useDamped } from '../kit/three.jsx';
import { ui } from '../kit/theme.js';
import { CameraRig, Dimension } from './parts3d.jsx';
import { SiStudio } from './realismSilicon.jsx';
import { CELL, LAYERS, shapes } from './inv1CellModel.js';

const W = CELL.width;
const H = CELL.height;
const T = 0.035; // plate thickness in the drawing (layers are drawn as thin plates)
const STEP0 = 0.07; // layer spacing when collapsed
const STEP_PER = 0.48; // extra spacing per unit of explode
const SHAPES = shapes();

// Layout (x, y) in µm → scene: x centred, layout y running away from the viewer (−z), so the top view
// reads like the layout with VPWR at the top.
const sx = (x) => x - W / 2;
const sz = (y) => -(y - H / 2);

const VIEWS = {
  persp: { position: [4.1, 4.9, 5.7], target: [0, 1.05, 0] },
  top: { position: [0, 7.4, 0.001], target: [0, 0, 0] },
};

function Plate({ s, fill, opacity, glow, onClick, onOver, onOut }) {
  return (
    <mesh
      position={[sx((s.x0 + s.x1) / 2), T / 2, sz((s.y0 + s.y1) / 2)]}
      scale={[s.x1 - s.x0, T, s.y1 - s.y0]}
      onClick={onClick}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      <boxGeometry />
      {/* layout layers are mask data, not material: drawn as tinted glass plates under the studio lights */}
      <meshPhysicalMaterial color={fill} transparent opacity={opacity} depthWrite={false} roughness={0.55} metalness={0} clearcoat={0.3} clearcoatRoughness={0.35} emissive={fill} emissiveIntensity={0.18 + glow} />
      <Edges color="#3a3a3a" threshold={15} />
    </mesh>
  );
}

function DashedOutline({ y = -0.01 }) {
  const dashes = useMemo(() => {
    const out = [];
    const seg = 0.09;
    const gap = 0.06;
    for (let x = 0; x < W; x += seg + gap) {
      const len = Math.min(seg, W - x);
      out.push([sx(x + len / 2), sz(0), len, 0.018]);
      out.push([sx(x + len / 2), sz(H), len, 0.018]);
    }
    for (let v = 0; v < H; v += seg + gap) {
      const len = Math.min(seg, H - v);
      out.push([sx(0), sz(v + len / 2), 0.018, len]);
      out.push([sx(W), sz(v + len / 2), 0.018, len]);
    }
    return out;
  }, []);
  return (
    <group position-y={y}>
      {dashes.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0, z]} scale={[w, 0.01, d]}>
          <boxGeometry />
          <meshBasicMaterial color={ui.ink} />
        </mesh>
      ))}
    </group>
  );
}

function Cell({ explode, setExplode, visible, selected, setSelected, view, compact }) {
  const e = useDamped(explode);
  const refs = useRef([]);
  const [hover, setHover] = useState(-1);
  const drag = useRef(null);
  const gl = useThree((s) => s.gl);

  useFrame(() => {
    const step = STEP0 + STEP_PER * e.current;
    LAYERS.forEach((_, i) => {
      if (refs.current[i]) refs.current[i].position.y = i * step;
    });
  });

  const top = view === 'top';
  return (
    <group>
      <CameraRig preset={VIEWS[view]} />
      <DashedOutline />
      {/* scale bar: 1 µm, below the cell */}
      <Dimension from={[sx(0), 0, sz(-0.45)]} to={[sx(1), 0, sz(-0.45)]} thickness={0.018} tick={0.1} />
      <Label3D position={[sx(1.3), 0.05, sz(-0.45)]} tone="muted">1 µm</Label3D>
      {!compact && (
        <>
          <Label3D position={[sx(W / 2), 0.05, sz(H + 0.55)]} tone="muted">cell 1.38 µm wide</Label3D>
          <Label3D position={[sx(-0.55), 0.05, sz(H / 2)]} tone="muted">2.72 µm</Label3D>
        </>
      )}
      <Draggable3D
        axis="y"
        onDragStart={(p) => {
          const step = STEP0 + STEP_PER * e.current;
          const k = Math.max(1, Math.round(p.y / step));
          drag.current = { y: p.y, ex: explode, k };
        }}
        onDrag={(p) => {
          const d = drag.current;
          if (d) setExplode(Math.min(1, Math.max(0, d.ex + (p.y - d.y) / (d.k * STEP_PER))));
        }}
        onDragEnd={() => {
          drag.current = null;
        }}
      >
        {LAYERS.map((l, i) => {
          const glow = selected === i ? 0.35 : hover === i ? 0.2 : 0;
          const opacity = l.id === 'nwell' ? 0.35 : top ? 0.6 : 0.82;
          const mine = SHAPES.filter((s) => s.layer === l.id);
          return (
            <group key={l.id} ref={(g) => (refs.current[i] = g)} visible={visible[i]}>
              {mine.map((s, j) => (
                <Plate
                  key={j}
                  s={s}
                  fill={l.fill}
                  opacity={opacity}
                  glow={glow}
                  onClick={(ev) => {
                    if (ev.delta > 4 || !visible[i]) return;
                    ev.stopPropagation();
                    setSelected(i);
                  }}
                  onOver={(ev) => {
                    if (!visible[i]) return;
                    ev.stopPropagation();
                    setHover(i);
                    gl.domElement.style.cursor = 'grab';
                  }}
                  onOut={() => setHover(-1)}
                />
              ))}
              {visible[i] && !top && (
                <Label3D position={[sx(W + (compact ? 0.35 : 0.65)), 0, sz(H)]} active={selected === i} onClick={() => setSelected(i)}>
                  {compact ? l.id : `${l.id} ${l.gds}`}
                </Label3D>
              )}
              {visible[i] &&
                mine
                  .filter((s) => s.name && (top || l.id !== 'diff'))
                  .map((s) => (
                    <Label3D key={s.name} position={[sx(s.name === 'A' ? s.x0 - 0.18 : (s.x0 + s.x1) / 2), T, sz((s.y0 + s.y1) / 2)]} tone={l.id === 'met1' ? 'default' : 'muted'}>
                      {s.name}
                    </Label3D>
                  ))}
            </group>
          );
        })}
      </Draggable3D>
    </group>
  );
}

export default function KlayoutCellZoom() {
  const [explode, setExplode] = useState(0);
  const [visible, setVisible] = useState(LAYERS.map(() => true));
  const [selected, setSelected] = useState(2);
  const [view, setView] = useState('persp');
  const [compact, setCompact] = useState(false);
  const l = LAYERS[selected];

  // Short intro: the layers ease apart once after mount (instant under reduced motion).
  useEffect(() => {
    const t = setTimeout(() => setExplode(0.8), 400);
    return () => clearTimeout(t);
  }, []);

  const setView2 = (v) => {
    setView(v);
    setExplode(v === 'top' ? 0 : 0.8);
  };
  const toggle = (i, on) => {
    setVisible(visible.map((v, j) => (j === i ? on : v)));
    if (on) setSelected(i);
  };
  const shown = LAYERS.filter((_, i) => visible[i]).map((x) => x.id);

  return (
    <FigureFrame
      title="Reading a standard cell layer by layer"
      kind="3d"
      aspect="4 / 3"
      hint="Drag any layer up to peel the cell apart, switch layers off below, and click a layer to see what it is."
      caption="A layout is flat polygons on numbered layers; pulled apart, the inverter reads bottom to top. The red poly gate crosses both green diffusions, making the NMOS (bottom) and the PMOS (top, inside the n-well). Pale-orange li1 brings in input A and joins the two drains into output Y. The blue met1 rails, VGND and VPWR, sit centred on the cell edges so the next row shares them. Switch to the top view and toggle layers, as you would in KLayout."
      illustrative="only the cell outline (1.38 × 2.72 µm), the 0.48 µm met1 rails centred on its edges, the 0.33 × 0.24 µm li1 shape for A, and the layer numbers and colours come from the chapter. The placement of the diffusion, poly, li1 and contacts is a simplified arrangement, not the real inv_1 geometry, and the layer spacing in 3D is not a physical height."
      description={`The SKY130 inv_1 standard cell, 1.38 µm wide (three 0.46 µm sites) and 2.72 µm tall (one row), drawn as layout layers: nwell (64/20, green) over the upper half, two diff regions (65/20, bright green), a vertical poly gate (66/20, red) crossing both, li1 (67/20, pale orange) for input A (0.33 by 0.24 µm), output Y and straps to the rails, mcon contacts (67/44, grey) and the met1 rails (68/20, blue), VGND at the bottom and VPWR at the top, each 0.48 µm tall and centred on the cell edge. Layers shown: ${shown.join(', ') || 'none'}. Selected: ${l.id}, ${l.what}`}
      controls={
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', alignItems: 'center' }} role="group" aria-label="Show or hide layers">
            {LAYERS.map((x, i) => (
              <Toggle
                key={x.id}
                checked={visible[i]}
                onChange={(on) => toggle(i, on)}
                label={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 2, background: x.fill, border: '1px solid #0005' }} />
                    {x.id}
                  </span>
                }
              />
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Button
              onClick={() => {
                setVisible(LAYERS.map((x) => x.id === 'met1'));
                setSelected(5);
              }}
            >
              Only met1
            </Button>
            <Button onClick={() => setVisible(LAYERS.map(() => true))}>Show all</Button>
            <Button onClick={() => setExplode(explode > 0.3 ? 0 : 0.8)}>{explode > 0.3 ? 'Flatten' : 'Peel apart'}</Button>
          </div>
          <Segmented label="Layer" value={selected} onChange={setSelected} options={LAYERS.map((x, i) => ({ value: i, label: x.id }))} />
          <Segmented
            label="View"
            value={view}
            onChange={setView2}
            options={[
              { value: 'persp', label: '3D layers' },
              { value: 'top', label: 'Top (layout view)' },
            ]}
          />
          <p style={{ flexBasis: '100%', margin: 0, fontSize: '0.9rem', color: ui.ink2 }} aria-live="polite">
            <strong>
              {l.id} ({l.gds}, {l.colour})
            </strong>
            : {l.what}
          </p>
        </>
      }
    >
      <Stage3D studio={<SiStudio span={3} shadowY={-0.03} contact={0.5} />} camera={{ position: VIEWS.persp.position, fov: 32 }} target={VIEWS.persp.target} label="3D layer view of the SKY130 inv_1 standard cell" minDistance={2} maxDistance={14} shadowY={-0.03}>
        <SizeWatch onChange={setCompact} />
        <Cell explode={explode} setExplode={setExplode} visible={visible} selected={selected} setSelected={setSelected} view={view} compact={compact} />
      </Stage3D>
    </FigureFrame>
  );
}

function SizeWatch({ onChange }) {
  const w = useThree((s) => s.size.width);
  useEffect(() => onChange(w < 560), [w, onChange]);
  return null;
}
