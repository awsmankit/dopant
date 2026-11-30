import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { Stage3D, Label3D, Draggable3D, useReducedMotion } from '../kit/three.jsx';
import { si } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { Slab, Dimension, Arrow, CameraRig, Dots } from './parts3d.jsx';
import { SiStudio } from './realismSilicon.jsx';
import { siFinish } from './realismSiliconKit.js';
import { seeded } from './rng.js';
import { MOSFET, clampVgs, region, drainCurrent, channelResistance, channelCharge, depletionDepth, describeState } from './mosfetModel.js';

// Scene geometry (scene units, not nanometres): x runs source → drain, y up, z across the width W.
const SY = 1.6; // silicon surface
const XG = 1.2; // gate half-length: the gate spans −XG..XG, so L = 2·XG
const XB = 3.2; // body half-length
const ZW = 2; // body half-width: the device spans −ZW..ZW, so W = 2·ZW
const N_DEPTH = 0.6; // n+ junction depth
const OX = 0.1; // oxide thickness (exaggerated)
const POLY = 0.6;
const ZC = -1.0; // contacts sit behind the section so the cut never removes them
const ROD_BASE = SY + OX + POLY + 0.55; // gate voltage scale: 0 V here
const PER_VOLT = 0.4;
const CUT_MIN = -0.6;
const ID_MAX = drainCurrent(MOSFET.vgsMax);

// Real-material finishes (realismSiliconKit.js). The depleted silicon is the same crystal, shown a shade
// lighter because its holes have gone; the oxide is glass, a little denser than clear so it stays visible.
const DEPLETED = { ...siFinish.siliconDoped, color: '#8a929e' };
const GATE_OXIDE = { ...siFinish.oxide, opacity: 0.72 };

const VIEWS = {
  persp: { position: [5.5, 4.7, 8.6], target: [0, 2.0, 0] },
  face: { position: [0, 2.6, 12], target: [0, 2.0, 0] },
  side: { position: [12, 3.4, 1.4], target: [0, 2.0, 0] },
};

// Static carriers drawn on the cut face: holes (orange) fill the p-type body, electrons (blue) the n+ wells.
function useCarriers(cut, depth) {
  return useMemo(() => {
    const rnd = seeded(7);
    const holes = [];
    const nElectrons = [];
    for (let i = 0; i < 170; i++) {
      const x = -XB + 0.12 + rnd() * (2 * XB - 0.24);
      const y = 0.12 + rnd() * (SY - 0.2);
      const inN = Math.abs(x) > XG && y > SY - N_DEPTH;
      const inDepletion = Math.abs(x) < XG + 0.05 && y > SY - 0.95 * depth - 0.04;
      if (!inN && !inDepletion) holes.push([x, y, cut + 0.035]);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 26; i++) {
        const x = side * (XG + 0.1 + rnd() * (XB - XG - 0.2));
        const y = SY - N_DEPTH + 0.08 + rnd() * (N_DEPTH - 0.14);
        nElectrons.push([x, y, cut + 0.035]);
      }
    }
    return { holes, nElectrons };
  }, [cut, depth]);
}

// Channel electrons: their number follows the inversion charge, and they drift source → drain at a speed
// that follows the drain current. Matrices are updated in the frame loop; no React state per frame.
function ChannelElectrons({ charge, current, cut, xEnd }) {
  const MAX = 70;
  const ref = useRef();
  const phase = useRef(0);
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const seeds = useMemo(() => {
    const rnd = seeded(3);
    return Array.from({ length: MAX }, () => [rnd(), rnd()]);
  }, []);
  const count = charge > 0 ? Math.max(6, Math.round(MAX * Math.sqrt(charge))) : 0;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const x0 = -XG - 0.1;
  const span = xEnd - x0;

  useFrame((_, delta) => {
    const m = ref.current;
    if (!m) return;
    if (!reduced && current > 0) {
      phase.current += delta * (0.25 + 1.4 * (current / ID_MAX));
      invalidate();
    }
    for (let i = 0; i < count; i++) {
      const [a, b] = seeds[i];
      const x = x0 + (((a + phase.current / span) % 1) + 1) % 1 * span;
      dummy.position.set(x, SY - 0.025 - b * 0.06, cut + 0.04);
      dummy.scale.setScalar(0.045);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.count = count;
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color={signal.electron} emissive={signal.electron} emissiveIntensity={0.5} roughness={0.4} />
    </instancedMesh>
  );
}

function GateScale({ vgs, setVgs, compact }) {
  const [hover, setHover] = useState(false);
  const knobY = ROD_BASE + vgs * PER_VOLT;
  const top = ROD_BASE + MOSFET.vgsMax * PER_VOLT;
  return (
    <group position={[0, 0, ZC]}>
      {/* contact from the gate up to the voltage scale */}
      <Slab min={[-0.14, SY + OX + POLY, -0.14]} max={[0.14, ROD_BASE, 0.14]} mat="tungsten" />
      {/* the scale: a track with a tick per volt and the threshold marked */}
      <Slab min={[-0.035, ROD_BASE, -0.035]} max={[0.035, top, 0.035]} mat={{ color: '#7a6450', metalness: 0, roughness: 0.6 }} />
      {Array.from({ length: MOSFET.vgsMax + 1 }, (_, v) => (
        <Slab key={v} min={[0.05, ROD_BASE + v * PER_VOLT - 0.012, -0.01]} max={[0.22, ROD_BASE + v * PER_VOLT + 0.012, 0.01]} mat={{ color: ui.ink2, metalness: 0, roughness: 0.6 }} />
      ))}
      <Slab min={[-0.34, ROD_BASE + MOSFET.vth * PER_VOLT - 0.02, -0.02]} max={[0.34, ROD_BASE + MOSFET.vth * PER_VOLT + 0.02, 0.02]} mat={{ color: signal.electron, metalness: 0, roughness: 0.5 }} />
      <Label3D position={[compact ? 0.55 : 0.75, ROD_BASE + MOSFET.vth * PER_VOLT, 0]} tone="muted">{compact ? 'Vth' : 'threshold 1 V'}</Label3D>
      {!compact && <Label3D position={[0.55, top, 0]} tone="muted">5 V</Label3D>}
      {/* the knob the learner drags */}
      <Draggable3D
        axis="y"
        onDrag={(p) => setVgs(Math.round(clampVgs((p.y - ROD_BASE) / PER_VOLT) * 20) / 20)}
      >
        <mesh position={[0, knobY, 0]} onPointerOver={() => setHover(true)} onPointerOut={() => setHover(false)}>
          <sphereGeometry args={[0.24, 28, 20]} />
          <meshStandardMaterial color={ui.accent} emissive={ui.accent} emissiveIntensity={hover ? 0.45 : 0.15} roughness={0.35} />
        </mesh>
        <mesh position={[0, knobY, 0]}>
          <sphereGeometry args={[0.42, 20, 14]} />
          <meshBasicMaterial color={ui.accent} transparent opacity={hover ? 0.3 : 0.16} depthWrite={false} />
        </mesh>
      </Draggable3D>
      <Label3D position={[compact ? -0.75 : -0.95, knobY, 0]} tone="accent">
        {compact ? '' : 'Gate '}{vgs.toFixed(1)} V
      </Label3D>
    </group>
  );
}

function CutHandle({ cut, setCut }) {
  const [hover, setHover] = useState(false);
  return (
    <Draggable3D axis="z" onDrag={(p) => setCut(Math.min(ZW, Math.max(CUT_MIN, p.z)))}>
      <mesh position={[XB + 0.32, SY * 0.45, cut]} onPointerOver={() => setHover(true)} onPointerOut={() => setHover(false)}>
        <boxGeometry args={[0.28, 0.9, 0.12]} />
        <meshStandardMaterial color={ui.accent} emissive={ui.accent} emissiveIntensity={hover ? 0.45 : 0.12} roughness={0.4} />
      </mesh>
      <mesh position={[XB + 0.32, SY * 0.45, cut]}>
        <boxGeometry args={[0.5, 1.15, 0.3]} />
        <meshBasicMaterial color={ui.accent} transparent opacity={hover ? 0.28 : 0.12} depthWrite={false} />
      </mesh>
    </Draggable3D>
  );
}

function Device({ vgs, setVgs, cut, setCut, view }) {
  const compact = useThree((s) => s.size.width) < 560;
  const charge = channelCharge(vgs);
  const depth = depletionDepth(vgs);
  const id = drainCurrent(vgs);
  const reg = region(vgs);
  const { holes, nElectrons } = useCarriers(cut, depth);
  // In saturation the channel is pinched off near the drain: it stops short of the drain edge.
  const pinch = reg === 'saturation' ? 0.35 * (1 - (vgs - MOSFET.vth) / MOSFET.vds) + 0.06 : 0;
  const xEnd = XG + 0.08 - pinch;
  const depY = SY - 0.95 * depth;
  const arrowR = 0.03 + 0.05 * (id / ID_MAX);

  return (
    <group>
      <CameraRig preset={VIEWS[view]} />
      {/* p-type body */}
      <Slab min={[-XB, 0, -ZW]} max={[XB, SY, cut]} mat="silicon" round={false} />
      {/* n+ source and drain, a hair proud of the body faces to avoid z-fighting */}
      <Slab min={[-XB - 0.004, SY - N_DEPTH, -ZW - 0.004]} max={[-XG, SY + 0.004, cut + 0.004]} mat="siliconDoped" round={false} />
      <Slab min={[XG, SY - N_DEPTH, -ZW - 0.004]} max={[XB + 0.004, SY + 0.004, cut + 0.004]} mat="siliconDoped" round={false} />
      {/* depletion region: holes pushed away from the surface under the gate */}
      {depth > 0.02 && (
        <Slab min={[-XG, depY, -ZW]} max={[XG, SY + 0.002, cut + 0.006]} mat={DEPLETED} round={false} />
      )}
      {/* inversion channel */}
      {charge > 0 && (
        <Slab
          min={[-XG - 0.02, SY - 0.13, -ZW]}
          max={[xEnd, SY + 0.006, cut + 0.012]}
          mat={{ color: signal.electron, metalness: 0, roughness: 0.4 }}
          round={false}
          emissive={signal.electron}
          emissiveIntensity={0.35 + 0.8 * charge}
        />
      )}
      {/* gate oxide and gate */}
      <Slab min={[-XG, SY, -ZW]} max={[XG, SY + OX, cut]} mat={GATE_OXIDE} round={false} />
      <Slab min={[-XG, SY + OX, -ZW]} max={[XG, SY + OX + POLY, cut]} mat="poly" round={false} />
      {/* source and drain contacts with their terminals */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Slab min={[s * 2.2 - 0.14, SY, ZC - 0.14]} max={[s * 2.2 + 0.14, SY + 0.9, ZC + 0.14]} mat="tungsten" />
          <Slab min={[s * 2.2 - 0.45, SY + 0.9, ZC - 0.45]} max={[s * 2.2 + 0.45, SY + 1.02, ZC + 0.45]} mat="aluminium" />
        </group>
      ))}
      {/* conventional current: into the drain terminal, out of the source terminal */}
      {id > 0 && (
        <>
          <Arrow from={[2.2, SY + 2.2, ZC]} to={[2.2, SY + 1.15, ZC]} color={signal.current} radius={arrowR} />
          <Arrow from={[-2.2, SY + 1.15, ZC]} to={[-2.2, SY + 2.2, ZC]} color={signal.current} radius={arrowR} />
        </>
      )}
      <GateScale vgs={vgs} setVgs={setVgs} compact={compact} />
      <CutHandle cut={cut} setCut={setCut} />

      <Dots points={holes} radius={0.045} color={signal.hole} emissive={0.25} />
      <Dots points={nElectrons} radius={0.045} color={signal.electron} emissive={0.4} />
      <ChannelElectrons charge={charge} current={id} cut={cut} xEnd={xEnd} />

      {/* dimensions */}
      <Dimension from={[-XG, SY + OX + POLY + 0.18, cut + 0.05]} to={[XG, SY + OX + POLY + 0.18, cut + 0.05]} />
      {!compact && <Label3D position={[-0.6, SY + OX + POLY + 0.4, cut + 0.05]} tone="muted">L</Label3D>}
      <Dimension from={[-XB - 0.35, SY, -ZW]} to={[-XB - 0.35, SY, ZW]} />
      {!compact && <Label3D position={[-XB - 0.65, SY + 0.2, 0.6]} tone="muted">W</Label3D>}

      <Label3D position={[-2.2, SY + 2.55, ZC]}>{compact ? 'S' : 'Source 0 V'}</Label3D>
      <Label3D position={[2.2, SY + 2.55, ZC]}>{compact ? 'D' : `Drain +${MOSFET.vds} V`}</Label3D>
      {!compact && <Label3D position={[-XB + 0.9, 0.3, cut + 0.05]} tone="muted">p-type body</Label3D>}
      {charge > 0 ? (
        <Label3D position={[0, SY - 0.38, cut + 0.05]} tone="accent">{compact ? 'channel' : 'electron channel'}</Label3D>
      ) : vgs > 0.05 ? (
        <Label3D position={[0, SY - 0.95 * depth - 0.2, cut + 0.05]}>{compact ? 'depleted' : 'holes pushed away'}</Label3D>
      ) : null}
    </group>
  );
}

const fmtR = (r) => (Number.isFinite(r) ? si(r, 'Ω') : 'open (off)');

export default function MosfetCrossSection() {
  const [vgs, setVgs] = useState(0);
  const [cut, setCut] = useState(0);
  const [view, setView] = useState('persp');
  const id = drainCurrent(vgs);
  const r = channelResistance(vgs);
  const reg = region(vgs);
  const state = describeState(vgs);

  return (
    <FigureFrame
      title="A gate voltage pulls a channel of electrons into existence"
      kind="3d"
      aspect="4 / 3"
      hint="Drag the orange knob on the gate up past the 1 V threshold and watch an electron channel join source to drain. The orange tab on the right slides the cut."
      caption="The gate never touches the silicon: the oxide insulates it. Below threshold its field only pushes holes away. Past threshold it pulls electrons to the surface, they bridge the two n+ wells, and current flows; more gate voltage means more electrons and a lower resistance. Electrons drift source to drain, so conventional current flows drain to source."
      illustrative="proportions are exaggerated (the real oxide is about a nanometre thick) and the device values (threshold 1 V, drain at 0.5 V, µCox·W/L = 2 mA/V²) are invented to show square-law behaviour, not taken from any real part. Surfaces are finished as the real materials (crystalline silicon, glassy oxide, polysilicon gate, tungsten contacts under aluminium pads); the n+ wells and the depleted region are drawn a shade lighter so you can find them, though doped silicon looks the same as the rest."
      description={`Cutaway of an n-channel MOSFET: a p-type silicon body with n+ source (left) and n+ drain (right) wells at the surface, a thin gate oxide between them, and a gate above, with channel length L along the current and width W across it. Source is at 0 V and drain at 0.5 V. The gate is at ${vgs.toFixed(1)} V against a 1 V threshold. ${state}. Drain current ${id > 0 ? si(id, 'A') : '0 (only leakage)'}, channel resistance ${fmtR(r)}.`}
      controls={
        <>
          <Readout label="Gate voltage VGS" value={`${vgs.toFixed(1)} V`} />
          <Readout label="Channel" value={reg === 'cutoff' ? 'none' : reg === 'saturation' ? 'just formed' : 'formed'} tone={reg === 'cutoff' ? 'bad' : 'good'} />
          <Readout label="Drain current" value={id > 0 ? si(id, 'A') : '0 A'} />
          <Readout label="Resistance D to S" value={fmtR(r)} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Set the gate voltage">
            <Button onClick={() => setVgs(clampVgs(Math.round((vgs - 0.2) * 10) / 10))} aria-label="Lower the gate voltage by 0.2 volts">Gate −</Button>
            <Button onClick={() => setVgs(clampVgs(Math.round((vgs + 0.2) * 10) / 10))} aria-label="Raise the gate voltage by 0.2 volts">Gate +</Button>
            <Button onClick={() => setVgs(0)}>0 V</Button>
            <Button onClick={() => setVgs(0.8)}>0.8 V</Button>
            <Button onClick={() => setVgs(3)}>3 V</Button>
            <Button onClick={() => setCut(cut > 1 ? 0 : ZW)}>{cut > 1 ? 'Cut open' : 'Close'}</Button>
          </div>
          <Segmented
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: 'persp', label: '3/4' },
              { value: 'face', label: 'Section face-on' },
              { value: 'side', label: 'Along the width' },
            ]}
          />
        </>
      }
    >
      <Stage3D studio={<SiStudio span={6} />} camera={{ position: VIEWS.persp.position, fov: 34 }} target={VIEWS.persp.target} label="3D cutaway of an n-channel MOSFET" minDistance={6} maxDistance={22}>
        <Device vgs={vgs} setVgs={setVgs} cut={cut} setCut={setCut} view={view} />
      </Stage3D>
      <span style={{ position: 'absolute', left: 10, bottom: 8, font: '600 12px/1.3 var(--sans)', color: ui.ink2, pointerEvents: 'none' }}>
        <span style={{ color: signal.hole }}>●</span> hole &nbsp; <span style={{ color: signal.electron }}>●</span> electron &nbsp; <span style={{ color: signal.current }}>➜</span> current
      </span>
    </FigureFrame>
  );
}

