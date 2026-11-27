import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { Stage3D, Label3D, Draggable3D, useReducedMotion } from '../kit/three.jsx';
import { useDampedEarly } from './useDampedEarly.js';
import { useNarrow } from './useNarrow.js';
import { ui } from '../kit/theme.js';
import { A2, B2, simulateOutputStationary, describeCycle, doneCycle, macsSoFar } from './systolicModel.js';
import MatrixTriplet from './MatrixTriplet.jsx';

// Output-stationary 2 x 2 systolic array, cycle by cycle. Values come from simulateOutputStationary,
// which reproduces the chapter's table. The learner pushes the A queue (or the B queue) into the array;
// the clock position t is continuous while dragging and snaps to a whole cycle on release.

const SIM = simulateOutputStationary(A2, B2);
const { M, N, K, T } = SIM;
const P = 1.9; // PE pitch
const ox = -((N - 1) * P) / 2; // array centred on the origin
const oz = -((M - 1) * P) / 2;
const peX = (j) => ox + j * P;
const peZ = (i) => oz + i * P;
const LANE = 0.47; // A tokens ride along each PE's back edge, B tokens along its right edge
const TOKEN_Y = 0.47;
const COL_A = ui.blue;
const COL_B = ui.ok;
const STEPS = T + 1; // step 0 = before the first clock edge, then cycles 0 .. T-1

const PRESETS = {
  perspective: { pos: [1.2, 9.0, 8.2], target: [-2.2, 0, -1.9] },
  top: { pos: [-2.9, 19.0, 2.6], target: [-2.9, 0, -2.9] },
  side: { pos: [-1.8, 3.6, 10.5], target: [-1.8, 0.2, -1.2] },
};

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.redraw = (...args) => {
    draw(canvas.getContext('2d'), w, h, ...args);
    tex.needsUpdate = true;
  };
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// PE top face: a small "display" with the accumulator and what happened this cycle.
function drawPe(ctx, w, h, { label, acc, line, lineColor, done }) {
  ctx.clearRect(0, 0, w, h);
  roundRect(ctx, 6, 6, w - 12, h - 12, 26);
  ctx.fillStyle = done ? '#1f4d33' : '#222c3b';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = done ? '#5fc28a' : '#55637a';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9d3e2';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(`${label}  acc`, w / 2, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 104px system-ui, sans-serif';
  ctx.fillText(String(acc), w / 2, 158);
  if (line) {
    ctx.fillStyle = lineColor;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(line, w / 2, 222);
  }
}

function drawToken(ctx, w, h, value, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText(String(value), w / 2, h / 2 + 4);
}

/** Which simulated cycle the PEs display for a continuous clock position t (-1 = before cycle 0). */
const shownCycle = (t) => Math.max(-1, Math.min(T - 1, Math.floor(t + 0.2)));

function PE({ i, j, cycle, selected, hovered, onSelect, onHover }) {
  const tex = useMemo(() => canvasTexture(256, 256, drawPe), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const p = cycle >= 0 ? SIM.cycles[cycle].pe[i][j] : null;
  const done = cycle >= doneCycle(i, j, K);
  const busy = !!p?.busy;
  const acc = p ? p.acc : 0;
  const line = busy ? `+ ${p.a} × ${p.b}` : done ? `= C[${i}][${j}]` : cycle < i + j ? 'waiting' : '';
  const lineColor = busy ? '#ffb27a' : done ? '#8fe0b0' : '#8d9bb0';
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    tex.userData.redraw({ label: `PE(${i},${j})`, acc, line, lineColor, done });
    invalidate();
  }, [tex, i, j, acc, line, lineColor, done, invalidate]);

  const glow = busy ? 0.55 : selected ? 0.3 : hovered ? 0.18 : 0;
  return (
    <group
      position={[peX(j), 0, peZ(i)]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(selected ? null : `${i},${j}`);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(`${i},${j}`);
      }}
      onPointerOut={() => onHover(null)}
    >
      <RoundedBox args={[1.42, 0.34, 1.42]} radius={0.06} smoothness={3} position-y={0.17}>
        <meshStandardMaterial color={done ? '#4f7f63' : '#5d6b82'} metalness={0.55} roughness={0.35} emissive={ui.accent} emissiveIntensity={glow} />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} position={[-0.17, 0.345, 0.17]}>
        <planeGeometry args={[0.88, 0.88]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
      {selected && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
          <ringGeometry args={[1.04, 1.16, 4, 1, Math.PI / 4]} />
          <meshBasicMaterial color={ui.accent} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/** One operand token. `pos(t)` gives its position along its lane in PE units (0 = first PE). */
function Token({ value, color, laneAxis, lane, index, tRef }) {
  const ref = useRef();
  const tex = useMemo(() => {
    const t = canvasTexture(128, 128, drawToken);
    t.userData.redraw(value, color);
    return t;
  }, [value, color]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const along = tRef.current - index; // position in PE units along the lane
    const exitFade = THREE.MathUtils.clamp((lane.length - 1 + 0.95 - along) / 0.45, 0, 1);
    const d = lane.origin + along * P;
    if (laneAxis === 'x') g.position.set(d, TOKEN_Y, lane.cross);
    else g.position.set(lane.cross, TOKEN_Y, d);
    g.scale.setScalar(Math.max(0.001, exitFade));
    g.visible = exitFade > 0.01;
  });
  return (
    <group ref={ref}>
      <RoundedBox args={[0.38, 0.24, 0.38]} radius={0.05} smoothness={2}>
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.1} />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} position-y={0.122}>
        <planeGeometry args={[0.33, 0.33]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Flat arrow on the board from a to b (both [x, z]). */
function Arrow({ from, to, color }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz);
  return (
    <group position={[from[0], 0.03, from[1]]} rotation-y={ang}>
      <mesh position-z={(len - 0.18) / 2} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.035, 0.035, len - 0.18, 8]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position-z={len - 0.1} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.1, 0.2, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
}

/** The accent "pusher" bar behind a queue: the obvious thing to grab. */
function Pusher({ axis, tRef }) {
  const ref = useRef();
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    // Sits just behind the last value of the queue (index K - 1 + M - 1 = deepest), stops at the array edge.
    const rear = Math.min(tRef.current - (K - 1) - (axis === 'x' ? M - 1 : N - 1), 0) * P - 0.78;
    if (axis === 'x') g.position.set(ox + Math.min(rear, -1.0), 0.2, oz + ((M - 1) * P) / 2 - LANE);
    else g.position.set(ox + ((N - 1) * P) / 2 + LANE, 0.2, oz + Math.min(rear, -1.0));
  });
  const long = axis === 'x' ? [0.26, 0.34, (M - 1) * P + 0.8] : [(N - 1) * P + 0.8, 0.34, 0.26];
  return (
    <group ref={ref}>
      <RoundedBox args={long} radius={0.08} smoothness={3}>
        <meshStandardMaterial color={ui.accent} roughness={0.4} emissive={ui.accent} emissiveIntensity={0.15} />
      </RoundedBox>
    </group>
  );
}

function CameraRig({ preset }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const goal = useRef(null);
  useEffect(() => {
    goal.current = PRESETS[preset];
    invalidate();
  }, [preset, invalidate]);
  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = reduced ? 1 : 1 - Math.exp(-6 * delta);
    camera.position.lerp(new THREE.Vector3(...g.pos), k);
    controls.target.lerp(new THREE.Vector3(...g.target), k);
    controls.update();
    if (camera.position.distanceTo(new THREE.Vector3(...g.pos)) < 0.01) goal.current = null;
    else invalidate();
  });
  return null;
}

function Scene({ narrow, t, dragging, onDragT, onDragEnd, selected, onSelect, hovered, onHover, preset }) {
  const tRef = useDampedEarly(t, dragging ? 30 : 7);
  const drag = useRef({ p0: 0, t0: 0 });
  const cycle = shownCycle(t);
  const clamp = (v) => Math.max(-1, Math.min(T - 1, v));

  // Lanes: A row i travels along x at z = peZ(i) - LANE, starting one pitch left of PE(i,0) per cycle of skew.
  const aTokens = [];
  for (let i = 0; i < M; i++)
    for (let k = 0; k < K; k++)
      aTokens.push({ key: `a${i}${k}`, value: A2[i][k], index: i + k, lane: { origin: ox, cross: peZ(i) - LANE, length: N } });
  const bTokens = [];
  for (let j = 0; j < N; j++)
    for (let k = 0; k < K; k++)
      bTokens.push({ key: `b${k}${j}`, value: B2[k][j], index: j + k, lane: { origin: oz, cross: peX(j) + LANE, length: M } });

  const startDrag = (axis) => (p) => {
    drag.current = { p0: axis === 'x' ? p.x : p.z, t0: t };
  };
  const moveDrag = (axis) => (p) => onDragT(clamp(drag.current.t0 + ((axis === 'x' ? p.x : p.z) - drag.current.p0) / P));

  return (
    <>
      <CameraRig preset={preset} />
      {/* board and die */}
      {/* feeder trays: A along the left of the rows, B along the top of the columns */}
      <mesh position={[ox - 4.0, -0.05, oz + ((M - 1) * P) / 2 - LANE]}>
        <boxGeometry args={[7.2, 0.08, (M - 1) * P + 1.2]} />
        <meshStandardMaterial color="#efe2c8" roughness={0.8} />
      </mesh>
      <mesh position={[ox + ((N - 1) * P) / 2 + LANE, -0.05, oz - 4.0]}>
        <boxGeometry args={[(N - 1) * P + 1.2, 0.08, 7.2]} />
        <meshStandardMaterial color="#efe2c8" roughness={0.8} />
      </mesh>
      <RoundedBox args={[N * P + 0.35, 0.06, M * P + 0.35]} radius={0.04} smoothness={2} position={[0, 0.0, 0]}>
        <meshStandardMaterial color="#38445a" metalness={0.5} roughness={0.4} />
      </RoundedBox>
      {/* arrows: A rightwards along each row, B downwards along each column */}
      {Array.from({ length: M }, (_, i) =>
        Array.from({ length: N + 1 }, (_, j) => (
          <Arrow key={`ar${i}${j}`} from={[peX(j - 1) + 0.74, peZ(i) - LANE]} to={[peX(j) - 0.74, peZ(i) - LANE]} color={COL_A} />
        )),
      )}
      {Array.from({ length: N }, (_, j) =>
        Array.from({ length: M + 1 }, (_, i) => (
          <Arrow key={`br${i}${j}`} from={[peX(j) + LANE, peZ(i - 1) + 0.74]} to={[peX(j) + LANE, peZ(i) - 0.74]} color={COL_B} />
        )),
      )}
      {Array.from({ length: M }, (_, i) =>
        Array.from({ length: N }, (_, j) => (
          <PE key={`${i}${j}`} i={i} j={j} cycle={cycle} selected={selected === `${i},${j}`} hovered={hovered === `${i},${j}`} onSelect={onSelect} onHover={onHover} />
        )),
      )}
      <Draggable3D axis="x" onDragStart={startDrag('x')} onDrag={moveDrag('x')} onDragEnd={onDragEnd}>
        {aTokens.map((tk) => (
          <Token key={tk.key} value={tk.value} color={COL_A} laneAxis="x" lane={tk.lane} index={tk.index} tRef={tRef} />
        ))}
        <Pusher axis="x" tRef={tRef} />
      </Draggable3D>
      <Draggable3D axis="z" onDragStart={startDrag('z')} onDrag={moveDrag('z')} onDragEnd={onDragEnd}>
        {bTokens.map((tk) => (
          <Token key={tk.key} value={tk.value} color={COL_B} laneAxis="z" lane={tk.lane} index={tk.index} tRef={tRef} />
        ))}
        <Pusher axis="z" tRef={tRef} />
      </Draggable3D>
      <Label3D position={[ox - 4.0, 0.1, oz + (M - 1) * P + 0.55]}>{narrow ? 'A →' : 'A, one row per lane →'}</Label3D>
      <Label3D position={[ox + (N - 1) * P + 1.75, 0.1, oz - 4.0]}>{narrow ? 'B ↓' : 'B, one column per lane ↓'}</Label3D>
    </>
  );
}

export default function Systolic2x2Trace() {
  const stepper = useStepper(STEPS, { intervalMs: 1300 });
  const [dragT, setDragT] = useState(null);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  const narrow = useNarrow();
  const [preset, setPreset] = useState(narrow ? 'top' : 'perspective');
  const t = dragT ?? stepper.step - 1;
  const cycle = shownCycle(t);
  const macs = cycle >= 0 ? macsSoFar(SIM, cycle) : 0;
  const busy = cycle >= 0 ? SIM.cycles[cycle].busyCount : 0;

  const caption =
    cycle < 0
      ? 'Before the first clock edge. Row 1 of A and column 1 of B sit one slot further back: that one-cycle skew is what makes the right pairs meet.'
      : `${describeCycle(SIM, cycle)}${cycle === T - 1 ? ' All four outputs are done after 4 cycles: 8 MACs in 16 PE-cycles, 50% utilisation.' : ''}`;

  const sel = selected ? selected.split(',').map(Number) : null;
  const detail = sel
    ? (() => {
        const [i, j] = sel;
        const terms = Array.from({ length: K }, (_, k) => `${A2[i][k]} × ${B2[k][j]}`);
        const c0 = i + j;
        return `PE(${i},${j}) builds C[${i}][${j}] = ${terms.join(' + ')} = ${SIM.result[i][j]}. Its operands meet it in cycles ${c0} to ${doneCycle(i, j, K)}, because row ${i} of A is delayed ${i} cycle${i === 1 ? '' : 's'} and column ${j} of B ${j}.`;
      })()
    : null;

  const accNow = (i, j) => (cycle >= 0 ? SIM.cycles[cycle].pe[i][j].acc : 0);
  const doneNow = (i, j) => cycle >= doneCycle(i, j, K);
  const usedNow = cycle >= 0 ? SIM.cycles[cycle].pe : null;

  return (
    <FigureFrame
      title="A 2 × 2 systolic array, cycle by cycle"
      kind="3d"
      hint="Drag the orange bar (or the blue A values) into the array one cycle at a time, and watch each PE add a × b."
      aspect={narrow ? '1 / 1' : '16 / 10'}
      caption="Skewing the inputs by one cycle per row and column makes A[i][k] and B[k][j] arrive at PE(i, j) in the same cycle. The work crosses the array as a diagonal wavefront, and C[1][1] finishes last, at cycle 3."
      illustrative="the PEs, tokens and board are drawn for clarity, not to a real layout. The values are the chapter's simulated trace."
      description={`Output-stationary 2 by 2 systolic array computing A = [[1, 2], [3, 4]] times B = [[5, 6], [7, 8]] = [[19, 22], [43, 50]]. A rows enter from the left, row 1 one cycle late; B columns enter from the top, column 1 one cycle late. Accumulators after cycles 0 to 3: (5, 0, 0, 0), (19, 6, 15, 0), (19, 22, 43, 18), (19, 22, 43, 50). Showing ${cycle < 0 ? 'the state before cycle 0' : `cycle ${cycle}`}: accumulators ${[0, 1].flatMap((i) => [0, 1].map((j) => accNow(i, j))).join(', ')}.`}
      controls={
        <>
          <StepControls stepper={stepper} count={STEPS} caption={caption} />
          <MatrixTriplet
            A={A2}
            B={B2}
            C={[0, 1].map((i) => [0, 1].map((j) => ({ value: accNow(i, j), done: doneNow(i, j) })))}
            highlightA={(i, k) => !!usedNow && usedNow[i].some((p, j) => p.busy && cycle - i - j === k)}
            highlightB={(k, j) => !!usedNow && usedNow.some((row, i) => row[j].busy && cycle - i - j === k)}
          />
          <Readout label="Clock" value={cycle < 0 ? 'not started' : `cycle ${cycle}`} />
          <Readout label="PEs busy" value={`${busy} of 4`} />
          <Readout label="MACs done" value={`${macs} of 8`} tone={macs === 8 ? 'good' : undefined} />
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Inspect a PE</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {['0,0', '0,1', '1,0', '1,1'].map((id) => (
                <Button key={id} primary={selected === id} onClick={() => setSelected(selected === id ? null : id)} aria-pressed={selected === id}>
                  PE({id})
                </Button>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>View</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[
                ['perspective', 'Perspective'],
                ['top', 'Top'],
                ['side', 'Front'],
              ].map(([id, label]) => (
                <Button key={id} primary={preset === id} onClick={() => setPreset(id)} aria-pressed={preset === id}>
                  {label}
                </Button>
              ))}
            </div>
          </div>
          {detail && (
            <p style={{ margin: 0, flexBasis: '100%', fontSize: '0.92rem' }} aria-live="polite">
              {detail}
            </p>
          )}
        </>
      }
    >
      <Stage3D camera={{ position: PRESETS[preset].pos, fov: 34 }} target={PRESETS[preset].target} label="3D model of a 2 by 2 systolic array with skewed input queues" minDistance={5} maxDistance={26}>
        <Scene
          narrow={narrow}
          t={t}
          dragging={dragT !== null}
          onDragT={(v) => {
            if (stepper.playing) stepper.pause();
            setDragT(v);
          }}
          onDragEnd={() => {
            if (dragT !== null) stepper.setStep(Math.round(dragT) + 1);
            setDragT(null);
          }}
          selected={selected}
          onSelect={setSelected}
          hovered={hovered}
          onHover={setHovered}
          preset={preset}
        />
      </Stage3D>
    </FigureFrame>
  );
}
