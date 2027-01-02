// Shows who the next blow is meant for: four pale corners round the nearest foe, and Lumi's own light, with an arrow over it, round one that is locked.
import * as THREE from 'three';
import { boxGeo, itemMat, type Box, type Unit } from './actors';
import type { World } from './world';

const corners = (c: string, t: number): THREE.Mesh => { const b: Box[] = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.push([sx > 0 ? 1 - 0.55 : -1, 0, sz > 0 ? 1 - t : -1, 0.55, 0.05, t, c], [sx > 0 ? 1 - t : -1, 0, sz > 0 ? 1 - 0.55 : -1, t, 0.05, 0.55, c]); return new THREE.Mesh(boxGeo(b), itemMat); };
export class LockMark {
  private pale = corners('*#f6ecd2', 0.15); private light = corners('*#8fe3ff', 0.24); private arrow = new THREE.Mesh(boxGeo([[-0.09, 0.3, -0.06, 0.18, 0.2, 0.12, '*#d8f7ff'], [-0.24, 0.2, -0.06, 0.48, 0.12, 0.12, '*#8fe3ff'], [-0.15, 0.1, -0.06, 0.3, 0.12, 0.12, '*#8fe3ff'], [-0.06, 0, -0.06, 0.12, 0.12, 0.12, '*#5fc8f0']]), itemMat); private t = 0; private s = 1; private was: Unit | null = null;
  constructor(scene: THREE.Scene, private world: World) { for (const m of [this.pale, this.light, this.arrow]) { m.visible = m.castShadow = false; scene.add(m); } }
  update(dt: number, u: Unit | null, locked: boolean, yaw: number) {
    this.t += dt; if (u !== this.was || !u) this.s = 1.7; this.was = u; this.pale.visible = !!u && !locked; this.light.visible = this.arrow.visible = !!u && locked; if (!u) return;
    this.s += (1 - this.s) * Math.min(1, dt * 11); const p = u.pos, y = this.world.floorAt(p.x, p.y + 0.6, p.z) + 0.05, R = Math.min(2.6, Math.max(0.55, u.r * 1.25 + (locked ? 0.34 : 0.2))) * this.s, m = locked ? this.light : this.pale; m.position.set(p.x, y, p.z); m.rotation.y = locked ? this.t * 0.9 : yaw; m.scale.set(R, 1, R);
    if (locked) { this.arrow.position.set(p.x, Math.max(p.y, u.visY || p.y) + u.h + 0.45 + Math.abs(Math.sin(this.t * 4)) * 0.22, p.z); this.arrow.rotation.y = yaw; this.arrow.scale.setScalar(u.h > 2 ? 1.9 : 1.15); }
  }
}
