// The live state shared between the scroll, the pointer and the 3D scene, kept outside React (it
// changes every frame; React only re-renders for selections).
import * as THREE from 'three';

export class ZoomState {
  // camera offsets the learner added by dragging (degrees)
  yaw = 0;
  pitch = 0;
  dragging = false;
  dirty = false;
  // zoom: the current frame (see zoomPath.frameAt), the die-photo reveal and the transistors' rise
  frame = null;
  reveal = 0;
  grow = 0;
  reduced = false;

  turn(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.min(40, Math.max(-40, this.pitch + dPitch));
    this.dirty = true;
  }

  /** While the zoom moves, a turned view eases back to the guided one. */
  relax(dt) {
    if (this.dragging) return;
    this.yaw = THREE.MathUtils.damp(this.yaw, 0, 2.5, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, 0, 2.5, dt);
  }

  setZoom(frame, reveal, grow, reduced) {
    this.frame = frame;
    this.reveal = reveal;
    this.grow = grow;
    this.reduced = reduced;
  }

  /** True once after any input since the last frame. */
  takeDirty() {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }
}
