// Loose pieces of the Extreme weapons that are drawn away from the hand.
import type * as THREE from 'three';
import { boxGeo, type Box } from './actors';
import * as Models from './weapon-models';

const STAND_IN: Record<string, Box[]> = {
  skyreach_shaft: [[-0.055, -0.055, 0, 0.11, 0.11, 1, '#2c4a64'], [-0.065, -0.02, 0, 0.13, 0.04, 1, '*#58b0e0'], [-0.02, -0.065, 0, 0.04, 0.13, 1, '*#b4ecff']],
  skyreach_claw: [[-0.1, -0.1, -0.12, 0.2, 0.2, 0.16, '#66b4dc'], [-0.07, -0.07, 0.04, 0.14, 0.14, 0.3, '*#b4ecff'], [-0.04, -0.04, 0.34, 0.08, 0.08, 0.2, '*#ffffff'], [-0.2, -0.05, -0.02, 0.1, 0.1, 0.26, '#5b98c2'], [0.1, -0.05, -0.02, 0.1, 0.1, 0.26, '#5b98c2'], [-0.2, -0.03, 0.24, 0.07, 0.07, 0.16, '#c8f0ff'], [0.13, -0.03, 0.24, 0.07, 0.07, 0.16, '#c8f0ff']],
  ashura_link: [[-0.09, -0.03, -0.13, 0.05, 0.06, 0.26, '#8a747c'], [0.04, -0.03, -0.13, 0.05, 0.06, 0.26, '#8a747c'], [-0.09, -0.03, -0.13, 0.18, 0.06, 0.05, '#54434a'], [-0.09, -0.03, 0.08, 0.18, 0.06, 0.05, '#54434a']],
};
/** From weapon-models.ts when it has the piece; a plain one of our own when not. */
export function partGeo(name: 'skyreach_shaft' | 'skyreach_claw' | 'ashura_link'): THREE.BufferGeometry {
  const q = (Models as unknown as { PARTS?: Record<string, unknown> }).PARTS?.[name] as Box[] | THREE.BufferGeometry | THREE.Mesh | undefined;
  if (Array.isArray(q)) return boxGeo(q); if (q && 'isBufferGeometry' in q) return q; if (q && 'geometry' in q) return q.geometry; return boxGeo(STAND_IN[name]);
}
