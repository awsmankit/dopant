import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { Stage3D, Label3D, Draggable3D } from '../kit/three.jsx';
import { ui } from '../kit/theme.js';
import { Slab, Dimension, CameraRig } from './parts3d.jsx';
import { SiStudio } from './realismSilicon.jsx';
import { siFinish, tint } from './realismSiliconKit.js';
import { seeded } from './rng.js';
import { floorplan, utilisationForSide, EXAMPLE } from './floorplanModel.js';

// Scene: 2 units per mm, y up, the die lying flat. Row count, margin and macro sizes are drawn for
// legibility (see the `illustrative` note); every number printed comes from floorplanModel.js.
const S = 2 / 1000; // scene units per µm
const MARGIN = 0.32; // drawn die margin (the real 10 µm would be 0.02 units)
const DRAWN_ROWS = 24;
const MACRO = { w: 0.95, d: 0.72 }; // invented SRAM macro footprint (scene units)
const HALO = 0.13;
const U_MIN = 0.25;
const U_MAX = 0.85;
const Y_DIE = 0.16;
const Y_CORE = Y_DIE + 0.03;

const PARTS = {
  die: { label: 'Die', text: 'The whole piece of silicon. Here the die is the core plus a 10 µm margin on each side (drawn much wider so you can see it).' },
  core: { label: 'Core', text: 'The region where standard cells and macros go. Its area is the cell area divided by the utilisation.' },
  rows: { label: 'Rows', text: 'Strips one cell high (2.72 µm in the SKY130 high-density library). They alternate N and FS so neighbouring rows share a power rail. Each drawn row stands for about 34 real ones.' },
  cells: { label: 'Cells', text: 'Standard cells sit only in rows, each a whole number of 0.46 µm sites wide. Their total area stays 2.0 mm²: changing utilisation changes the core around them, not the cells.' },
  macros: { label: 'SRAM macros', text: 'Hard macros such as SRAMs are placed first, against edges and in corners, because they are large and fixed. Rows are cut around them.' },
  halos: { label: 'Halos', text: 'A keep-out ring around each macro, leaving a channel free of cells for routing and power.' },
  pins: { label: 'Pins', text: "The block's ports: inputs on the left edge, outputs on the right, placed near the logic they connect to." },
  ring: { label: 'Power ring', text: 'Metal rings around the core carrying VDD and VSS, feeding the straps.' },
  straps: { label: 'Straps and vias', text: 'Wide vertical power straps on an upper metal layer (met4 in the SKY130 flow), joined by vias to the horizontal rails that follow the rows.' },
};
const PART_IDS = Object.keys(PARTS);

const VIEWS = {
  persp: { position: [5.0, 6.2, 7.0], target: [0, 0, 0.3] },
  top: { position: [0, 11.8, 0.01], target: [0, 0, 0.2] },
};

const fmt = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// Instanced boxes from a list of [cx, cy, cz, sx, sy, sz].
function Boxes({ boxes, color, metalness = 0, roughness = 0.6, clearcoat = 0, emissive, onClick, onOver, onOut }) {
  const ref = useRef();
  const cap = Math.max(1, boxes.length);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    boxes.forEach((b, i) => {
      d.position.set(b[0], b[1], b[2]);
      d.scale.set(b[3], b[4], b[5]);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.count = boxes.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh key={cap} ref={ref} args={[undefined, undefined, cap]} castShadow receiveShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
      <boxGeometry />
      <meshPhysicalMaterial color={color} metalness={metalness} roughness={roughness} clearcoat={clearcoat} clearcoatRoughness={0.2} emissive={emissive ? ui.accent : '#000000'} emissiveIntensity={emissive ? 0.4 : 0} />
    </instancedMesh>
  );
}

// Power straps: upper-layer metal, tinted violet so they stand apart from the ring.
const STRAP = tint(siFinish.aluminium.color, '#b07ad1', 0.55);

// The top of an SRAM macro as it looks in a die photo: four bit-cell arrays (fine regular rows) split by
// darker decoder and sense-amplifier strips. Drawn in code; not any real macro's layout.
function useSramLook() {
  const invalidate = useThree((st) => st.invalidate);
  const map = useMemo(() => {
    const n = 256;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5d6370';
    ctx.fillRect(0, 0, n, n);
    const arrays = [
      [10, 10, 112, 104],
      [134, 10, 112, 104],
      [10, 142, 112, 104],
      [134, 142, 112, 104],
    ];
    for (const [x, y, w, hh] of arrays) {
      ctx.fillStyle = '#9aa1ad';
      ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#7c8390';
      for (let r = y; r < y + hh; r += 4) ctx.fillRect(x, r, w, 2);
      ctx.fillStyle = '#6a717d';
      for (let q = x; q < x + w; q += 8) ctx.fillRect(q, y, 1, hh);
    }
    ctx.fillStyle = '#4a4f59'; // decoders and sense amplifiers
    ctx.fillRect(0, 118, n, 20);
    ctx.fillRect(124, 0, 8, n);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    invalidate();
    return t;
  }, [invalidate]);
  useEffect(() => () => map.dispose(), [map]);
  return useMemo(() => ({ color: '#ffffff', map, metalness: 0.45, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.1 }), [map]);
}

function useLayout(h) {
  return useMemo(() => {
    const rowH = (2 * h) / DRAWN_ROWS;
    const macros = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) => {
      const x0 = sx < 0 ? -h : h - MACRO.w;
      const z0 = sz < 0 ? -h : h - MACRO.d;
      return { min: [x0, Y_CORE, z0], max: [x0 + MACRO.w, Y_CORE + 0.2, z0 + MACRO.d] };
    });
    // Row segments, cut around the macros and their halos.
    const rows = [];
    for (let r = 0; r < DRAWN_ROWS; r++) {
      const z0 = -h + r * rowH;
      const zc = z0 + rowH / 2;
      const blocked = Math.abs(zc) > h - MACRO.d - HALO;
      const xs = blocked ? [[-h + MACRO.w + HALO, h - MACRO.w - HALO]] : [[-h, h]];
      for (const [a, b] of xs) if (b > a) rows.push({ r, a, b, z0, z1: z0 + rowH });
    }
    const strapPitch = 0.62;
    const straps = [];
    for (let x = -h + 0.35; x < h - 0.2; x += strapPitch) straps.push(x);
    return { rowH, macros, rows, straps };
  }, [h]);
}

function Floorplan({ util, setUtil, selected, setSelected, view }) {
  const compact = useThree((st) => st.size.width) < 560;
  const f = floorplan({ ...EXAMPLE, utilisation: util });
  const h = (f.width * S) / 2; // core half-side
  const d = h + MARGIN; // die half-side
  const { rowH, macros, rows, straps } = useLayout(h);
  const sram = useSramLook();
  const [hover, setHover] = useState(null);
  const [handleHover, setHandleHover] = useState(false);
  const is = (id) => selected === id || hover === id;
  const pick = (id) => ({
    onClick: (e) => {
      e.stopPropagation();
      if (e.delta > 4) return; // the end of a drag or an orbit, not a click
      setSelected(id);
    },
    onPointerOver: (e) => {
      e.stopPropagation();
      setHover(id);
    },
    onPointerOut: () => setHover((v) => (v === id ? null : v)),
  });
  const pickI = (id) => {
    const p = pick(id);
    return { onClick: p.onClick, onOver: p.onPointerOver, onOut: p.onPointerOut };
  };

  // Standard cells: the same number of cells (fixed cell area) spread over whatever row length the core
  // offers, so a smaller core packs them tighter. Fill fraction of each drawn row = utilisation.
  const cells = useMemo(() => {
    const rnd = seeded(11);
    const out = [];
    for (const row of rows) {
      let x = row.a + 0.02;
      while (x < row.b - 0.05) {
        const w = 0.04 + rnd() * 0.09;
        if (x + w > row.b) break;
        out.push([x + w / 2, Y_CORE + 0.025, (row.z0 + row.z1) / 2, w, 0.05, rowH * 0.78]);
        // gap so that, on average, cells cover `util` of the row
        x += w + (w * (1 - util)) / util * (0.4 + rnd() * 1.2);
      }
    }
    return out;
  }, [rows, rowH, util]);

  const rowBoxes = useMemo(
    () => rows.map((row) => [(row.a + row.b) / 2, Y_CORE + 0.004, (row.z0 + row.z1) / 2, row.b - row.a, 0.008, rowH * 0.94]),
    [rows, rowH],
  );
  const vias = useMemo(() => {
    const out = [];
    for (const x of straps) {
      for (let r = 0; r <= DRAWN_ROWS; r += 2) {
        const z = -h + r * rowH;
        const underMacro = macros.some((m) => x > m.min[0] - HALO && x < m.max[0] + HALO && z > m.min[2] - HALO && z < m.max[2] + HALO);
        if (!underMacro) out.push([x, Y_CORE + 0.12, z, 0.07, 0.04, 0.07]);
      }
    }
    return out;
  }, [straps, h, rowH, macros]);
  const strapBoxes = useMemo(
    () =>
      straps.flatMap((x) => {
        // straps stop at the macros in the corner rows, running between them
        const inMacroX = macros.some((m) => x > m.min[0] - HALO && x < m.max[0] + HALO);
        const z0 = inMacroX ? -h + MACRO.d + HALO : -h - 0.12;
        const z1 = inMacroX ? h - MACRO.d - HALO : h + 0.12;
        return [[x, Y_CORE + 0.15, (z0 + z1) / 2, 0.05, 0.02, z1 - z0]];
      }),
    [straps, h, macros],
  );
  const pins = useMemo(() => {
    const out = { in: [], out: [] };
    for (let i = 0; i < 8; i++) {
      const z = -h + MACRO.d + 0.35 + (i * (2 * h - 2 * MACRO.d - 0.7)) / 7;
      out.in.push([-d + 0.06, Y_DIE + 0.02, z, 0.12, 0.04, 0.05]);
      out.out.push([d - 0.06, Y_DIE + 0.02, z, 0.12, 0.04, 0.05]);
    }
    return out;
  }, [h, d]);

  const ringW = 0.06;
  const ring = (off, color) => {
    const a = h + off;
    const y0 = Y_CORE + 0.16;
    const y1 = y0 + 0.03;
    const p = pick('ring');
    const hl = is('ring');
    return (
      <group key={off}>
        <Slab min={[-a - ringW, y0, -a - ringW]} max={[a + ringW, y1, -a]} mat={{ color, metalness: 0.9, roughness: 0.35 }} highlight={hl} {...p} />
        <Slab min={[-a - ringW, y0, a]} max={[a + ringW, y1, a + ringW]} mat={{ color, metalness: 0.9, roughness: 0.35 }} highlight={hl} {...p} />
        <Slab min={[-a - ringW, y0, -a]} max={[-a, y1, a]} mat={{ color, metalness: 0.9, roughness: 0.35 }} highlight={hl} {...p} />
        <Slab min={[a, y0, -a]} max={[a + ringW, y1, a]} mat={{ color, metalness: 0.9, roughness: 0.35 }} highlight={hl} {...p} />
      </group>
    );
  };

  const label = selected ? PARTS[selected].label : null;
  const labelPos = {
    die: [-d + 0.2, Y_DIE + 0.1, d - 0.1],
    core: [0, Y_CORE + 0.3, 0],
    rows: [0, Y_CORE + 0.1, rowH * 0.5],
    cells: [0.3, Y_CORE + 0.15, -rowH * 1.5],
    macros: [macros[0].min[0] + MACRO.w / 2, Y_CORE + 0.45, macros[0].min[2] + MACRO.d / 2],
    halos: [macros[3].min[0] - HALO, Y_CORE + 0.2, macros[3].min[2] - HALO],
    pins: [-d, Y_DIE + 0.3, 0],
    ring: [h + 0.15, Y_CORE + 0.35, 0],
    straps: [straps[1] ?? 0, Y_CORE + 0.35, 0],
  };

  return (
    <group>
      <CameraRig preset={VIEWS[view]} />
      {/* die and core */}
      <Slab min={[-d, 0, -d]} max={[d, Y_DIE, d]} mat="silicon" highlight={is('die')} {...pick('die')} />
      <Slab min={[-h, Y_DIE, -h]} max={[h, Y_CORE, h]} mat={{ color: '#e9e0cf', metalness: 0, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.2 }} highlight={is('core')} {...pick('core')} />
      {/* rows, alternating N and FS shading */}
      <Boxes boxes={rowBoxes.filter((_, i) => rows[i].r % 2 === 0)} color="#cfd6e0" emissive={is('rows')} {...pickI('rows')} />
      <Boxes boxes={rowBoxes.filter((_, i) => rows[i].r % 2 === 1)} color="#b9c3d1" emissive={is('rows')} {...pickI('rows')} />
      <Boxes boxes={cells} color="#5f7aa6" metalness={0.3} roughness={0.38} clearcoat={0.6} emissive={is('cells')} {...pickI('cells')} />
      {/* macros and halos */}
      {macros.map((m, i) => (
        <group key={i}>
          <Slab min={[m.min[0] - HALO, Y_CORE, m.min[2] - HALO]} max={[m.max[0] + HALO, Y_CORE + 0.012, m.max[2] + HALO]} mat={{ color: ui.accentSoft, metalness: 0, roughness: 0.7 }} opacity={0.55} highlight={is('halos')} {...pick('halos')} />
          <Slab min={m.min} max={m.max} mat={sram} highlight={is('macros')} {...pick('macros')} />
          {!compact && (
            <Label3D position={[(m.min[0] + m.max[0]) / 2, m.max[1] + 0.02, (m.min[2] + m.max[2]) / 2]} tone="muted">
              SRAM
            </Label3D>
          )}
        </group>
      ))}
      {/* power: ring, straps, vias */}
      {ring(0.1, '#c47a45')}
      {ring(0.22, '#a9b0ba')}
      <Boxes boxes={strapBoxes} color={STRAP} metalness={0.75} roughness={0.32} emissive={is('straps')} {...pickI('straps')} />
      <Boxes boxes={vias} color={siFinish.tungsten.color} metalness={0.75} roughness={0.4} emissive={is('straps')} {...pickI('straps')} />
      {/* pins */}
      <Boxes boxes={pins.in} color={ui.blue} metalness={0.4} roughness={0.35} emissive={is('pins')} {...pickI('pins')} />
      <Boxes boxes={pins.out} color={ui.accent} metalness={0.4} roughness={0.35} emissive={is('pins')} {...pickI('pins')} />

      {/* dimensions */}
      <Dimension from={[-h, Y_DIE, d + 0.25]} to={[h, Y_DIE, d + 0.25]} />
      <Label3D position={[0, Y_DIE, d + 0.55]}>core {fmt(f.width)} µm</Label3D>
      <Dimension from={[d + 0.25, Y_DIE, -h]} to={[d + 0.25, Y_DIE, h]} />
      <Label3D position={[d + 0.6, Y_DIE, 0]}>{fmt(f.rows)} rows</Label3D>

      {/* the core corner the learner drags */}
      <Draggable3D
        axis="xz"
        onDrag={(p) => {
          const side = (2 * Math.max(Math.abs(p.x), Math.abs(p.z))) / S;
          setUtil(Math.min(U_MAX, Math.max(U_MIN, utilisationForSide(side))));
        }}
      >
        <mesh position={[h, Y_CORE + 0.12, h]} onPointerOver={() => setHandleHover(true)} onPointerOut={() => setHandleHover(false)}>
          <sphereGeometry args={[0.14, 24, 16]} />
          <meshStandardMaterial color={ui.accent} emissive={ui.accent} emissiveIntensity={handleHover ? 0.5 : 0.2} roughness={0.35} />
        </mesh>
        <mesh position={[h, Y_CORE + 0.12, h]}>
          <sphereGeometry args={[0.26, 20, 14]} />
          <meshBasicMaterial color={ui.accent} transparent opacity={handleHover ? 0.32 : 0.18} depthWrite={false} />
        </mesh>
      </Draggable3D>
      <Label3D position={[h + 0.2, Y_CORE + 0.75, h + 0.2]} tone="accent">
        {Math.round(util * 100)} % used
      </Label3D>

      {label && <Label3D position={labelPos[selected]} tone="accent">{label}</Label3D>}
    </group>
  );
}

function RowInset() {
  // Three rows, the middle one flipped (FS), sharing the rails between them.
  const rails = [8, 46, 84, 122];
  const names = ['VDD', 'VSS', 'VDD', 'VSS'];
  return (
    <svg viewBox="0 0 230 130" width="230" height="130" role="img" aria-label="Inset: three cell rows. Rows alternate N and FS orientation so each power rail is shared by the rows above and below it.">
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <rect x={40} y={rails[r] + 3} width={150} height={32} fill={r % 2 ? '#b9c3d1' : '#cfd6e0'} />
          {[0, 1, 2, 3].map((c) => (
            <g key={c}>
              <rect x={46 + c * 36} y={rails[r] + 7} width={28 - (c % 2) * 8} height={24} fill="#5f7aa6" />
              {/* the dot marks each cell's VDD side: top in N rows, bottom in flipped FS rows */}
              <circle cx={51 + c * 36} cy={r === 1 ? rails[r] + 26 : rails[r] + 12} r={2.5} fill="#fff" />
            </g>
          ))}
          <text x={196} y={rails[r] + 23} fontSize="11" fill={ui.ink2}>{r === 1 ? 'FS' : 'N'}</text>
        </g>
      ))}
      {rails.map((y, i) => (
        <g key={y}>
          <rect x={36} y={y - 3} width={158} height={6} fill={i % 2 ? '#2457b5' : '#c4372a'} />
          <text x={32} y={y + 4} fontSize="10" textAnchor="end" fill={ui.ink2}>{names[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export default function FloorplanAnnotated() {
  const [util, setUtil] = useState(EXAMPLE.utilisation);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('persp');
  const f = floorplan({ ...EXAMPLE, utilisation: util });
  const step = (du) => setUtil((u) => Math.min(U_MAX, Math.max(U_MIN, Math.round((u + du) * 100) / 100)));

  return (
    <FigureFrame
      title="A floorplan: die, core, rows, macros and power"
      kind="3d"
      aspect="4 / 3"
      hint="Drag the orange ball at the core's corner to change utilisation, and click any block to name it."
      caption={`Synthesis fixed the cells at 2.0 mm². Utilisation decides how much core they get: at 40 % the core is 5.0 mm², 2,236 µm on a side, which is 822 rows of 4,861 sites. Lower utilisation buys routing room and space for buffers; higher saves silicon but risks congestion.`}
      illustrative="the die margin, row height (each drawn row stands for about 34), cell sizes and the SRAM macros are drawn for legibility and are not to scale. As in the chapter's worked example, the core is sized from cell area alone; a real block would add the macros' area and halos. The die is finished as polished silicon and the power ring, straps and vias as metal; the SRAM tops show a bit-cell pattern drawn in code, and the core, rows, cells, halos and pins keep flat teaching colours."
      description={`3D floorplan of a small block lying flat: a die with a margin around a square core; horizontal standard-cell rows alternating N and FS; four SRAM macros in the corners, each with a halo; input pins on the left edge and output pins on the right; a power ring around the core and vertical straps with vias where they cross the row rails. With 2.0 mm² of cells at ${Math.round(util * 100)} % utilisation the core is ${f.coreArea.toFixed(2)} mm², ${fmt(f.width)} µm on a side, with ${fmt(f.rows)} rows of ${fmt(f.sitesPerRow)} sites (${fmt(f.totalSites)} sites in all). The die is ${fmt(f.dieWidth, 2)} by ${fmt(f.dieHeight, 2)} µm.${selected ? ` Selected: ${PARTS[selected].label}. ${PARTS[selected].text}` : ''}`}
      controls={
        <>
          <Readout label="Utilisation" value={`${Math.round(util * 100)} %`} tone={util > 0.7 ? 'bad' : undefined} />
          <Readout label="Core area" value={`${f.coreArea.toFixed(2)} mm²`} />
          <Readout label="Core side" value={`${fmt(f.width)} µm`} />
          <Readout label="Rows" value={fmt(f.rows)} />
          <Readout label="Sites per row" value={fmt(f.sitesPerRow)} />
          <Readout label="Sites in all" value={fmt(f.totalSites)} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Change utilisation">
            <Button onClick={() => step(-0.05)} aria-label="Lower utilisation by 5 percent">Utilisation −</Button>
            <Button onClick={() => step(0.05)} aria-label="Raise utilisation by 5 percent">Utilisation +</Button>
            <Button onClick={() => setUtil(EXAMPLE.utilisation)}>Worked example (40 %)</Button>
          </div>
          <Segmented label="View" value={view} onChange={setView} options={[{ value: 'persp', label: '3/4' }, { value: 'top', label: 'Top (layout view)' }]} />
          <Segmented label="Identify a block" value={selected} onChange={(v) => setSelected(v === selected ? null : v)} options={PART_IDS.map((id) => ({ value: id, label: PARTS[id].label }))} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', width: '100%' }}>
            <RowInset />
            <p aria-live="polite" style={{ margin: 0, flex: '1 1 240px', fontSize: '0.92rem', lineHeight: 1.5 }}>
              {selected ? (
                <>
                  <strong>{PARTS[selected].label}.</strong> {PARTS[selected].text}
                </>
              ) : (
                'Inset: rows alternate N and FS (flipped; the white dot marks each cell\'s VDD side) so every power rail is shared by the rows above and below it. Click a block in the model, or pick one above, to name it.'
              )}
            </p>
          </div>
        </>
      }
    >
      <Stage3D studio={<SiStudio span={5} />} camera={{ position: VIEWS.persp.position, fov: 34 }} target={VIEWS.persp.target} label="3D floorplan of a small accelerator block" minDistance={4} maxDistance={20}>
        <Floorplan util={util} setUtil={setUtil} selected={selected} setSelected={setSelected} view={view} />
      </Stage3D>
    </FigureFrame>
  );
}
