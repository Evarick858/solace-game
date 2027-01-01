// Rain, snow and hail that fill the whole view: thousands of streaks moved by the graphics card alone, in one draw call each.
// They live in a box around the camera and wrap inside it, stay put in the world while you walk, and stop at the highest block of their column.
import * as THREE from 'three';
import type { Game } from './api';
import { SKY_N, uniforms } from './pixel';

const WIDE = 52, HIGH = 34;
export class Fall {
  private m: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private off = new THREE.Vector3(); private fwd = new THREE.Vector3();
  /** len 0 = a square flake; sway = how far flakes wander */
  constructor(private g: Game, private max: number, private o: { len: number; wide: number; colour: string; alpha: number; sway: number }) {
    const q = new THREE.InstancedBufferGeometry(), s = new Float32Array(max * 4); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < s.length; i++) s[i] = Math.random(); q.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); q.instanceCount = 0;
    this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSky: uniforms.uSky, uTime: uniforms.uTime, uOff: { value: this.off }, uBox: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uLid: { value: 1e9 }, uPx: { value: 0.003 }, uC: { value: new THREE.Color(o.colour) }, uLum: { value: 1 }, uSize: { value: new THREE.Vector3(o.wide, o.len, o.sway) }, uA: { value: o.alpha } },
      vertexShader: `attribute vec4 seed;uniform sampler2D uSky;uniform vec3 uOff,uBox,uDir,uSize;uniform float uLid,uPx,uTime;varying float vA;
        void main(){vec3 L=vec3(${WIDE}.,${HIGH}.,${WIDE}.),p=uBox+mod(seed.xyz*L+uOff*(.85+.3*seed.w)-uBox,L);p.xz+=sin(uTime*(.7+seed.w)+seed.zx*40.)*uSize.z;
          float top=texelFetch(uSky,ivec2(mod(floor(p.xz),${SKY_N}.)),0).r*255.;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;vA=smoothstep(2.,5.5,d)*smoothstep(46.,34.,d);
          if(p.y<top||top>uLid||vA<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float w=max(uSize.x*(.7+.6*seed.w),d*uPx*.55);vec3 a;if(uSize.y>0.){a=(viewMatrix*vec4(uDir,0.)).xyz*uSize.y*(.7+.6*seed.w);vec3 e=normalize(cross(a,v.xyz));v.xyz+=e*position.x*w+a*position.y;}else v.xy+=vec2(position.x,position.y*2.-1.)*w;
          gl_Position=projectionMatrix*v;}`,
      fragmentShader: 'uniform vec3 uC;uniform float uLum,uA;varying float vA;void main(){gl_FragColor=vec4(uC*uLum,uA*vA);}',
    })); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; g.scene.add(this.m);
  }
  /** amount 0..1, falling speed and wind in blocks a second */
  update(dt: number, amount: number, speed: number, wx: number, wz: number, lid: number, lum: number) {
    const n = Math.round(this.max * Math.min(1, amount)), m = this.m; m.visible = n > 0; m.geometry.instanceCount = n; if (!n) return; const u = m.material.uniforms, c = this.g.view.camera, h = this.g.hero.pos;
    this.off.x += wx * dt; this.off.y -= speed * dt; this.off.z += wz * dt; c.getWorldDirection(this.fwd); this.fwd.y = 0; this.fwd.normalize().multiplyScalar(19);
    (u.uBox.value as THREE.Vector3).set(c.position.x + this.fwd.x - WIDE / 2, h.y - 6, c.position.z + this.fwd.z - WIDE / 2); (u.uDir.value as THREE.Vector3).set(-wx, speed, -wz).normalize(); u.uLid.value = lid; u.uLum.value = lum; u.uPx.value = (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(120, this.g.view.rows);
  }
}
