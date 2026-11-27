import { useCallback, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { Stage3D, Label3D } from '../kit/three.jsx';
import { ui, materials as mat } from '../kit/theme.js';
import { PartMat, CutBox, ExplodeLayer, Pick, GridInstances, CameraRig, PartList, PathLine, ButtonRow, DetailCard, ControlPanel } from './sceneKit.jsx';
import { partState, useDriver, useCanvasTexture, useLift, useNarrow, rowStyle } from './sceneHooks.js';
import { A100, HBM_PARTS, a100Summary } from './hbmModel.js';

// An accelerator package cut through the middle: a processor die with an HBM stack on each side, on a
// silicon interposer, on an organic substrate. The eight DRAM dies of each stack can be dragged apart to
// show the TSVs and micro-bumps between them. Units are arbitrary; thicknesses are exaggerated.

const N = A100.diesPerStack; // 8
const GAP = 0.3; // explode spacing per die
const LIFT = (N * GAP) / 2.6;
const TARGET = [0, 1.0, -1.2];
const VIEWS = {
  perspective: { position: [6.6, 4.6, 8.6], target: TARGET },
  section: { position: [1.2, 1.6, 10.4], target: TARGET },
  stack: { position: [4.6, 2.6, 4.4], target: [2.35, 1.5, -0.3] },
};
const farther = (v, k) => ({ ...v, position: v.position.map((c, i) => v.target[i] + (c - v.target[i]) * k) });
const VIEWS_NARROW = Object.fromEntries(Object.entries(VIEWS).map(([key, v]) => [key, farther(v, 1.3)]));

const SX = [2.35, -2.35]; // stack centres
const SW = 1.3; // stack width
const SD = 1.0; // stack depth (half model)
const Y = { subBot: 0.26, subTop: 0.61, intBot: 0.71, intTop: 0.91, dieBot: 0.97 };
const BASE_H = 0.14;
const DIE_H = 0.075;
const BUMP_H = 0.035;
const PITCH_Y = DIE_H + BUMP_H;
const GPU_W = 2.6;
const GPU_H = Y.dieBot + BASE_H + N * PITCH_Y - Y.dieBot; // same height as the stacks
const dieBottom = (k) => Y.dieBot + BASE_H + (k - 1) * PITCH_Y + BUMP_H; // k = 1..N
const TSV_DX = 0.14;
const TRACE_X = SX[0] - 2 * TSV_DX; // the TSV column the data path follows

// ---------- cut-face textures ----------

function drawInterposer(ctx, w, h) {
  ctx.fillStyle = '#5d6b82';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#cfd8e0';
  ctx.fillRect(0, 0, w, h * 0.36);
  const xOf = (x) => ((x + 3.3) / 6.6) * w;
  ctx.fillStyle = '#c9a27e';
  for (const y of [0.06, 0.25]) for (let x = 0; x < w; x += 20) ctx.fillRect(x, y * h, 12, h * 0.05);
  // the stack-to-processor data wires: many parallel lines, drawn as a dense copper band
  ctx.fillStyle = '#c47a45';
  for (const [a, b] of [[0.9, SX[0]], [SX[1], -0.9]]) {
    for (let i = 0; i < 3; i++) ctx.fillRect(xOf(a), h * (0.1 + i * 0.05), xOf(b) - xOf(a), h * 0.03);
  }
  for (let x = -3.0; x <= 3.01; x += 0.4) if (Math.abs(x) > 2.9 || Math.abs(x) < 0.6) ctx.fillRect(xOf(x) - 5, h * 0.36, 10, h * 0.64);
}

function drawSubstrate(ctx, w, h) {
  ctx.fillStyle = '#7a6440';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#a88a5a';
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  ctx.fillStyle = '#1d5c3a';
  ctx.fillRect(0, 0, w, h * 0.05);
  ctx.fillRect(0, h * 0.95, w, h * 0.05);
  ctx.fillStyle = '#c47a45';
  for (const y of [0.12, 0.22, 0.75, 0.85]) for (let x = 0; x < w; x += 70) ctx.fillRect(x, y * h, 52, h * 0.04);
}

function drawGpu(ctx, w, h) {
  ctx.fillStyle = '#6c7b92';
  ctx.fillRect(0, 0, w, h);
  ['#3e86c9', '#c47a45', '#7b5fc4', '#c47a45', '#2c4a7a'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, h * (0.88 + i * 0.024), w, h * 0.022);
  });
}

function drawDram(ctx, w, h) {
  ctx.fillStyle = '#8f9bb0';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#3e86c9'; // memory arrays and wiring on the active face
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

function drawBase(ctx, w, h) {
  ctx.fillStyle = '#56657d';
  ctx.fillRect(0, 0, w, h);
  ['#7b5fc4', '#c47a45', '#2c4a7a'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, h * (0.78 + i * 0.07), w, h * 0.06);
  });
}

// ---------- parts ----------

function Tsvs({ y, h, state }) {
  return (
    <>
      {SX.map((x) => (
        <GridInstances key={x} nx={7} nz={1} pitch={TSV_DX} x0={x} y={y + h / 2}>
          <cylinderGeometry args={[0.03, 0.03, h + 0.004, 12]} />
          <PartMat state={state} {...mat.copper} />
        </GridInstances>
      ))}
    </>
  );
}

function Bumps({ y, state, xs = SX, nx = 7, nz = 6, pitch = TSV_DX }) {
  return (
    <>
      {xs.map((x) => (
        <GridInstances key={x} nx={nx} nz={nz} pitch={pitch} x0={x} z0={-((nz - 1) * pitch) / 2} y={y + BUMP_H / 2}>
          <cylinderGeometry args={[0.034, 0.034, BUMP_H, 10]} />
          <PartMat state={state} {...mat.solder} />
        </GridInstances>
      ))}
    </>
  );
}

function Scene({ explode, setExplode, selected, die, onSelect, hovered, onHover, showPath, view, showLabels }) {
  const groups = useRef({});
  const updaters = useRef(new Set());
  const [liftRef, applyLift] = useLift();
  const register = useCallback((fn) => {
    updaters.current.add(fn);
    return () => updaters.current.delete(fn);
  }, []);
  const tex = {
    interposer: useCanvasTexture(2048, 64, drawInterposer),
    substrate: useCanvasTexture(1024, 52, drawSubstrate),
    gpu: useCanvasTexture(512, 200, drawGpu),
    dram: useCanvasTexture(256, 16, drawDram),
    base: useCanvasTexture(256, 28, drawBase),
  };

  useDriver(
    explode,
    (t) => {
      for (let k = 1; k <= N; k++) {
        const g = groups.current[`dram-${k}`];
        if (g) g.position.y = k * GAP * t;
      }
      applyLift(LIFT * t);
      updaters.current.forEach((fn) => fn(t));
    },
    { from: 0 },
  );

  const st = (id) => partState(id, selected, hovered);
  const dramState = (k) => {
    if (selected === 'dram') return die === k || die == null ? 'selected' : 'dim';
    return st('dram');
  };
  const pick = { onSelect, onHover };
  const layer = { groups, explode, setExplode, onSelect, onHover };

  // The data path: from the top die down one TSV column into the base die, then sideways through the
  // interposer to the processor. [x, y, explode index].
  const path = [
    ...Array.from({ length: N }, (_, i) => {
      const k = N - i;
      return [TRACE_X, dieBottom(k) + DIE_H / 2, k];
    }),
    [TRACE_X, Y.dieBot + BASE_H / 2, 0],
    [TRACE_X, Y.intTop - 0.05, 0],
    [0.9, Y.intTop - 0.05, 0],
    [0.9, Y.dieBot + 0.25, 0],
  ];

  return (
    <>
      <CameraRig view={view} liftRef={liftRef} />

      {/* Fixed parts: substrate, interposer, processor, base dies. */}
      <ExplodeLayer id="substrate" travel={0} {...layer}>
        <GridInstances nx={18} nz={6} pitch={0.42} y={0.13} z0={-1.35}>
          <sphereGeometry args={[0.13, 18, 12]} />
          <PartMat state={st('substrate')} {...mat.solder} />
        </GridInstances>
        <CutBox size={[8, Y.subTop - Y.subBot, 2.7]} y={Y.subBot} state={st('substrate')} face={tex.substrate} color="#1d5c3a" roughness={0.55} />
        <GridInstances nx={34} nz={11} pitch={0.19} y={0.66} z0={-1.1}>
          <icosahedronGeometry args={[0.05, 1]} />
          <PartMat state={st('substrate')} {...mat.solder} />
        </GridInstances>
        {showLabels && (
          <Label3D position={[4.2, 0.44, -1.35]} active={selected === 'substrate'} onClick={() => onSelect('substrate')}>
            Substrate and balls
          </Label3D>
        )}
      </ExplodeLayer>

      <ExplodeLayer id="interposer" travel={0} {...layer}>
        <CutBox size={[6.6, Y.intTop - Y.intBot, 2.4]} y={Y.intBot} state={st('interposer')} face={tex.interposer} color={mat.silicon.color} metalness={0.6} roughness={0.3} />
        <Label3D position={[1.62, Y.intTop - 0.06, 0.08]} tone="accent" active={selected === 'interposer'} onClick={() => onSelect('interposer')}>
          {`${A100.pinsPerStack.toLocaleString('en-US')} data wires per stack`}
        </Label3D>
      </ExplodeLayer>

      <ExplodeLayer id="gpu" travel={0} {...layer}>
        <Pick id="ubump" {...pick}>
          <Bumps y={Y.intTop + 0.025} xs={[0]} nx={17} nz={14} pitch={0.15} state={st('ubump')} />
        </Pick>
        <CutBox size={[GPU_W, GPU_H, 2.2]} y={Y.dieBot} state={st('gpu')} face={tex.gpu} color="#7f8ca2" metalness={0.75} roughness={0.25} />
        {showLabels && (
          <Label3D position={[0, Y.dieBot + GPU_H * 0.55, 0.08]} active={selected === 'gpu'} onClick={() => onSelect('gpu')}>
            Processor
          </Label3D>
        )}
      </ExplodeLayer>

      <ExplodeLayer id="base" travel={0} {...layer}>
        <Pick id="ubump" {...pick}>
          <Bumps y={Y.intTop + 0.025} state={st('ubump')} />
        </Pick>
        {SX.map((x) => (
          <CutBox key={x} size={[SW, BASE_H, SD]} x={x} y={Y.dieBot} state={st('base')} face={tex.base} color="#56657d" metalness={0.6} roughness={0.3} />
        ))}
        <Pick id="tsv" {...pick}>
          <Tsvs y={Y.dieBot} h={BASE_H} state={st('tsv')} />
        </Pick>
        {showLabels && (
          <Label3D position={[SX[0] + SW / 2 + 0.55, Y.dieBot + BASE_H / 2, -0.5]} active={selected === 'base'} onClick={() => onSelect('base')}>
            Base die
          </Label3D>
        )}
      </ExplodeLayer>

      {/* The eight DRAM dies of each stack, each with the micro-bumps beneath it and its TSVs. */}
      {Array.from({ length: N }, (_, i) => {
        const k = i + 1;
        const y0 = dieBottom(k);
        return (
          <ExplodeLayer key={k} id={`dram-${k}`} travel={k * GAP} {...layer}>
            <Pick id="ubump" {...pick}>
              <Bumps y={y0 - BUMP_H} state={st('ubump')} />
            </Pick>
            {SX.map((x) => (
              <CutBox key={x} size={[SW, DIE_H, SD]} x={x} y={y0} state={dramState(k)} face={tex.dram} color="#97a3b7" metalness={0.55} roughness={0.32} />
            ))}
            <Pick id="tsv" {...pick}>
              <Tsvs y={y0} h={DIE_H} state={st('tsv')} />
            </Pick>
            {showLabels && k === N && (
              <Label3D position={[SX[0] + SW / 2 + 0.6, y0 + DIE_H / 2, -0.5]} active={selected === 'dram'} onClick={() => onSelect(`dram-${N}`)}>
                {`DRAM dies ×${N}`}
              </Label3D>
            )}
            {showLabels && k === 4 && (
              <Label3D position={[TRACE_X - 0.55, y0 + DIE_H / 2, 0.1]} active={selected === 'tsv'} onClick={() => onSelect('tsv')}>
                TSVs
              </Label3D>
            )}
            {selected === 'dram' && die === k && (
              <Label3D position={[SX[1], y0 + DIE_H / 2, 0.1]} tone="accent">{`DRAM die ${k} of ${N}`}</Label3D>
            )}
          </ExplodeLayer>
        );
      })}

      {showPath && <PathLine points={path} color={ui.blue} register={register} gap={GAP} z={0.08} />}
    </>
  );
}

export default function HbmStackStructure() {
  const [explode, setExplode] = useState(0.3);
  const [selected, setSelected] = useState(null);
  const [die, setDie] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [showPath, setShowPath] = useState(false);
  const [view, setView] = useState(null);
  const narrow = useNarrow();
  const views = narrow ? VIEWS_NARROW : VIEWS;
  const go = (key) => setView({ ...views[key], n: Date.now() });
  const s = a100Summary();
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  const select = useCallback((id) => {
    if (id?.startsWith('dram-')) {
      const k = Number(id.slice(5));
      setDie((d) => (d === k ? null : k));
      setSelected((cur) => (cur === 'dram' ? cur : 'dram'));
      return;
    }
    setDie(null);
    setSelected((cur) => (cur === id ? null : id));
  }, []);
  const hover = useCallback((id) => setHovered(id?.startsWith('dram-') ? 'dram' : id), []);
  const part = HBM_PARTS.find((p) => p.id === selected);

  return (
    <FigureFrame
      title="How an HBM stack gets its width"
      kind="3d"
      aspect={narrow ? '1 / 1' : '16 / 10'}
      hint="Drag the top DRAM die upward to fan the stack out, then click the copper TSVs and the dies to name them."
      caption={`An HBM stack is eight DRAM dies on a base die, wired straight through by TSVs. Its ${fmt(A100.pinsPerStack)} data wires run a short way across the interposer to the processor: wide and slow per wire (${s.rate} Gb/s) instead of narrow and fast.`}
      illustrative="the package is cut in half, thicknesses are exaggerated, and only a few TSVs and bumps are drawn where a real stack has thousands. It is not any specific product; the numbers are the A100's as the chapter gives them."
      description={`A 3D cutaway of an accelerator package: a processor die in the centre and an HBM stack on each side, all on a silicon interposer over an organic substrate with solder balls. Each stack is a base logic die with 8 DRAM dies above it, joined by copper through-silicon vias and micro-bumps. The interposer carries ${fmt(A100.pinsPerStack)} data wires per stack to the processor. A100 numbers: ${A100.stacks} active stacks, ${fmt(s.pins)} data wires, ${s.rate} Gb/s per wire, ${fmt(s.perStackGBs)} GB/s per stack and ${fmt(s.totalGBs)} GB/s in total. The DRAM dies are ${Math.round(explode * 100)} % fanned out.${part ? ` Selected: ${part.name}${selected === 'dram' && die ? `, die ${die} of ${N}` : ''}.` : ''}`}
      controls={
        <ControlPanel>
          <div style={{ ...rowStyle, gap: 8 }}>
            <Readout label="Data wires per stack" value={fmt(A100.pinsPerStack)} />
            <Readout label="Rate per wire" value={`${s.rate} Gb/s`} />
            <Readout label={`One stack: ${fmt(A100.pinsPerStack)} × ${s.rate} ÷ 8`} value={`${fmt(s.perStackGBs)} GB/s`} />
            <Readout label={`A100: ${A100.stacks} stacks, ${fmt(s.pins)} wires`} value={`${fmt(s.totalGBs)} GB/s`} tone="good" />
          </div>
          <div style={{ ...rowStyle, gap: 16 }}>
            <ButtonRow
              label="Stack"
              items={[
                { label: 'Close up', onClick: () => setExplode(0), active: explode === 0 },
                { label: 'Fan out', onClick: () => setExplode(1), active: explode === 1 },
                { label: showPath ? 'Hide data path' : 'Trace a data wire', onClick: () => setShowPath((v) => !v), active: showPath },
              ]}
            />
            <ButtonRow
              label="View"
              items={[
                { label: 'Perspective', onClick: () => go('perspective') },
                { label: 'Cut face', onClick: () => go('section') },
                { label: 'Close to a stack', onClick: () => go('stack') },
              ]}
            />
          </div>
          <PartList parts={HBM_PARTS} selected={selected} onSelect={(id) => select(id === 'dram' ? `dram-${N}` : id ?? selected)} />
          {showPath && (
            <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: ui.blue }}>
              One data wire: down a TSV column through every DRAM die into the base die, then sideways through the interposer to the processor. A stack has {fmt(A100.pinsPerStack)} of these data wires.
            </p>
          )}
          <DetailCard part={part} empty="Click a die, a TSV or the interposer, or pick a part above.">
            {selected === 'dram' && die ? <strong>{` This is die ${die} of ${N}, counted from the bottom.`}</strong> : null}
          </DetailCard>
        </ControlPanel>
      }
    >
      <Stage3D key={narrow ? 'n' : 'w'} camera={{ position: views.perspective.position, fov: 30 }} target={TARGET} minDistance={3} maxDistance={22} label="3D cutaway of a processor with an HBM stack on each side. Drag a DRAM die up to fan the stack out; drag elsewhere to rotate. The buttons below do the same with a keyboard.">
        <Scene
          explode={explode}
          setExplode={setExplode}
          selected={selected}
          die={die}
          onSelect={select}
          hovered={hovered}
          onHover={hover}
          showPath={showPath}
          view={view}
          showLabels={!narrow || explode >= 0.5}
        />
      </Stage3D>
    </FigureFrame>
  );
}
