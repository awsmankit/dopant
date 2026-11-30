// Small building blocks for the Vega 10 zoom: instanced parts and tap-to-name groups.
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

const dummy = new THREE.Object3D();

/**
 * One instanced mesh for many copies of a part. `place(item, dummy)` positions each copy (dummy is
 * reset first). Materials are the children (one, or `attach="material-i"` per box face).
 */
export function Instances({ items, place, geometry, children, castShadow = true, receiveShadow = true }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    items.forEach((item, i) => {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      place(item, dummy, i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  }, [items, place]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} castShadow={castShadow} receiveShadow={receiveShadow}>
      {children}
    </instancedMesh>
  );
}

/**
 * Wraps a part so a tap names it. A tap is a click that moved less than a few pixels, so dragging
 * to turn the model never selects anything.
 */
export function Pick({ id, onPick, children }) {
  return (
    <group
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        onPick(id);
      }}
    >
      {children}
    </group>
  );
}
