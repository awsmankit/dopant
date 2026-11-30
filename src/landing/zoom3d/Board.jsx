// The Radeon RX Vega 64 / Vega Frontier Edition reference board with its cooler removed, in board
// millimetres (see vega10.js for the coordinate system and sources). The package is drawn separately
// (Package.jsx) at its own origin.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RealMat } from '../../figures/hardware3d/realism.jsx';
import { finish as F } from '../../figures/hardware3d/realismKit.js';
import { BOARD, PCIE, CHOKE, DIRECTFET, POLYCAP, PCIE8, uvToWorld } from './vega10.js';
import { boardParts } from './layout.js';
import {
  boardTexture,
  boardDetailTexture,
  DETAIL,
  socketTexture,
  bracketAlpha,
  BRACKET,
  chokeTopTexture,
  polycapTopTexture,
} from './textures.js';
import { Instances, Pick } from './kit.jsx';
import { roundedBox, unitBox, stateOf } from './geom.js';

const at = (u, v, y = 0) => {
  const [x, z] = uvToWorld(u, v);
  return [x, y, z];
};

// Finishes. The reference board's solder mask is black; ferrite chokes are dark grey and matte.
const MASK = { color: '#ffffff', metalness: 0, roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.18 };
const EDGE = { color: '#3b3a2c', metalness: 0, roughness: 0.7 };
const FERRITE = { color: '#3a3b3d', metalness: 0.15, roughness: 0.72 };
const NYLON = { color: '#1d1d1f', metalness: 0, roughness: 0.55, clearcoat: 0.1 };
const MLCC = { color: '#a08a68', metalness: 0, roughness: 0.55 };
const STEEL = { color: '#c3c6c9', metalness: 1, roughness: 0.36 };

function useTextures() {
  const t = useMemo(
    () => ({
      board: boardTexture(),
      detail: boardDetailTexture(),
      pcie8: socketTexture('pcie8'),
      dp: socketTexture('dp'),
      hdmi: socketTexture('hdmi'),
      bracket: bracketAlpha(boardParts().ports),
      choke: chokeTopTexture(),
      polycap: polycapTopTexture(),
    }),
    [],
  );
  useEffect(() => () => Object.values(t).forEach((x) => x.dispose()), [t]);
  return t;
}

function boardShape() {
  const s = new THREE.Shape();
  const b = BOARD.bodyBottom;
  s.moveTo(0, b);
  s.lineTo(PCIE.start, b);
  s.lineTo(PCIE.start, 0.8);
  s.lineTo(PCIE.start + 0.8, 0);
  s.lineTo(PCIE.keyAt, 0);
  s.lineTo(PCIE.keyAt, 6.5);
  s.lineTo(PCIE.keyAt + PCIE.key, 6.5);
  s.lineTo(PCIE.keyAt + PCIE.key, 0);
  s.lineTo(PCIE.end - 0.8, 0);
  s.lineTo(PCIE.end, 0.8);
  s.lineTo(PCIE.end, b);
  s.lineTo(BOARD.length, b);
  s.lineTo(BOARD.length, BOARD.height - 3);
  s.quadraticCurveTo(BOARD.length, BOARD.height, BOARD.length - 3, BOARD.height);
  s.lineTo(0, BOARD.height);
  s.closePath();
  return s;
}

function contacts() {
  const list = [];
  for (let i = 0; i < PCIE.first; i++) list.push(PCIE.start + 1.15 + 0.5 + i * PCIE.pitch);
  for (let i = 0; i < PCIE.second; i++) list.push(PCIE.keyAt + PCIE.key + 0.5 + i * PCIE.pitch);
  return list;
}

const placeChoke = (c, d) => d.position.set(...at(c.u, c.v, CHOKE.h / 2));
const placeFet = (f, d) => d.position.set(...at(f.u, f.v, DIRECTFET.h / 2));
const placePolycap = (c, d) => {
  d.position.set(...at(c.u, c.v, POLYCAP.h / 2));
  if (c.rot) d.rotation.y = Math.PI / 2;
};
const placeMlcc = (m, d) => {
  d.position.set(...at(m.u, m.v, m.h / 2));
  d.rotation.y = m.rot ? Math.PI / 2 : 0;
  d.scale.set(m.w * 0.62, m.h, m.d);
};
// two tinned ends per ceramic capacitor
const placeMlccEnd = (e, d) => {
  const m = e.m;
  const off = (m.w / 2 - m.w * 0.1) * e.side;
  const [x, z] = m.rot ? [0, -off] : [off, 0];
  const [cx, , cz] = at(m.u, m.v);
  d.position.set(cx + x, m.h / 2, cz + z);
  d.rotation.y = m.rot ? Math.PI / 2 : 0;
  d.scale.set(m.w * 0.2, m.h * 1.02, m.d * 1.04);
};
const placeIc = ([u, v, w, d2, h], d) => {
  d.position.set(...at(u, v, h / 2));
  d.scale.set(w, h, d2);
};
const placeContactTop = (u, d) => {
  d.position.set(...at(u, 0.5 + PCIE.contactL / 2, 0.02));
  d.scale.set(PCIE.contactW, 0.04, PCIE.contactL);
};
const placeContactBottom = (u, d) => {
  d.position.set(...at(u, 0.5 + PCIE.contactL / 2, -BOARD.thick - 0.02));
  d.scale.set(PCIE.contactW, 0.04, PCIE.contactL);
};
const placeLed = (l, d) => {
  d.position.set(...at(l.u, l.v, 0.35));
  d.scale.set(1.6, 0.7, 0.8);
};

export default function Board({ selected, onPick }) {
  const tex = useTextures();
  const parts = boardParts();
  const s = (id) => stateOf(selected, id);

  const pcb = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(boardShape(), { depth: BOARD.thick, bevelEnabled: false, curveSegments: 6 });
    g.rotateX(-Math.PI / 2);
    g.translate(-BOARD.length / 2, -BOARD.thick, 55.575);
    return g;
  }, []);
  useEffect(() => () => pcb.dispose(), [pcb]);

  const contactList = useMemo(() => contacts(), []);
  const mlccEnds = useMemo(() => parts.mlcc.flatMap((m) => [{ m, side: -1 }, { m, side: 1 }]), [parts]);
  const detailAt = at(DETAIL.u0 + DETAIL.w / 2, DETAIL.v0 + DETAIL.h / 2, 0);

  return (
    <group>
      <Pick id="pcb" onPick={onPick}>
        {/* receives shadows only: nothing lies below the board, and as a caster it darkened the parts */}
        <mesh geometry={pcb} receiveShadow>
          <RealMat attach="material-0" state={s('pcb')} {...MASK} map={tex.board} />
          <RealMat attach="material-1" state={s('pcb')} {...EDGE} />
        </mesh>
        <mesh position={detailAt} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[DETAIL.w, DETAIL.h]} />
          <RealMat state={s('pcb')} {...MASK} map={tex.detail} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-4} />
        </mesh>
      </Pick>

      <Pick id="pcie" onPick={onPick}>
        <Instances items={contactList} place={placeContactTop} geometry={unitBox}>
          <RealMat state={s('pcie')} {...F.gold} />
        </Instances>
        <Instances items={contactList} place={placeContactBottom} geometry={unitBox} castShadow={false}>
          <RealMat state={s('pcie')} {...F.gold} />
        </Instances>
      </Pick>

      <Pick id="choke" onPick={onPick}>
        <Instances items={parts.chokes} place={placeChoke} geometry={roundedBox(CHOKE.w, CHOKE.h, CHOKE.d, 0.45)}>
          {[0, 1, 3, 4, 5].map((i) => (
            <RealMat key={i} attach={`material-${i}`} state={s('choke')} {...FERRITE} />
          ))}
          <RealMat attach="material-2" state={s('choke')} {...FERRITE} color="#ffffff" map={tex.choke} />
        </Instances>
      </Pick>

      <Pick id="fet" onPick={onPick}>
        <Instances items={parts.fets} place={placeFet} geometry={roundedBox(DIRECTFET.w, DIRECTFET.h, DIRECTFET.d, 0.12)}>
          <RealMat state={s('fet')} {...F.tin} color="#c9cbcd" roughness={0.38} />
        </Instances>
      </Pick>

      <Pick id="polycap" onPick={onPick}>
        <Instances items={parts.polycaps} place={placePolycap} geometry={roundedBox(POLYCAP.w, POLYCAP.h, POLYCAP.d, 0.3)}>
          {[0, 1, 3, 4, 5].map((i) => (
            <RealMat key={i} attach={`material-${i}`} state={s('polycap')} {...F.mold} />
          ))}
          <RealMat attach="material-2" state={s('polycap')} {...F.mold} color="#ffffff" map={tex.polycap} />
        </Instances>
      </Pick>

      <Pick id="mlcc" onPick={onPick}>
        <Instances items={parts.mlcc} place={placeMlcc} geometry={unitBox}>
          <RealMat state={s('mlcc')} {...MLCC} />
        </Instances>
        <Instances items={mlccEnds} place={placeMlccEnd} geometry={unitBox}>
          <RealMat state={s('mlcc')} {...F.tin} />
        </Instances>
      </Pick>

      <Pick id="ic" onPick={onPick}>
        <Instances items={parts.ics} place={placeIc} geometry={unitBox}>
          <RealMat state={s('ic')} {...F.mold} />
        </Instances>
      </Pick>

      <Pick id="led" onPick={onPick}>
        <Instances items={parts.leds} place={placeLed} geometry={unitBox}>
          <RealMat state={s('led')} color="#eef1f4" roughness={0.3} metalness={0} clearcoat={0.6} transmission={0} />
        </Instances>
        {/* the DIP switch that sets the LEDs' colour, and the BIOS selector */}
        <mesh position={at(220, 104.5, 1.4)} castShadow>
          <boxGeometry args={[5.2, 2.8, 6]} />
          <RealMat state={s('led')} color="#b3261e" roughness={0.45} />
        </mesh>
        <mesh position={at(191, 108.4, 1.2)} castShadow>
          <boxGeometry args={[6.5, 2.4, 3.4]} />
          <RealMat state={s('led')} {...F.mold} />
        </mesh>
        {/* fan header */}
        <mesh position={at(216, 89, 2.2)} castShadow>
          <boxGeometry args={[6.2, 4.4, 3.6]} />
          <RealMat state={s('led')} color="#f1eee6" roughness={0.6} />
        </mesh>
      </Pick>

      <Pick id="power" onPick={onPick}>
        {parts.pcie8.map((p) => (
          <group key={p.u} position={at(p.u, p.v, PCIE8.h / 2)}>
            <mesh geometry={roundedBox(PCIE8.w, PCIE8.h, PCIE8.d, 0.5)} castShadow receiveShadow>
              {[0, 1, 2, 3, 4].map((i) => (
                <RealMat key={i} attach={`material-${i}`} state={s('power')} {...NYLON} />
              ))}
              <RealMat attach="material-5" state={s('power')} {...NYLON} color="#ffffff" map={tex.pcie8} />
            </mesh>
            {/* the latch ridge */}
            <mesh position={[0, PCIE8.h / 2 + 0.6, -PCIE8.d / 2 + 3]} castShadow>
              <boxGeometry args={[4.2, 1.2, 5]} />
              <RealMat state={s('power')} {...NYLON} />
            </mesh>
          </group>
        ))}
      </Pick>

      <Pick id="coil" onPick={onPick}>
        {parts.coils.map((c) => (
          <group key={c.u} position={at(c.u, c.v, 0)}>
            <mesh position-y={3} castShadow receiveShadow>
              <cylinderGeometry args={[3.7, 3.7, 4.6, 28]} />
              <RealMat state={s('coil')} {...F.copper} roughness={0.28} />
            </mesh>
            <mesh position-y={5.6} castShadow>
              <cylinderGeometry args={[4.1, 4.1, 0.8, 28]} />
              <RealMat state={s('coil')} {...FERRITE} />
            </mesh>
            <mesh position-y={0.4}>
              <cylinderGeometry args={[4.1, 4.1, 0.8, 28]} />
              <RealMat state={s('coil')} {...FERRITE} />
            </mesh>
          </group>
        ))}
      </Pick>

      <Pick id="port" onPick={onPick}>
        {parts.ports.map((p) => {
          const depth = 16.5;
          return (
            <mesh key={p.v} position={at(-0.6 + depth / 2, p.v, p.y0 + p.h / 2)} castShadow receiveShadow>
              <boxGeometry args={[depth, p.h, p.w]} />
              {[0, 2, 3, 4, 5].map((i) => (
                <RealMat key={i} attach={`material-${i}`} state={s('port')} {...STEEL} roughness={0.3} />
              ))}
              <RealMat attach="material-1" state={s('port')} color="#ffffff" metalness={0.6} roughness={0.4} map={p.kind === 'dp' ? tex.dp : tex.hdmi} />
            </mesh>
          );
        })}
      </Pick>

      <Pick id="bracket" onPick={onPick}>
        <mesh
          position={at(-1.0, (BRACKET.v0 + BRACKET.v1) / 2, (BRACKET.y0 + BRACKET.y1) / 2)}
          rotation-y={Math.PI / 2}
          castShadow
          receiveShadow
        >
          <planeGeometry args={[BRACKET.v1 - BRACKET.v0, BRACKET.y1 - BRACKET.y0]} />
          <RealMat state={s('bracket')} {...STEEL} alphaMap={tex.bracket} alphaTest={0.5} side={THREE.DoubleSide} />
        </mesh>
        {/* the bent-over top with its screw slot */}
        <mesh position={at(-6, BRACKET.v1 + 0.45, (BRACKET.y0 + BRACKET.y1) / 2)} castShadow receiveShadow>
          <boxGeometry args={[10, BRACKET.y1 - BRACKET.y0, 0.9]} />
          <RealMat state={s('bracket')} {...STEEL} />
        </mesh>
      </Pick>
    </group>
  );
}
