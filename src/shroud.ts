// Walls of darkness that close around a fight. Nobody walks, flies, digs or builds through them until it is over.
import * as THREE from 'three';
import type { Game } from './api';

export class Shroud {
  on = false; x = 0; y = 0; z = 0; /** circle radius, or half sizes of a rectangle */ r = 0; hx = 0; hz = 0; private k = 0; private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private cry = 0;
  constructor(private g: Game) {}
  circle(x: number, y: number, z: number, r: number) { this.set(x, y, z, new THREE.CylinderGeometry(r, r, 1, 56, 1, true)); this.r = r; }
  rect(x: number, y: number, z: number, hx: number, hz: number) { const g = new THREE.BoxGeometry(hx * 2, 1, hz * 2); g.setIndex([...(g.getIndex()!.array as unknown as number[])].slice(0, 12).concat([...(g.getIndex()!.array as unknown as number[])].slice(24, 36))); this.set(x, y, z, g); this.r = 0; this.hx = hx; this.hz = hz; }
  drop() { this.on = false; }
  private set(x: number, y: number, z: number, geo: THREE.BufferGeometry) {
    this.on = true; this.x = x; this.y = y; this.z = z; this.k = 0; this.clean(); geo.translate(0, 0.5, 0);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uV: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;uniform float uT,uK;uniform vec3 uV,uP;
        float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float bay(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}
        void main(){vec3 q=floor(vW*7.)/7.;float a=q.x*.9+q.z*1.1,b=(q.x-q.z)*.7,y=q.y-uP.y;
          float s=n(vec2(a,y*.55-uT*.9))*.6+n(vec2(b*1.7+9.,y*1.1-uT*1.7))*.4;
          float front=smoothstep(1.,5.,-dot(vW.xz-uP.xz,normalize(uV.xz))); // the side between the camera and the hero stays low
          float tall=mix(9.,1.1,front)*uK,edge=1.-smoothstep(tall*.35,tall,y+s*2.2);
          float near=1.-smoothstep(1.,4.5,distance(vW,uP));
          if(edge*(.55+.75*s)+near*.4<bay(gl_FragCoord.xy))discard;
          vec3 c=mix(vec3(.012,.006,.03),vec3(.10,.035,.22),smoothstep(.45,.75,s));c+=vec3(.75,.28,1.4)*smoothstep(.70,.80,s)*.8;c+=vec3(.9,.35,1.7)*near*smoothstep(.4,.7,s);c+=vec3(.5,.18,1.)*smoothstep(.5,.0,y)*.6;
          gl_FragColor=vec4(c,1.);}` });
    this.mesh = new THREE.Mesh(geo, m); this.mesh.frustumCulled = false; this.mesh.position.set(x, y - 1, z); this.mesh.scale.y = 13; this.g.scene.add(this.mesh);
  }
  private clean() { if (!this.mesh) return; this.g.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
  /** Is this point outside? */
  out(x: number, z: number, pad = 0): boolean { return this.on && (this.r ? Math.hypot(x - this.x, z - this.z) > this.r - pad : Math.abs(x - this.x) > this.hx - pad || Math.abs(z - this.z) > this.hz - pad); }
  /** Called after every step of the hero: whoever leans on the dark is pushed back in. */
  hold(p: THREE.Vector3, push: THREE.Vector3) {
    if (!this.on) return; const e = 0.45; let hit = false;
    if (this.r) { const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), R = this.r - e; if (d > R) { p.x = this.x + dx / d * R; p.z = this.z + dz / d * R; push.x -= dx / d * 2; push.z -= dz / d * 2; hit = true; } }
    else { const X = Math.min(this.x + this.hx - e, Math.max(this.x - this.hx + e, p.x)), Z = Math.min(this.z + this.hz - e, Math.max(this.z - this.hz + e, p.z)); if (X !== p.x || Z !== p.z) { p.x = X; p.z = Z; hit = true; } }
    if (hit && this.cry <= 0) { this.cry = 0.5; this.g.sfx('soul', 0.35); this.g.bits.sparkle?.(p.x, p.y + 0.9, p.z, ['#a45cff', '#1b0f3a', '#d9b8ff'], 10, 3); }
  }
  update(dt: number) {
    this.cry -= dt; if (!this.mesh) return; this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * (this.on ? 2.2 : 3)); if (!this.on && this.k < 0.03) { this.clean(); return; }
    const u = this.mesh.material.uniforms; u.uT.value += dt; u.uK.value = this.k; u.uV.value.copy(this.g.view.view); u.uP.value.copy(this.g.hero.root.position);
  }
}
