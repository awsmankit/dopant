// The Vega 10 package in its own millimetres: origin at its centre on the board's top surface, x to
// the right, z towards the HBM2 side (the board's PCIe edge), y up. Sizes from [HC29], [HC28] and
// [PHOTO] (see vega10.js). Vega 10 has no lid: the die and the memory stacks are bare.
import { useEffect, useMemo } from 'react';
import { SphereGeometry } from 'three';
import { RealMat } from '../../figures/hardware3d/realism.jsx';
import { finish as F } from '../../figures/hardware3d/realismKit.js';
import { PKG, DIE, DIE_AT, HBM, HBM_AT, INTERPOSER } from './vega10.js';
import { pkgCaps } from './layout.js';
import { substrateTexture, hbmTexture } from './textures.js';
import { Instances, Pick } from './kit.jsx';
import { roundedBox, unitBox, stateOf } from './geom.js';

const BALL = new SphereGeometry(0.3, 8, 5);
const LAMINATE = { color: '#3a3f2c', metalness: 0, roughness: 0.62 };
const MASK = { color: '#ffffff', metalness: 0, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 };
const UNDERFILL = { color: '#2d2a22', metalness: 0, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 };
const CAP = { color: '#b49c78', metalness: 0, roughness: 0.5 };
// Back-ground silicon of the top DRAM die: bright, fine grinding streaks.
const HBM_TOP = { color: '#d4d7dd', metalness: 0.35, roughness: 0.34, clearcoat: 0.2, clearcoatRoughness: 0.25 };
const HBM_SIDE = { color: '#26272b', metalness: 0, roughness: 0.5 };
// The die's polished back, as seen before we "look through" it (DieSurface draws the top).
const DIE_EDGE = F.siliconEdge;

// BGA balls: the two outer rings of a 1 mm grid (ILLUSTRATIVE pitch; the inner ones cannot be seen).
function ballGrid() {
  const list = [];
  for (let i = -23; i <= 23; i++) {
    for (let j = -23; j <= 23; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) >= 22) list.push([i, j]);
    }
  }
  return list;
}
const placeBall = ([i, j], d) => {
  d.position.set(i, PKG.ball * 0.5, j);
  d.scale.set(1, 0.8, 1);
};
const capY = PKG.subTop;
const placeCap = (c, d) => {
  d.position.set(c.x, capY + c.h / 2, c.z);
  d.rotation.y = c.rot ? Math.PI / 2 : 0;
  d.scale.set(c.w * 0.64, c.h, c.d);
};
const placeCapEnd = (e, d) => {
  const c = e.c;
  const off = (c.w / 2 - c.w * 0.09) * e.side;
  d.position.set(c.x + (c.rot ? 0 : off), capY + c.h / 2, c.z + (c.rot ? -off : 0));
  d.rotation.y = c.rot ? Math.PI / 2 : 0;
  d.scale.set(c.w * 0.18, c.h * 1.03, c.d * 1.04);
};

export default function Package({ selected, onPick }) {
  const tex = useMemo(() => ({ substrate: substrateTexture(), hbm: hbmTexture() }), []);
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const s = (id) => stateOf(selected, id);
  const balls = useMemo(() => ballGrid(), []);
  const caps = pkgCaps();
  const capEnds = useMemo(() => caps.flatMap((c) => [{ c, side: -1 }, { c, side: 1 }]), [caps]);
  const intBottom = PKG.subTop + PKG.c4;

  return (
    <group>
      <Pick id="substrate" onPick={onPick}>
        <Instances items={balls} place={placeBall} geometry={BALL}>
          <RealMat state={s('substrate')} {...F.solder} />
        </Instances>
        <mesh geometry={roundedBox(PKG.size, PKG.substrate, PKG.size, 0.25)} position-y={PKG.ball + PKG.substrate / 2} castShadow receiveShadow>
          {[0, 1, 3, 4, 5].map((i) => (
            <RealMat key={i} attach={`material-${i}`} state={s('substrate')} {...LAMINATE} />
          ))}
          <RealMat attach="material-2" state={s('substrate')} {...MASK} map={tex.substrate} />
        </mesh>
      </Pick>

      <Pick id="pkgcap" onPick={onPick}>
        <Instances items={caps} place={placeCap} geometry={unitBox}>
          <RealMat state={s('pkgcap')} {...CAP} />
        </Instances>
        <Instances items={capEnds} place={placeCapEnd} geometry={unitBox}>
          <RealMat state={s('pkgcap')} {...F.tin} />
        </Instances>
      </Pick>

      <Pick id="interposer" onPick={onPick}>
        {/* underfill: the epoxy fillet that wicks round the interposer's edge */}
        <mesh geometry={roundedBox(INTERPOSER.w + 1.6, 0.16, INTERPOSER.d + 1.6, 0.07)} position-y={PKG.subTop + 0.08} receiveShadow>
          <RealMat state={s('interposer')} {...UNDERFILL} />
        </mesh>
        <mesh geometry={roundedBox(INTERPOSER.w, PKG.interposer, INTERPOSER.d, 0.03)} position-y={intBottom + PKG.interposer / 2} castShadow receiveShadow>
          <RealMat state={s('interposer')} {...F.interposer} />
        </mesh>
        {/* underfill under the chips, showing as a thin dark line along their edges */}
        <mesh geometry={roundedBox(DIE.w + 0.3, PKG.micro + 0.02, INTERPOSER.d - 1.2, 0.01)} position-y={PKG.intTop + PKG.micro / 2}>
          <RealMat state={s('interposer')} {...UNDERFILL} />
        </mesh>
      </Pick>

      <Pick id="die" onPick={onPick}>
        <mesh geometry={roundedBox(DIE.w, DIE.h, DIE.d, 0.04)} position={[DIE_AT.x, PKG.chipBottom + DIE.h / 2, DIE_AT.z]} castShadow receiveShadow>
          <RealMat state={s('die')} {...DIE_EDGE} />
        </mesh>
      </Pick>

      <Pick id="hbm" onPick={onPick}>
        {HBM_AT.map((h) => (
          <mesh key={h.x} geometry={roundedBox(HBM.w, HBM.h, HBM.d, 0.05)} position={[h.x, PKG.chipBottom + HBM.h / 2, h.z]} castShadow receiveShadow>
            {[0, 1, 3, 4, 5].map((i) => (
              <RealMat key={i} attach={`material-${i}`} state={s('hbm')} {...HBM_SIDE} />
            ))}
            <RealMat attach="material-2" state={s('hbm')} {...HBM_TOP} map={tex.hbm} />
          </mesh>
        ))}
      </Pick>
    </group>
  );
}
