// The look: render the 3D scene very small, find edges from depth, then blow it up with hard pixels.
import * as THREE from 'three';
import { HOLE } from './vfx';
import { WATER_Y } from './world';

export const VIEW_H = 15.5; // world units visible vertically (across the screen, not along the ground)
const TILT = (47 * Math.PI) / 180, NEAR = 0.12, FAR = 800, /** half the height of the picture, one step away */ LENS = 0.414, V = new THREE.Vector3();
const ROWS = 270; // target vertical resolution

/** chunks along one side of the map uNear: where real land is shown and the coarse land must not be */ export const NEAR_N = 32;
/** width of the column map uSky, in blocks */ export const SKY_N = 112;
export const LIT_MAX = 14, LAMP_MAX = 10;
export const uniforms = {
  /** what can be seen underground (cavesight.ts), and how much of it applies */ uSeen: { value: null as THREE.Texture | null }, uSeenOn: { value: 0 }, /** 1: also hide what lies below or above the air joined to the hero */ uBand: { value: 0 }, uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector3() }, uCut: { value: 1 }, uNight: { value: 0 }, uLumi: { value: new THREE.Vector3() },
  // the Dark: healed circles (x, z, radius), the travelling edge of a new one, and the height above which roofs are cut away
  uLit: { value: Array.from({ length: LIT_MAX }, (_, i) => new THREE.Vector4(0, 0, i ? -99 : 1e6, 0)) }, uLamp: { value: Array.from({ length: LAMP_MAX }, () => new THREE.Vector4(0, -99, 0, 0)) }, uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, uRoof: { value: 999 }, uRoofR: { value: 999 }, uBlood: { value: 0 }, /** 0..1: the hero works in a hole, so cut the near rim away */ uPit: { value: 0 }, /** 1 inside a great fortress: walls between the camera and the hero open up */ uHall: { value: 0 }, /** 0..1: a place that swallows daylight, so its own fires count */ uDread: { value: 0 },
  // the year and the weather, set by ambience.ts. uSky: one texel per column around the hero: height of the highest block, warmth of lamps, how far the seasons colour it, how well snow lies
  uSky: { value: null as THREE.Texture | null }, /** spring, summer, autumn, winter */ uSea: { value: new THREE.Vector4(1, 0, 0, 0) }, uVeil: { value: 0 }, /** lying snow */ uSnow: { value: 0 }, uWet: { value: 0 }, uWind: { value: 0 },
  uFogC: { value: new THREE.Color('#aab6c8') }, /** thickness, clear radius around the hero, streaks, whirl */ uFog: { value: new THREE.Vector4(0, 6, 0, 0) }, uFogV: { value: new THREE.Vector2() }, uHeat: { value: 0 }, uAurora: { value: 0 }, uBow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
  // the open sky: colour at the rim and overhead, direction and colour of sun or moon, cloud cover, and how far the land is drawn
  uHori: { value: new THREE.Color('#bfe0ee') }, uZen: { value: new THREE.Color('#5fa4dc') }, uOrb: { value: new THREE.Vector3(0, 1, 0) }, uOrbC: { value: new THREE.Color('#fff0c0') }, uCloud: { value: 0 }, uEdge: { value: 48 }, uNear: { value: null as THREE.Texture | null }, /** the same for the horizon: where finer far land lies */ uNear2: { value: null as THREE.Texture | null }, /** the lowest ground a line of sight can reach without meeting land first */ uLow: { value: 11 },
};

/** Same formula as the shader, so rules and picture agree. 0 = healed, 1 = dark. */
export function darkness(x: number, z: number): number {
  let l = 0;
  for (const c of uniforms.uLit.value) { if (c.z <= 0) continue; const t = Math.min(1, Math.max(0, (c.z - Math.hypot(x - c.x, z - c.y)) / 9)); l = Math.max(l, t * t * (3 - 2 * t)); }
  // torches and lanterns hold the Dark back a little
  for (const c of uniforms.uLamp.value) if (c.w > 0) l = Math.max(l, Math.min(1, Math.max(0, (c.w - Math.hypot(x - c.x, z - c.z)) / 3)));
  return 1 - l;
}

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float bayer(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}
`;

const DARK = `
uniform vec4 uLit[${LIT_MAX}];uniform vec4 uWave;uniform vec4 uLamp[${LAMP_MAX}];uniform float uRoof,uRoofR,uPit,uHall,uDread,uSeenOn,uBand;uniform sampler2D uSeen;bool buried(vec2 p,float y,vec2 me){if(uBand<.5||max(abs(p.x-me.x),abs(p.y-me.y))>62.)return false;vec2 b=texture2D(uSeen,(floor(p)+.5)/128.).gb*255.;return y<b.x-.4||y>b.y+.2;}float seenAt(vec2 p,vec2 me){if(uSeenOn<.01)return 1.;float s=max(abs(p.x-me.x),abs(p.y-me.y))>62.?0.:texture2D(uSeen,(floor(p)+.5)/128.).r;return mix(1.,s,uSeenOn);}
float darkAt(vec2 p){float w=(vn(p*.23)-.5)*7.,l=0.;for(int i=0;i<${LIT_MAX};i++){if(uLit[i].z<=0.)continue;l=max(l,smoothstep(0.,1.,(uLit[i].z-distance(p,uLit[i].xy)+w)/9.));}for(int i=0;i<${LAMP_MAX};i++)if(uLamp[i].w>0.)l=max(l,clamp((uLamp[i].w-distance(p,uLamp[i].xz))/3.,0.,1.));return 1.-l;}
float lampAt(vec3 p){float a=0.;for(int i=0;i<${LAMP_MAX};i++)if(uLamp[i].w>0.){float d=distance(p,uLamp[i].xyz)/uLamp[i].w;a+=max(0.,1.-d)*max(0.,1.-d);}return min(a,1.3);}
vec3 gloom(vec3 c,vec2 p,float t,float k){float y=dot(c,vec3(.3,.55,.15));float v=vn(p*.32+vec2(t*.05,-t*.04)),q=smoothstep(.52,.78,vn(p*.7+v*2.5+t*.06));
  vec3 d=mix(vec3(y)*vec3(.50,.44,.74),c*vec3(.42,.38,.62),.35);d=mix(d,vec3(.035,.02,.07),q*.55);return mix(c,d,k);}
float waveAt(vec2 p){float d=distance(p,uWave.xy)-uWave.z+(vn(p*.6)-.5)*2.;return uWave.w*(smoothstep(-7.,0.,d)*.35*step(d,0.)+smoothstep(1.1,0.,abs(d)));}
`;

const SKYAT = `
uniform sampler2D uSky;uniform vec4 uSea;uniform float uVeil,uSnow,uWet;
vec4 skyAt(vec2 p){return texelFetch(uSky,ivec2(mod(floor(p),${SKY_N}.)),0);}
`;
/** the same for land too far away for the map */
const SKYFAR = `
uniform vec4 uSea;uniform float uVeil,uSnow,uWet;
vec4 skyAt(vec2 p){return vec4(0.,0.,1.,1.);}
`;
const GIVEWAY = `{vec2 q=floor((vW.xz-NIN*.06)/CELL);if(texelFetch(MASK,ivec2(mod(q,${NEAR_N}.)),0).r>.5)discard;}`;
/** Recolours what is naturally green, per corner: cheap, and painted roofs, plaster and cloth stay as they are. vG = how green it was. */
const YEAR_VERTEX = `
  vG=0.;{vec4 sk=skyAt(position.xz);vec3 p=pow(vColor.rgb,vec3(.4545));float mx=max(p.r,max(p.g,p.b)),d=mx-min(p.r,min(p.g,p.b));
  if(mx<1.01&&d>.01){float h=p.r>p.g?-1.-(p.r-p.g)/d:p.b>p.g?2.:(p.b-p.r)/d,k=smoothstep(.19,.25,d/mx)*smoothstep(-1.2,-1.03,h)*(1.-smoothstep(.83,.9,h))*sk.b;vG=k;
  if(k>.01){float a=vn(position.xz*.23+3.),b=h21(floor(position.xz*1.4+position.y*1.7)),n=clamp((a-.5)*1.9+.36+b*.38,0.,1.),pine=smoothstep(.45,.7,h)*LEAFY;
  vec3 q=p;q=mix(q,vec3(p.r*1.05+.035,p.g*1.07+.02,p.b*.8),uSea.x*k);q=mix(q,vec3(p.r*1.02+.01,p.g*.95,p.b*.7),uSea.y*k);
  vec3 au=mix(vec3(.72,.70,.30),vec3(.95,.74,.30),smoothstep(.12,.3,n));au=mix(au,vec3(.93,.52,.24),smoothstep(.36,.5,n));au=mix(au,vec3(.80,.29,.24),smoothstep(.6,.78,n));
  vec3 ag=mix(vec3(.70,.70,.36),vec3(.88,.68,.36),smoothstep(.3,.7,a));au=mix(ag,au,LEAFY*(position.y-sk.r*255.<.85?.4:1.))*(mx*1.18+.06);q=mix(q,mix(au,p*vec3(.96,.92,.8),pine*.8),uSea.z*k*mix(.78,.95,LEAFY));
  float l=dot(p,vec3(.3,.55,.15));q=mix(q,mix(vec3(l),p,.36)*mix(vec3(1.,1.,1.02),vec3(.72,.88,.98),LEAFY)+.03,uSea.w*k*.85);
  q=mix(q,mix(vec3(.24,.62,.70),vec3(.50,.42,.86),smoothstep(.35,.7,a*.8+b*.25))*(mx*1.05+.05),uVeil*k*mix(.58,.5,uNight));
  vColor.rgb=pow(clamp(q,0.,1.),vec3(2.2));}}}`;
/** Petals, fallen leaves, glowing veins, wet ground and lying snow: little squares on an eighth of a block. */
const YEAR_FRAGMENT = `
  vec3 shine=vec3(0.);float drift=0.;{vec2 e=floor((abs(vN.y)>.4?vW.xz:abs(vN.x)>.5?vW.zy+31.:vW.xy+57.)*8.),pc=(e+.5)/8.;float up=step(.4,vN.y);
  if(vG>.3){float r=h21(mod(e,253.)),t=h21(mod(e,241.)+5.),pd=smoothstep(.42,.7,vn(pc*.33+9.));vec3 k=diffuseColor.rgb;
    float sp=mix(.002+.05*pd*pd*pd,.035,LEAFY)*uSea.x,at=mix(.012+.09*pd,.02,LEAFY)*uSea.z,su=.009*pd*uSea.y;
    if(LEAFY>.5||up>.5){if(r>1.-sp)k=t<.6?vec3(1.,.40,.58):t<.8?vec3(1.,.82,.86):vec3(1.,.72,.22);else if(r>1.-sp-at)k=t<.35?vec3(.62,.12,.07):t<.7?vec3(.86,.33,.08):vec3(.92,.60,.14);else if(r>1.-sp-at-su)k=t<.5?vec3(1.,.82,.3):vec3(1.,.97,.86);}
    diffuseColor.rgb=mix(diffuseColor.rgb,k,min(1.,vG*1.3));
    if(uVeil>.01){float v=abs(vn(pc*.3+40.)-.5),run=.5+.5*sin(uTime*.9-pc.x*.7+pc.y*.5),w=(1.-LEAFY)*up*step(v,.007+.005*t),st=step(.988-.01*LEAFY,r)*(.35+.65*sin(uTime*(1.+t*2.)+t*40.));shine=(vec3(.10,.95,1.05)*w*(.1+.9*smoothstep(.35,.95,run))+mix(vec3(.6,.9,1.5),vec3(1.4,.8,1.5),t)*max(0.,st))*uVeil*vG*(.35+1.1*uNight);diffuseColor.rgb*=1.-.4*w*uVeil;}}
  if(uSnow+uWet>.004&&max(vColor.r,max(vColor.g,vColor.b))<1.02&&(up>.5||vG>.3&&LEAFY<.5)){vec4 sk=skyAt(vW.xz-vN.xz*.04);if(vW.y>sk.r*255.-.95){
    diffuseColor.rgb*=1.-uWet*up*(.2+.12*step(.62,vn(pc*.6)))*(1.-uSnow);
    float n=vn(pc*.5+17.)*.62+vn(pc*2.1)*.3+h21(mod(e,239.))*.08+(1.-up)*.22,th=(uSnow*.98-.05)*sk.a-sk.g*1.1;
    if(n<th){float ed=step(th-.055,n),gl2=h21(mod(e,247.)+floor(uTime*1.5+n*9.));float dr=vn(pc*vec2(.35,.8)+5.)+.12*h21(mod(e,233.));diffuseColor.rgb=mix(vec3(.66,.75,.93),vec3(.86,.90,.99),step(.36,dr));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,1.),step(.6,dr));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.66,.86),ed*.8);diffuseColor.rgb+=step(.9965,gl2)*.5*(1.-ed);diffuseColor.rgb*=1.-.32*uNight;shine=vec3(0.);drift=1.;}}}}`;

/** World material: wind, drifting cloud shadows, ground texture, and see-through cover in front of the player. */
const giveway = (far: number, n: string) => far ? GIVEWAY.replace('NIN', n).replace('CELL', far > 1 ? '48.' : '16.').replace('MASK', far > 1 ? 'uNear2' : 'uNear') : '';
/** far: 0 = real chunks, 1 = coarse land, 2 = the horizon */
export function worldMaterial(ground: boolean, far = 0): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.customProgramCacheKey = () => (ground ? 'land' : 'props') + (far ? 'far' + far : ''); // without this three.js hands both the same program
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (far ? 'const float sway=0.;' : 'attribute float sway;') + 'uniform float uTime;varying vec3 vW;varying vec3 vN;varying float vG;uniform float uWind,uNight;\n#define LEAFY ' + (ground ? '0.' : '1.') + '\n' + NOISE + (far ? SKYFAR : SKYAT))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float g=sin(uTime*1.3+position.x*.35+position.z*.22)+.5*sin(uTime*2.9+position.x*.9);
        g*=1.+uWind*1.6;transformed.x+=(g+uWind*1.1)*sway;transformed.z+=(g+uWind*.6)*sway*.6;vW=transformed;vN=normal;${YEAR_VERTEX}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uCut,uNight;uniform vec3 uPlayer,uView;varying vec3 vW;varying vec3 vN;varying float vG;\n#define LEAFY ' + (ground ? '0.' : '1.') + '\n' + NOISE + DARK + (far ? SKYFAR + 'uniform sampler2D uNear,uNear2;' : SKYAT))
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=shine+vColor.rgb*smoothstep(1.,1.6,max(vColor.r,max(vColor.g,vColor.b)))*uNight*.75+vec3(1.,.78,.38)*waveAt(vW.xz)*1.6+diffuseColor.rgb*vec3(1.,.6,.26)*lampAt(vW)*(1.-.5*drift)*(.35+1.9*max(max(uNight,uDread*.95),uRoofR>90.&&uRoof<900.?1.:0.));totalEmissiveRadiance*=sn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${giveway(far, 'vN.xz')}
        if(vW.y>uRoof+.01&&(uRoofR>90.||smoothstep(uRoofR-2.,uRoofR,distance(vW.xz,uPlayer.xz))<bayer(gl_FragCoord.xy)))discard;
        float sn=seenAt(vW.xz+(abs(vN.y)>.5?vec2(0.):vN.xz*${ground ? '.45' : '0.'}),uPlayer.xz);if(sn*1.15<bayer(gl_FragCoord.xy)*.3+.02)discard;if(buried(vW.xz+(abs(vN.y)>.5?vec2(0.):vN.xz*${ground ? '.45' : '0.'}),vW.y,uPlayer.xz))discard;
        ${ground ? `if(uHall>.5&&vW.y>uPlayer.y+1.6&&dot(vW.xz-uPlayer.xz,normalize(uView.xz))<-2.-3.*bayer(gl_FragCoord.xy))discard;
        if(uPit>.01&&vW.y>uPlayer.y+.06){vec2 vd=normalize(uView.xz);float nr=-dot(vW.xz-uPlayer.xz,vd);if(nr>.3&&nr<7.){vec3 rd=vW-cameraPosition;float al=dot(rd.xz,vd);if(al>.01){vec3 q=vW+rd*(nr/al)-uPlayer;if(q.y>.02&&q.y<1.75&&abs(q.x*vd.y-q.z*vd.x)<.46*uPit)discard;}}}
        vec2 q=abs(vN.y)>.5?vW.xz:abs(vN.x)>.5?vW.zy:vW.xy;
        float gr=h21(floor(mod(q,256.)*8.)+floor(vW.y+.01)*7.);diffuseColor.rgb*=.965+.07*step(.72,gr)-.05*step(gr,.14);` : `vec3 dp=vW-uPlayer-vec3(0.,.8,0.);float al=dot(dp,-uView);float pr=length(dp+al*uView);
        if(uCut>.5&&al>.5&&vW.y>uPlayer.y+.35&&smoothstep(1.2,2.1,pr)<bayer(gl_FragCoord.xy))discard;`}
        ${YEAR_FRAGMENT}
        float cl=smoothstep(.5,.68,vn(vW.xz*.055+uTime*vec2(.045,.02))*.7+vn(vW.xz*.15+uTime*vec2(.06,.03))*.3);
        diffuseColor.rgb*=1.-.24*cl*(1.-uNight);
        diffuseColor.rgb=gloom(diffuseColor.rgb,vW.xz,uTime,darkAt(vW.xz))*sn;`);
  };
  return m;
}

export function waterMaterial(far = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms, transparent: !far,
    vertexShader: `${far ? 'const float shore=0.;attribute float depth;' : 'attribute float shore,depth;'}varying float vS,vD;varying vec3 vW;void main(){vS=shore;vD=depth;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uTime,uNight;uniform vec3 uLumi,uPlayer;varying float vS,vD;varying vec3 vW;${NOISE}${DARK}${far ? SKYFAR + 'uniform sampler2D uNear,uNear2;' : SKYAT}
      void main(){
        ${giveway(far, 'vec2(0.)')}
        if(vW.y>uRoof+.01)discard;float sn=seenAt(vW.xz,uPlayer.xz);if(sn<.05)discard;
        vec2 p=floor(vW.xz*10.)/10.;
        vec3 c=mix(vec3(.10,.46,.55),vec3(.03,.17,.36),smoothstep(.4,3.2,vD));
        float w=vn(p*vec2(1.1,2.6)+vec2(uTime*.35,uTime*.2)),w2=vn(p*vec2(2.1,1.4)-vec2(uTime*.25,0.));
        c=c*mix(vec3(1.),vec3(1.25,1.12,.92),uSea.y)*mix(vec3(1.),vec3(.95,.82,.9),uSea.z)*mix(vec3(1.),vec3(1.25,.85,1.35),uVeil);
        c+=vec3(.10,.17,.17)*step(.8,w*.6+w2*.5);
        float gl=h21(floor(mod(p,97.)*10.)+floor(uTime*3.+vn(p*.9)*6.)),gb=smoothstep(.45,.75,vn(p*.35+vec2(uTime*.12,-uTime*.07)));
        c+=mix(vec3(1.3,1.15,.8),vec3(2.6,3.4,5.4),uNight)*step(.985-.02*gb,gl)*gb*(1.-darkAt(p));
        float f=vS+(vn(p*2.5+uTime*.3)-.5)*.35+sin(uTime*1.1)*.05;
        float foam=step(.83,f)+.45*step(.58,f)*step(f,.66);
        c=mix(c,vec3(.72,.88,.86),clamp(foam,0.,1.));
        vec2 dr=floor((vW.xz+vec2(uTime*.22,uTime*.1+sin(uTime*.4)*.2))*7.);float lf=h21(mod(dr,251.));if(lf>1.-.004*(uSea.x+uSea.z))c=uSea.z>uSea.x?(lf>.998?vec3(.85,.33,.08):vec3(.92,.62,.16)):vec3(1.,.62,.74); // petals and leaves afloat
        float alpha=mix(.72,.93,smoothstep(0.,2.5,vD));
        if(uSnow>.01){float cold=uSnow*skyAt(vW.xz).a,q=vS+(vn(p*1.3+7.)-.5)*.6;if(q>1.15-cold*.75){float cr=step(abs(vn(p*.9+3.)-.5),.022);c=mix(vec3(.50,.70,.86),vec3(.72,.86,.95),step(.5,vn(p*1.6)));c=mix(c,vec3(.92,.97,1.),max(cr,step(q,1.2-cold*.75)));alpha=.94;}}
        float d=distance(vW.xz,uPlayer.xz);
        if(uPlayer.y<${(WATER_Y).toFixed(2)})c+=.22*step(.8,sin(d*7.-uTime*5.))*smoothstep(2.4,.4,d);
        c=gloom(c,p,uTime,darkAt(p)*.92);
        c*=mix(vec3(1.),vec3(.16,.22,.42),uNight);c+=vec3(1.,.78,.38)*waveAt(p)*.8;
        c+=vec3(.12,.42,.6)*uNight*smoothstep(6.,0.,distance(vW,uLumi));
        c+=vec3(1.,.58,.22)*lampAt(vec3(vW.x+(w-.5)*1.4,vW.y,vW.z+(w2-.5)*1.4))*(.15+.75*uNight)*(.55+.45*step(.5,w2));
        ${far ? 'c=mix(vec3(.10,.13,.16)*(1.-.8*uNight),c,alpha);alpha=1.;' : ''}gl_FragColor=vec4(c*sn,alpha);
      }`,
  });
}

export class PixelView {
  renderer: THREE.WebGLRenderer; camera = new THREE.PerspectiveCamera(45, 1, NEAR, FAR);
  yaw = Math.PI / 4; yawTo = Math.PI / 4; /** 0 = level, PI/2 = straight down */ pitch = TILT; pitchTo = TILT; dist = 16; private tall = LENS; private back = new THREE.Vector3();
  private rt!: THREE.WebGLRenderTarget; private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>; private qs = new THREE.Scene(); private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private post: THREE.ShaderMaterial; private blurs: THREE.WebGLRenderTarget[] = []; private blur: THREE.ShaderMaterial; /** options the player can change */ glowOn = true; rows = ROWS; low = new THREE.Vector2(); px = 1;
  right = new THREE.Vector3(); up = new THREE.Vector3(); view = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, uD: { value: new THREE.Vector2() }, uPick: { value: 0 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D t;uniform vec2 uD;uniform float uPick;varying vec2 vU;vec3 S(vec2 u){vec3 c=min(texture2D(t,u).rgb,vec3(6.));if(uPick<.5)return c;float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.15,2.5,l);}
        void main(){vec3 c=S(vU)*.227;c+=(S(vU+uD*1.385)+S(vU-uD*1.385))*.316;c+=(S(vU+uD*3.23)+S(vU-uD*3.23))*.0703;gl_FragColor=vec4(c,1.);}` });
    this.post = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tC: { value: null }, tD: { value: null }, uRes: { value: this.low }, uPx: { value: 1 }, uNight: uniforms.uNight, uHurt: { value: 0 }, uWarm: { value: 0 }, uFlash: { value: 0 }, uGloom: { value: 0 }, uRage: { value: 0 }, uHue: { value: 0 }, uFull: { value: new THREE.Vector2() }, tB: { value: null }, tB2: { value: null }, uGlow: { value: 1 }, uScroll: { value: new THREE.Vector2() }, uTime: uniforms.uTime, uBlood: uniforms.uBlood, uDream: { value: 0 }, uShaft: { value: 0 }, uCam: { value: new THREE.Vector3() }, uR: { value: this.right }, uU: { value: this.up }, uV: { value: this.view }, uTan: { value: new THREE.Vector2(1, 1) }, uHori: uniforms.uHori, uZen: uniforms.uZen, uOrb: uniforms.uOrb, uOrbC: uniforms.uOrbC, uEdge: uniforms.uEdge, uLow: uniforms.uLow, uCloud: uniforms.uCloud, uPlayer: uniforms.uPlayer, uFogC: uniforms.uFogC, uFog: uniforms.uFog, uFogV: uniforms.uFogV, uHeat: uniforms.uHeat, uAurora: uniforms.uAurora, uBow: uniforms.uBow, uTint: uniforms.uTint },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tC,tD;uniform vec2 uRes,uFull;uniform float uPx,uNight,uHurt,uWarm,uFlash,uGloom,uRage,uHue,uGlow,uTime,uBlood,uDream,uShaft;uniform sampler2D tB,tB2;uniform vec2 uScroll,uFogV;uniform vec3 uCam,uR,uU,uV,uPlayer,uFogC,uTint;uniform vec4 uFog;uniform float uHeat,uAurora,uBow,uEdge,uCloud,uLow;uniform vec2 uTan;uniform vec3 uHori,uZen,uOrb,uOrbC;${NOISE}
        vec3 heaven(vec2 q){ // the sky under the dream: drifting nebula and two layers of stars
          vec2 a=q*.012+uTime*vec2(.012,.006);float n=vn(a)*.55+vn(a*2.3+4.)*.3+vn(a*5.1-uTime*.02)*.15;
          vec3 c=mix(vec3(.012,.008,.04),vec3(.10,.03,.20),smoothstep(.3,.62,n));c=mix(c,vec3(.05,.22,.34),smoothstep(.56,.82,n));c+=vec3(.5,.18,.32)*smoothstep(.68,.95,n)*.6;
          for(int i=0;i<2;i++){float k=i==0?1.:.55;vec2 s=floor(q*k*.5),f=mod(s,vec2(311.));float h=h21(f+float(i)*17.);if(h>.9935){float tw=.5+.5*sin(uTime*(1.5+h*400.-397.)+h*900.);c+=mix(vec3(.6,.85,1.6),vec3(1.7,1.3,.8),h21(f+9.))*(.35+tw)*k;}}
          return c;}
        float D(ivec2 p){float z=texelFetch(tD,clamp(p,ivec2(0),ivec2(uRes)-1),0).r;return ${(NEAR * FAR).toFixed(3)}/(${FAR.toFixed(1)}-z*${(FAR - NEAR).toFixed(3)});}
        vec3 dome(vec3 v){ // the open sky: two colours, square clouds, square stars, a square sun or moon
          float e=v.y;vec3 c=mix(uHori,uZen,smoothstep(-.02,.6,e));
          if(uNight>.2&&e>.02){vec2 s=floor(v.xz/(1.+e)*150.);float h=h21(mod(s,257.));if(h>.988)c+=mix(vec3(.7,.85,1.3),vec3(1.4,1.1,.7),h21(s+3.))*uNight*(.35+.65*abs(sin(uTime*(.6+h*3.)+h*700.)))*smoothstep(.02,.2,e)*(1.-uCloud);}
          vec3 a=normalize(cross(vec3(0.,1.,0.),uOrb)),b=cross(uOrb,a);float k=dot(v,uOrb),q=max(abs(dot(v,a)),abs(dot(v,b)));if(k>0.){c+=uOrbC*.22*smoothstep(.34,.05,q);if(q<.052)c=uOrbC*(q<.04?1.:.82);}
          if(e>.015){vec2 s=floor((v.xz/(e+.12)*2.2+uTime*vec2(.02,.008))*5.);float n=vn(s*.12)*.65+vn(s*.31+7.)*.35,m=mix(.6,.36,uCloud);if(n>m){vec3 w=mix(uHori*1.4,vec3(dot(uHori,vec3(.33)))*1.1,uCloud*.5);c=mix(c,n>m+.07?w:w*.88,smoothstep(.015,.14,e)*.85);}}
          return c;}
        void main(){
          ivec2 p=ivec2(gl_FragCoord.xy); // drawn small, one step per big pixel; the page itself makes it large
          if(uHeat>.01){float k=vn(vec2(p)*vec2(.02,.035)+vec2(0.,-uTime*.5));p.x+=int(floor(sin(float(p.y)*.42-uTime*5.)*uHeat*smoothstep(.35,.6,k)*1.3+.5));} // hot air bends whole pixels
          vec3 c=texelFetch(tC,p,0).rgb;
          float d=D(p),l=D(p-ivec2(1,0)),r=D(p+ivec2(1,0)),u=D(p+ivec2(0,1)),b=D(p-ivec2(0,1));
          {const float F=${(FAR - 2).toFixed(1)};if(d>F&&(uV+uU*(((float(p.y)+.5)/uRes.y*2.-1.)*uTan.y)).y<.02){if(l<F&&r<F){c=texelFetch(tC,p-ivec2(1,0),0).rgb;d=l;}else if(u<F&&b<F){c=texelFetch(tC,p-ivec2(0,1),0).rgb;d=b;}}} // a pinhole between two tiles is filled from beside it
          float near=d-min(min(l,r),min(u,b)); // near and far edges are judged by how the depth bends, so ground that runs away stays clean
          float bend=max(l+r-2.*d,u+b-2.*d);
          float far=bend,wide=max(1.,d/16.);bool sky=d>${(FAR - 2).toFixed(1)};if(uDream>.5&&sky)c=heaven(vec2(p)-uRes*.5+uScroll*.55);
          if(!sky&&far>.85*wide*wide&&!(uDream>.5&&sky))c*=mix(.5,.62,uNight);
          else if(!sky&&near<.5&&bend>.035*wide&&d<34.)c*=1.17;
          c*=uTint;
          {vec2 s=((vec2(p)+.5)/uRes*2.-1.)*uTan;vec3 ry=uV+uR*s.x+uU*s.y,P=uCam+ry*d; // where this pixel is in the world
            bool hole=false;if(sky&&uDream<.5&&ry.y<-.02){float t=(uLow-uCam.y)/ry.y;vec3 q=uCam+ry*t;hole=t>0.&&uPlayer.x>-8000.&&distance(q.xz,uPlayer.xz)<uEdge;} // looking into a wall or roof that was cut open: solid dark, never daylight
            if(hole)c=vec3(.016,.013,.02);else if(uDream<.5){if(sky&&uPlayer.x<-8000.){vec3 n=normalize(ry);vec2 s=floor((n.xz/(abs(n.y)+.3)*3.+uCam.xz*.02)*60.+uTime*vec2(1.5,.9));float m=vn(s*.03)*.6+vn(s*.08+uTime*.04)*.3+vn(s*.3)*.1,b=bayer(vec2(p))*.05;c=mix(uHori*.5,uZen,smoothstep(.0,.8,abs(n.y)))+vec3(.022,.008,.06)*(smoothstep(.40,.46,m+b)+smoothstep(.50,.54,m+b)+1.6*smoothstep(.60,.64,m+b))+vec3(.5,.42,.8)*step(.9985,h21(s))*(.5+.5*sin(uTime*1.3+s.x));}else if(sky)c=dome(normalize(ry));else{float g=clamp((distance(P.xz,uPlayer.xz)-26.)/(uEdge-26.),0.,1.);g=mix(g,g*g*(3.-2.*g),.65);g=floor(g*28.+bayer(vec2(p)))/28.;c=mix(c,uHori,g);}}
            if(!hole&&uFog.x>.004&&uDream<.5){vec3 dir=normalize(ry);float e=max(dir.y,0.),q=sky?1e4:distance(P.xz,uPlayer.xz),nr=exp(-q*.035); // air: thin at your feet, whole at the horizon. Land and sky follow one curve, so they never part at an edge
              float n=nr<.02?.5:mix(.5,vn(P.xz*.15+uFogV)*.65+vn(P.xz*.45+uFogV*2.1)*.35,nr);vec2 az=dir.xz/max(length(dir.xz),.05);
              float bank=vn(az*3.2+vec2(e*5.-uTime*.05,uTime*.11*(1.+uFog.z*3.)))*.6+vn(az*8.+vec2(uTime*.13*(1.+uFog.z*3.),e*13.))*.4; // slow walls of it, far off
              float len=sky?26./(e+.09):q,f=1.-exp(-uFog.x*uFog.x*1.2*max(0.,len-uFog.y+(n-.5)*11.*nr)*(.72+.56*bank)/15.);
              f=max(f,uFog.x*.4*smoothstep(1.2,-2.,P.y-uPlayer.y)*smoothstep(2.,6.,q)*smoothstep(.40,.62,n)*nr*1.6);
              float blow=0.;if(uFog.z>.01){if(sky)P=uCam+dir*42.;vec2 w=vec2(P.x*.93+P.z*.37,P.z*.93-P.x*.37);blow=uFog.z*smoothstep(.5,.75,vn(vec2(w.x*.11-uTime*2.6,w.y*.85+P.y*.6)))*.6;blow*=max(nr,.25);f+=blow*smoothstep(1.,6.,q)*.7;}
              f=clamp(f,0.,1.);f=floor(f*22.+bayer(vec2(p)))/22.;c=mix(c,uFogC*mix(vec3(1.),vec3(.075,.105,.19),uNight)*(1.+blow*.8+(bank-.5)*.5*(1.-nr)*smoothstep(.1,.6,uFog.x)),f);}
            if(sky&&!hole&&uDream<.5){vec3 o=max(texelFetch(tC,p,0).rgb-vec3(.004),0.);c=c*(1.-min(1.,max(o.r,max(o.g,o.b))))+o;} // rain, sparks and petals in front of the sky were painted over by it before 4.8
            if(uAurora>.004&&!sky){float a=vn(P.xz*.07+uTime*vec2(.05,.03));c*=1.+uAurora*mix(vec3(-.1,.75,.5),vec3(.45,.1,.85),smoothstep(.35,.65,a));}}
          vec2 bu=(vec2(p)+.5)/uRes;c+=(texture2D(tB,bu).rgb*.5+texture2D(tB2,bu).rgb*.5)*uGlow;
          if(uShaft>.01){vec2 w=vec2(p)+uScroll;float s=w.x*.8+w.y*.45,r=smoothstep(.5,.8,vn(vec2(s*.022+uTime*.05,uTime*.07)))*.7+smoothstep(.55,.85,vn(vec2(s*.07-uTime*.04,3.)))*.4;float fade=smoothstep(-.1,1.,bu.y*.8+bu.x*.35);c+=vec3(1.,.72,.38)*r*fade*uShaft*.16*(.6+dot(c,vec3(.4)));}
          if(uAurora>.004){for(int i=0;i<2;i++){float k=float(i),x=bu.x*uRes.x/uRes.y,y0=.95-k*.17+.05*sin(x*2.1+uTime*.13+k*2.4)+.09*(vn(vec2(x*2.3-uTime*.05,k*7.+uTime*.04))-.5),h=1.-(bu.y-y0+.25)/.25;if(h>-.1&&h<1.){ // h: 0 at the bright hem of the curtain, 1 where it ends
            float ry=vn(vec2(floor(x*uRes.y/2.)*.09+uTime*.22,k*9.+uTime*.15))*.6+vn(vec2(floor(x*uRes.y/2.)*.31-uTime*.4,k*5.))*.4,b=(h<0.?1.+h*10.:exp(-h*(5.-ry*3.2))*(1.-h))*(.25+1.1*ry*ry);
            c+=(mix(vec3(.14,1.,.62),vec3(.50,.22,1.),smoothstep(.02,.5,h))+vec3(.5,.6,.4)*step(abs(h-.01),.02))*b*uAurora*(.62-.2*k);}}}
          if(uBow>.004){vec2 q=(bu-vec2(.62,-.42))*vec2(uRes.x/uRes.y,1.);float b=(length(q)-1.24)/.13;if(b>0.&&b<1.){float h=floor(b*7.)/7.;vec3 k=clamp(abs(fract(vec3(1.,.6667,.3333)+.76*(1.-h*1.16))*6.-3.)-1.,0.,1.);c=mix(c,k*.85+.12,uBow*.42*smoothstep(.1,.75,bu.y)*(.8+.2*vn(bu*9.+uTime*.1)));}}
          c=mix(c,c*vec3(1.1,.93,.78),uWarm);c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(1.5,.42,.5)+c*vec3(.35,.12,.18),uBlood*.62);c=mix(c,c*vec3(.86,.84,1.08),uGloom);if(uRage>.004){float l=dot(c,vec3(.35,.5,.15)),r=uHue<.5?smoothstep(.04,.3,c.r-max(c.g,c.b)*1.15):uHue<1.5?smoothstep(.07,.26,c.r-c.g*.72-c.b*.3):uHue<2.5?smoothstep(.05,.22,c.b-c.r*1.18):smoothstep(.03,.2,min(c.r*1.5,c.b)-c.g*1.25);r=max(r,max(smoothstep(1.3,2.,l),.9*smoothstep(.12,.34,c.r-max(c.g,c.b)*1.15)));vec3 t=uHue<.5?vec3(1.,.57,.66):uHue<1.5?vec3(.92,.66,.52):uHue<2.5?vec3(.5,.7,1.):vec3(.74,.58,1.);c=mix(c,mix((l*l*.5+l*.1)*t,c*1.1,r),uRage);}c+=uFlash*vec3(1.,.95,.85);
          c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
          c=pow(clamp(c,0.,1.),vec3(1./2.2));
          c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.8);c=mix(c,c*c*(3.-2.*c),.16);c*=vec3(.985,.985,1.);
          c=floor(c*56.+bayer(vec2(p)))/56.;
          vec2 v=(gl_FragCoord.xy-1.)*uPx/uFull-.5;float vg=dot(v,v);
          c*=1.-vg*(.45+.35*uNight+.5*uGloom);c=mix(c,vec3(.75,.08,.12),uHurt*vg*1.6);
          gl_FragColor=vec4(c,1.);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post); this.quad.frustumCulled = false; this.qs.add(this.quad);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  set dream(v: number) { this.post.uniforms.uDream.value = v; }
  set shaft(v: number) { this.post.uniforms.uShaft.value = v; }
  set hurt(v: number) { this.post.uniforms.uHurt.value = v; }
  set flash(v: number) { this.post.uniforms.uFlash.value = v; }
  /** the world goes dark and only one colour stays; hue see Arm.hue */ rage(v: number, hue: number) { this.post.uniforms.uRage.value = v; this.post.uniforms.uHue.value = hue; }
  set gloom(v: number) { this.post.uniforms.uGloom.value = v; }
  zoom = 1; /** the point the camera looks at */ eye = new THREE.Vector3();
  /** Closer or further; 0 = first person. */
  setZoom(z: number) { this.zoom = z; }
  set warm(v: number) { this.post.uniforms.uWarm.value = v; }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 3), w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    this.px = Math.max(1, Math.round(Math.max(h, w * 0.5) / (this.rows * (h > w ? 1.35 : 1)))); this.low.set(Math.ceil(w / this.px) + 3, Math.ceil(h / this.px) + 3);
    // the picture is only as large as its own big pixels; the page stretches it with hard edges, one hidden row and column beyond each side
    this.renderer.setPixelRatio(1); this.renderer.setSize(this.low.x, this.low.y, false); { const c = this.renderer.domElement.style, k = this.px / dpr; c.inset = 'auto'; c.left = c.bottom = -k + 'px'; c.width = this.low.x * k + 'px'; c.height = this.low.y * k + 'px'; }
    this.rt?.dispose(); for (const b of this.blurs) b.dispose();
    const depth = new THREE.DepthTexture(this.low.x, this.low.y, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(this.low.x, this.low.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthTexture: depth });
    this.blurs = [2, 2, 4, 4].map(k => new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(this.low.x / k)), Math.max(2, Math.ceil(this.low.y / k)), { type: THREE.HalfFloatType, depthBuffer: false })); this.post.uniforms.tB.value = this.blurs[1].texture; this.post.uniforms.tB2.value = this.blurs[3].texture;
    this.post.uniforms.tC.value = this.rt.texture; this.post.uniforms.tD.value = depth; this.post.uniforms.uPx.value = this.px; this.post.uniforms.uFull.value.set(w, h);
    this.frame();
  }
  /** how far the camera stands from the hero for this zoom; 0 = through the hero's own eyes */
  private wide() { const a = innerWidth / innerHeight; return a >= 1 ? 1 : Math.min(1.6, Math.max(0.92, 10.5 / (VIEW_H * a))); } // an upright phone steps back until about ten blocks fit across
  /** how high above its target the camera wants to be */ get above() { return this.want() * Math.sin(this.pitch); }
  private want() { return this.zoom < 0.19 ? 0 : (VIEW_H * this.wide() * this.zoom) / 2 / LENS; }
  private frame() {
    const dpr = Math.min(devicePixelRatio || 1, 3), h = Math.max(1, Math.round(innerHeight * dpr)), rows = h / this.px, near = this.dist < 1.2; this.tall = (near ? 0.62 : LENS) * (this.low.y / rows);
    const c = this.camera; c.fov = (2 * Math.atan(this.tall) * 180) / Math.PI; c.aspect = this.low.x / this.low.y; c.updateProjectionMatrix(); this.post.uniforms.uTan.value.set(this.tall * c.aspect, this.tall);
  }
  /** seen through the hero's own eyes */ get first() { return this.dist < 1.2; }
  /** css pixels of a point in the world */
  project(x: number, y: number, z: number): [number, number] { const k = this.px / Math.min(devicePixelRatio || 1, 3) / 2, v = V.set(x, y, z).project(this.camera), s = v.z > 1 ? -1 : 1; return [innerWidth / 2 + s * v.x * this.low.x * k, innerHeight / 2 - s * v.y * this.low.y * k]; }
  /** the line from the camera through a css pixel */
  ray(sx: number, sy: number, o: THREE.Vector3, d: THREE.Vector3) { const k = this.px / Math.min(devicePixelRatio || 1, 3) / 2, t = this.post.uniforms.uTan.value; o.copy(this.camera.position); d.copy(this.view).addScaledVector(this.right, ((sx - innerWidth / 2) / (this.low.x * k)) * t.x).addScaledVector(this.up, ((innerHeight / 2 - sy) / (this.low.y * k)) * t.y).normalize(); }

  /** clear = how far the camera may go back along this line before it hits something */
  aim(target: THREE.Vector3, dt: number, clear?: (from: THREE.Vector3, back: THREE.Vector3, dist: number) => number) {
    const k = Math.min(1, dt * 20); this.yaw += (this.yawTo - this.yaw) * k; if (Math.abs(this.yaw - this.yawTo) < 0.0005) this.yaw = this.yawTo; this.pitch += (this.pitchTo - this.pitch) * k;
    const to = this.want(), low = to ? -0.3 : -1.3; if (this.pitchTo < low) this.pitchTo = low; const P = this.pitch, back = this.back.set(Math.sin(this.yaw) * Math.cos(P), Math.sin(P), Math.cos(this.yaw) * Math.cos(P));
    const was = this.first, free = to && clear ? Math.min(to, clear(target, back, to)) : to; this.dist = free < this.dist ? free + (this.dist - free) * Math.exp(-dt * (to < 1 ? 14 : 30)) : this.dist + (free - this.dist) * Math.min(1, dt * 7); if (this.first !== was) this.frame();
    this.eye.copy(target); this.view.copy(back).negate(); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.up.crossVectors(this.right, this.view).normalize();
    this.camera.position.copy(target).addScaledVector(back, this.dist); if (this.first) this.camera.position.y += 0.55; this.camera.up.copy(this.up); this.camera.lookAt(V.copy(this.camera.position).add(this.view)); this.camera.updateMatrixWorld();
    this.post.uniforms.uScroll.value.set(Math.round(-this.yaw * 230), Math.round(P * 230)); uniforms.uView.value.copy(this.view); this.post.uniforms.uCam.value.copy(this.camera.position);
  }
  /** tells the effects where the hero is on the picture, so that none of them hides them */
  spot(x: number, y: number, z: number) { const v = V.set(x, y, z).project(this.camera), L = this.low; if (this.first) HOLE.value.set(-999, -999, 1, 0); else HOLE.value.set((v.x * 0.5 + 0.5) * L.x, (v.y * 0.5 + 0.5) * L.y, (L.y * 1.1) / (2 * this.tall * this.dist), v.z * 0.5 + 0.5); }
  /** The picture at full size, for a photo. */
  shot(): HTMLCanvasElement {
    const c = document.createElement('canvas'), f = this.post.uniforms.uFull.value as THREE.Vector2, x = c.getContext('2d')!; c.width = f.x; c.height = f.y; x.imageSmoothingEnabled = false;
    x.drawImage(this.renderer.domElement, -this.px, f.y + this.px - this.low.y * this.px, this.low.x * this.px, this.low.y * this.px); return c;
  }
  private odd = false;
  render(scene: THREE.Scene) {
    const sm = this.renderer.shadowMap; sm.autoUpdate = false; if ((this.odd = !this.odd)) sm.needsUpdate = true; // shadows are drawn every other frame: nobody sees it, and it is a third of the work
    this.renderer.setRenderTarget(this.rt); this.renderer.render(scene, this.camera);
    const u = this.blur.uniforms; this.post.uniforms.uGlow.value = this.glowOn ? 1 + uniforms.uVeil.value * 0.6 : 0;
    if (this.glowOn) { this.quad.material = this.blur; let from = this.rt.texture; this.blurs.forEach((b, i) => { u.t.value = from; u.uPick.value = i ? 0 : 1; const k = i > 1 ? 1.6 : 1; u.uD.value.set(i % 2 ? 0 : k / b.width, i % 2 ? k / b.height : 0); this.renderer.setRenderTarget(b); this.renderer.render(this.qs, this.qc); from = b.texture; }); this.quad.material = this.post; }
    this.renderer.setRenderTarget(null); this.renderer.render(this.qs, this.qc);
  }
}
