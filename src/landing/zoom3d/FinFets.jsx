// A patch of 14 nm FinFETs at the zoom spot, in nanometres (x along the die, z down it, y up from the
// top of the isolation oxide). Pitches from [WC18] and fin size from [WP14] (vega10.js): fins 8 nm
// wide and 38 nm above the oxide every 48 nm, gates every 84 nm, rows 576 nm tall. Gate length, gate
// height, spacers, the raised source/drain and the contacts are ILLUSTRATIVE shapes. The layout (which
// gaps get a contact, where the fins are cut) follows the same hash as the die-surface drawing.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RealMat } from '../../figures/hardware3d/realism.jsx';
import { siFinish as SI } from '../../figures/silicon3d/realismSiliconKit.js';
import { FIN, GATE, ROW } from './vega10.js';
import { buildPatch, TOP, SPACER } from './finfetPatch.js';
import { Instances, Pick } from './kit.jsx';
import { roundedBox, stateOf } from './geom.js';

const NITRIDE = { color: '#6f777f', metalness: 0.05, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4 };
// Gate: the replacement metal gate's fill seen from above, a little warmer than the contacts.
const GATE_METAL = { ...SI.gateMetal, color: '#a89f90', metalness: 0.7, roughness: 0.32 };

const placeGate = (g, d) => d.position.set(g.x, TOP / 2, g.z);
const placeSpacer = (g, d) => d.position.set(g.x, (TOP - 6) / 2, g.z);
const placeFin = (f, d) => {
  d.position.set((f.x0 + f.x1) / 2, (FIN.h - 20) / 2, f.z);
  d.scale.set(f.x1 - f.x0, 1, 1);
};
const placeEpi = (e, d) => {
  d.position.set(e.x, 31, e.z);
  d.scale.set(1, 1, e.len / 120);
};
const placeContact = (c, d) => {
  d.position.set(c.x, 30 + 52 / 2, c.z);
  d.scale.set(1, 1, c.len / 150);
};
const placeGateContact = (c, d) => d.position.set(c.x, TOP + 10, c.z);

export default function FinFets({ live, selected, onPick }) {
  const patch = useMemo(() => buildPatch(), []);
  const group = useRef(null);
  const s = (id) => stateOf(selected, id);
  // Rises out of the flat drawing as the zoom closes in.
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { grow } = live.current;
    g.visible = grow > 0.002;
    g.scale.y = Math.max(0.002, grow);
  });

  return (
    <group ref={group}>
      <Pick id="fin" onPick={onPick}>
        <Instances items={patch.fins} place={placeFin} geometry={roundedBox(1, FIN.h + 20, FIN.w, 0.45)}>
          <RealMat state={s('fin')} {...SI.silicon} />
        </Instances>
      </Pick>
      <Pick id="gate" onPick={onPick}>
        <Instances items={patch.gates} place={placeGate} geometry={roundedBox(GATE.len, TOP, ROW - 56, 3)}>
          <RealMat state={s('gate')} {...GATE_METAL} />
        </Instances>
        <Instances items={patch.gates} place={placeSpacer} geometry={roundedBox(GATE.len + 2 * SPACER, TOP - 6, ROW - 60, 3)}>
          <RealMat state={s('gate')} {...NITRIDE} />
        </Instances>
      </Pick>
      <Pick id="epi" onPick={onPick}>
        <Instances items={patch.epi} place={placeEpi} geometry={roundedBox(GATE.pitch - GATE.len - 2 * SPACER - 6, 38, 120, 9)}>
          <RealMat state={s('epi')} {...SI.siliconDoped} />
        </Instances>
      </Pick>
      <Pick id="contact" onPick={onPick}>
        <Instances items={patch.contacts} place={placeContact} geometry={roundedBox(24, 52, 150, 4)}>
          <RealMat state={s('contact')} {...SI.tungsten} />
        </Instances>
        <Instances items={patch.gateContacts} place={placeGateContact} geometry={roundedBox(24, 20, 24, 4)}>
          <RealMat state={s('contact')} {...SI.tungsten} />
        </Instances>
      </Pick>
    </group>
  );
}
