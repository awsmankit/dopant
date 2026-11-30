// The photographic look of ../hardware3d/realism.jsx for the silicon3d scenes. The device materials
// (crystalline and doped silicon, oxides, high-k, polysilicon, gate metal, tungsten, aluminium, titanium
// nitride) are in realismSiliconKit.js; parts3d.jsx's Slab draws with them.
import { ContactShadows } from '@react-three/drei';
import { Studio } from '../hardware3d/realism.jsx';

/**
 * The hardware3d studio (environment, key light with shadows, ACES tone mapping) for scenes wider than
 * its contact shadow: `shadowScale` replaces that shadow with one this wide.
 */
export function SiStudio({ shadowY = -0.01, span = 6, exposure = 1.05, contact = 0.7, shadowScale }) {
  return (
    <>
      <Studio shadowY={shadowY} span={span} exposure={exposure} contact={shadowScale ? 0 : contact} />
      {shadowScale && (
        <ContactShadows position={[0, shadowY, 0]} opacity={contact} scale={shadowScale} blur={2.4} far={Math.max(2.5, shadowScale / 8)} resolution={1024} color="#24170a" />
      )}
    </>
  );
}
