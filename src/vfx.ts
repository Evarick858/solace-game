// Thick effects, painted pixel by pixel. Every shape is cut into squares of about a tenth of a block, moves in drawn frames
// (not smoothly), burns from a white core through three tones to a dark rim, and falls apart along noise. Nothing is see-through.
import * as THREE from 'three';
import type { World } from './world';

/** rim, deep, middle, bright, core */
export type Pal = [string, string, string, string, string];
export const PALS = {
  ember: ['#2a0608', '#9c1c10', '#f0521c', '#ffb23e', '#fff6cc'], fire: ['#33080a', '#b8240f', '#ff7a1e', '#ffd052', '#fffbe0'], steel: ['#20243a', '#5f7396', '#a9c4e4', '#e6f3ff', '#ffffff'],
  sea: ['#052430', '#0d6468', '#22b59c', '#8dfbdc', '#f4fffb'], void: ['#0a0418', '#35147a', '#7b3df0', '#c79bff', '#fff4ff'], frost: ['#0d2348', '#2f78c8', '#6cc8f6', '#c8f4ff', '#ffffff'],
  storm: ['#2c1c08', '#a06a12', '#ffc72e', '#fff08a', '#ffffff'], blood: ['#1c0208', '#6a0a1a', '#c41f30', '#ff6a5a', '#ffe0cc'], bone: ['#2a2230', '#7d6c66', '#c4b190', '#f2e6c6', '#fffdf0'], smoke: ['#100e16', '#24212e', '#3a3646', '#57526a', '#7d7794'], light: ['#7a4310', '#e08a24', '#ffcf5a', '#fff2b4', '#ffffff'],
} satisfies Record<string, Pal>;
/** Three old colours, light to dark, become a palette. */
const five = new Map<string, Pal>(); const T0 = new THREE.Color(), T1 = new THREE.Color();
export function ramp(c: string[]): Pal { const k = c.join(); let p = five.get(k); if (!p) { const mix = (a: string, b: string, t: number) => '#' + T0.set(a).lerp(T1.set(b), t).getHexString(); five.set(k, (p = c.length >= 5 ? (c.slice(0, 5) as Pal) : [mix(c[2] ?? c[1], '#05030c', 0.72), c[2] ?? c[1], c[1], mix(c[1], c[0], 0.55), c[0]])); } return p; }

const LIB = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.07+3.1)*.3+vn(p*4.3+7.7)*.15;}
uniform float uT,uL,uSeed,uFade;uniform vec4 uA,uB;uniform vec3 uC0,uC1,uC2,uC3,uC4;varying vec2 vU;varying vec3 vP;
const float PX=11.;
float lvl;
vec3 tone(float h){ // heat 0..1 in five hard steps, the hot ones shine
  return h<.14?uC0:h<.40?uC1*1.05:h<.72?uC2*1.15:h<.94?uC3*1.3:uC4*1.7;}
/* never hides the hero: around them every second pixel is left out */ uniform vec4 uH;
void hole(){vec2 q=(gl_FragCoord.xy-uH.xy)*vec2(1.5,1.)/uH.z;if(dot(q,q)<1.&&gl_FragCoord.z<uH.w&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;}
void show(float h){if(h<=0.)discard;gl_FragColor=vec4(tone(h),1.);}
`;
const HEAD = `uniform float uT,uL,uSeed;uniform vec4 uA,uB;varying vec2 vU;varying vec3 vP;`;
/** one that stands right before the lens is not drawn: it would only cost time and hide the fight (blast, pillar, puff) */
const BILL = `vec4 q=modelMatrix*vec4(0.,0.,0.,1.);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),F=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);`;
type Kind = 'arc' | 'crest' | 'cut' | 'lance' | 'wave' | 'wall' | 'blast' | 'pillar' | 'beam' | 'star' | 'puff' | 'decal';
/** uT runs 0..1 in steps; uL = seconds alive. */
const SHADE: Record<Kind, { v: string; f: string; over?: boolean }> = {
  // a blade of light: A = span, inner radius, outer radius, direction. B.x = how far it bulges up
  arc: { over: true, v: `void main(){vU=uv;float a=(uv.x-.5)*uA.x*uA.w,r=mix(uA.y,uA.z,uv.y);float lift=sin(uv.y*3.1416)*uB.x*sin(uv.x*3.1416);vec3 p=vec3(sin(a)*r,lift,cos(a)*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    f: `void main(){float W=uA.z-uA.y,L=uA.x*uA.z,nx=floor(L*PX),ny=max(4.,floor(W*PX));vec2 c=(floor(vU*vec2(nx,ny))+.5)/vec2(nx,ny);
      float x=c.x,e=(1.-c.y)*W; // e: blocks in from the cutting edge
      float hd=min(1.02,.16+uT*2.4),tl=uT*1.75-.72;if(x>hd||x<tl)discard;float k=clamp((x-tl)/(hd-tl),0.,1.); // k: 0 at the tail, 1 at the head
      float n=fb(vec2(x*L*1.1-uSeed,e*2.6+uSeed)),n2=vn(vec2(x*L*3.6,uSeed*3.+uT*4.));
      float body=W*(.16+.84*pow(k,.62))*smoothstep(0.,.10,x)*(1.-.55*smoothstep(.93,1.02,x/hd));
      float eat=body*(.62+.75*n2*(1.15-k))-uT*uT*W*.55; // tongues on the inner side
      if(e>eat)discard;if(uT>.45&&n<(uT-.45)*1.35*(1.35-k))discard;
      float d=min(eat-e,e+.10)*PX,h=1.-e/max(eat,.01);h=h*.86+n*.30-.16+.14*k;if(eat-e<1.3/PX)h=.05;else if(e<1./PX)h=k>.2?.2:.05;else if(e<2.4/PX&&k>.12)h=.96;else if(e<3.8/PX)h=max(h,.76);
      h-=smoothstep(.55,1.,uT)*.45;if(h2(floor(vec2(x*nx*.5,c.y*ny*.5))+uSeed)>.965&&k<.8)h=.9;show(max(h,.05));}` },
  // the path of a hero's blade, a clean sickle: A as arc. B: how far it bulges up, how ragged the tail is, rainbow on the edge, crumbling (all 0..1)
  crest: { over: true, v: `void main(){vU=uv;float a=(uv.x-.5)*uA.x*uA.w,r=mix(uA.y,uA.z,uv.y);float lift=sin(uv.y*3.1416)*uB.x*sin(uv.x*3.1416);vec3 p=vec3(sin(a)*r,lift,cos(a)*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    f: `void main(){float W=uA.z-uA.y,L=uA.x*uA.z,nx=floor(L*PX),ny=max(4.,floor(W*PX));vec2 c=(floor(vU*vec2(nx,ny))+.5)/vec2(nx,ny);
      float x=c.x,e=(1.-c.y)*W,hd=min(1.,.30+uT*2.8),tl=max(0.,uT*1.6-.62);if(x>hd||x<tl)discard;float k=(x-tl)/(hd-tl);
      float body=W*pow(k,.75)*(1.-.92*smoothstep(.80,1.,k))*(1.-uT*uT*.75)*uFade;if(e>body)discard;
      float n=vn(vec2(x*L*.75-uSeed,e*7.+uSeed)); // long thin gaps: hair in the wind
      if(n<(1.-k*1.55)*.85*uB.y+uT*uT*.35-(e<1.5/PX?.25:0.))discard;if(uB.w>0.&&h2(floor(vec2(x*nx,c.y*ny))+uSeed)<uB.w*(1.15-k))discard;
      float q=e/max(body,.01)+(1.-k)*.38+uT*uT*.3+(n-.5)*.16;vec3 col=e*PX<1.?uC2*1.15:q<.27?uC4*1.6:q<.50?uC3*1.25:q<.80?uC2*1.12:uC1*1.05;if(e>body-1.1/PX&&k>.12&&body*PX>4.5)col=uC0;
      if(uB.z>0.){float g=h2(floor(vec2(x*nx,c.y*ny))+floor(uL*14.));vec3 o=.62+.5*cos(6.283*(x*1.6+uT*.5+vec3(0.,.33,.67)));if(e*PX<2.)col=o*1.35;else if(g>.95)col=o*1.7;}
      gl_FragColor=vec4(col,1.);}` },
  // a straight cut through the air, thin as paper, turned to the camera: A = end minus start, width. B: 0 a lens / 1 a needle with its weight at the end, rainbow, how far it bends, hairline (no rim)
  cut: { over: true, v: `void main(){vU=uv;vec4 q=modelMatrix*vec4(0.,0.,0.,1.);vec3 d=uA.xyz,F=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),s=normalize(cross(d,F)+vec3(1e-4));vec3 p=q.xyz+d*uv.x+s*(uv.y-.5)*uA.w+F*.25;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    f: `void main(){float L=length(uA.xyz);vec2 N=max(vec2(3.),floor(vec2(L,uA.w)*PX*1.25)),c=(floor(vU*N)+.5)/N;float x=c.x,hd=uT*4.5,tl=uT*uT*1.15-.12;if(x>hd||x<tl)discard;
      float w=uB.x<.5?pow(max(0.,sin(x*3.1416)),1.1)*(1.-abs(uB.z)*.5):pow(x,.8)*(1.-smoothstep(.84,1.02,x)*.8);w*=.5*uFade*(1.-uT*uT*.8);float e=abs(c.y-.5-uB.z*(.27-2.2*(x-.5)*(x-.5)));if(e>max(w,.45/N.y))discard;if(uB.x>.5&&x<.6&&h2(floor(vec2(x*N.x-uL*20.,c.y*N.y))+uSeed)<.55-x)discard;
      float q=e/max(w,.01)+(uB.x>.5?(1.-x)*.8:uT*.6);vec3 col=q<.30?uC4*1.6:q<.60?uC3*1.25:q<1.15?uC2*1.15:uC1;if(uB.w<.5&&(w-e)*N.y<.9&&w*N.y>2.1)col=uC0;
      if(uB.y>0.&&h2(floor(c*N)+floor(uL*14.))>.72)col=(.62+.5*cos(6.283*(x*1.3+vec3(0.,.33,.67))))*1.5;gl_FragColor=vec4(col,1.);}` },
  // a thrust: A = start, length, width
  lance: { over: true, v: `void main(){vU=uv;float w=(uv.y-.5)*uA.z;vec3 p=vec3(w,(.25-(uv.y-.5)*(uv.y-.5))*uA.z*.9*uB.x,uA.x+uv.x*uA.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    f: `void main(){float nx=floor(uA.y*PX),ny=max(5.,floor(uA.z*PX));vec2 c=(floor(vU*vec2(nx,ny))+.5)/vec2(nx,ny);float hd=uT*3.2,tl=uT*1.9-.85;if(c.x>hd||c.x<tl)discard;
      float n=fb(vec2(c.x*uA.y*1.6-uL*6.,c.y*uA.z*3.+uSeed)),tip=1.-smoothstep(.72,1.,c.x),w=.5*(.35+.65*smoothstep(tl,tl+.5,c.x))*tip*(1.-uT*.55)*(.72+.5*n);float e=abs(c.y-.5);if(e>w)discard;
      float h=1.-e/w;h=(w-e)*uA.z<1.2/PX?.05:h*.9+n*.3-smoothstep(.5,1.,uT)*.4;if(uT>.5&&n<uT-.5)discard;show(max(h,.05));}` },
  // a ring of standing flame that runs outwards: A = r0, r1, height
  wave: { v: `void main(){vU=uv;float a=uv.x*6.28318,e=1.-pow(1.-uT,2.4),r=mix(uA.x,uA.y,e)+(uv.y*uv.y)*uA.z*.12;float hh=uA.z*sin(min(1.,uT*4.+.25)*1.5708)*(1.-uT*uT*.75);vec3 p=vec3(sin(a)*r,uv.y*hh,cos(a)*r);vP=vec3(r,hh,a);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    f: `void main(){float r=max(vP.x,.3),hh=max(vP.y,.1);float nx=floor(r*6.28318*PX/3.)*3.,ny=max(3.,floor(hh*PX));vec2 c=(floor(vU*vec2(nx,ny))+.5)/vec2(nx,ny);
      float s=c.x*24.,n=vn(vec2(mod(s,24.)*1.,uL*5.+uSeed)),n2=fb(vec2(c.x*r*7.,c.y*hh*2.2-uL*6.+uSeed));float top=(.38+.62*n)*(.72+.45*n2);if(c.y>top)discard;
      float h=1.-c.y/top;h=h*.8+n2*.42-uT*.32;if((top-c.y)*hh<1.25/PX)h=.05;if(uT>.55&&n2<(uT-.55)*1.6)discard;show(max(h,.05));}` },
  // a standing curtain, along the local x: A = length, height, half width of a gap, middle of the gap. B.x = lean, B.y = crest (1 = water that curls over)
  wall: { v: `void main(){vU=uv;float up=min(1.,uL*5.)*min(1.,uFadeV());float bend=uB.y*pow(uv.y,2.5)*uA.y*.55+uB.x*uv.y;vec3 p=vec3((uv.x-.5)*uA.x,uv.y*uA.y*up-(uB.y*pow(uv.y,5.)*uA.y*.28),bend);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    f: `void main(){float nx=floor(uA.x*PX),ny=max(4.,floor(uA.y*PX));vec2 c=(floor(vU*vec2(nx,ny))+.5)/vec2(nx,ny);float X=(c.x-.5)*uA.x;float g=uA.z>0.?abs(X-uA.w)-uA.z:9.,side=min((.5-abs(c.x-.5))*uA.x,g);if(side<0.)discard;
      float n=vn(vec2(X*1.1+uSeed,uL*(uB.y>.5?1.6:4.))),n2=fb(vec2(X*2.2+uSeed,c.y*uA.y*1.7+(uB.y>.5?uL*2.6:-uL*5.)));float top=(uB.y>.5?.74+.26*n:.35+.65*n)*(.78+.4*n2)*(.35+.65*smoothstep(0.,1.6,side))*uFade;if(c.y>top)discard;
      float h=uB.y>.5?.18+.30*floor(n2*4.)/3.+.5*smoothstep(.62,.95,c.y/top)+(n2>.66?.25:0.):(1.-c.y/top)*.75+n2*.45;if((top-c.y)*uA.y<1.25/PX)h=uB.y>.5?.95:.05;else if(side<1.3/PX)h=.05;show(max(h,.05));}` },
  // an explosion that turns to smoke, facing the camera: A = radius, smoke 0..1, squash
  blast: { v: `void main(){${BILL}vU=uv*2.-1.;float r=uA.x*1.25;vec3 p=q.xyz+(R*vU.x+U*vU.y*uA.z)*r+F*uA.x*.55;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(distance(q.xyz,cameraPosition)<uA.x+1.6)gl_Position=vec4(2.,2.,2.,1.);}`,
    f: `void main(){float N=floor(uA.x*PX*1.25);vec2 c=(floor(vU*N)+.5)/N*1.25;float a=atan(c.y,c.x),l=length(c),g=1.-pow(1.-min(1.,uT*1.9),3.);vec2 dir=c/max(l,.001);
      float n=fb(dir*2.3+vec2(uSeed,uSeed*1.7-uL*.8)),n2=fb(c*3.4+vec2(uSeed,-uL*2.2)),R=(.34+.66*g)*(.62+.62*n);if(l>R)discard;float hole=smoothstep(.30,1.,uT)*1.25;if(l<R*hole-(n2-.35)*.55)discard;
      float in_=1.-l/R,h=in_*1.15+n2*.5-uT*1.25+.32;if((R-l)*uA.x<1.4/PX)h=.05;
      if(uA.y>.01&&uT>.28){float s=smoothstep(.28,.6,uT)*uA.y;if(n2<s*.95){float q=n2+in_*.25;vec3 k=q<.3?vec3(.020,.017,.03):q<.5?vec3(.045,.038,.062):vec3(.085,.074,.11);gl_FragColor=vec4(k,1.);return;}}
      if(uT>.7&&n2<(uT-.7)*2.4)discard;show(max(h,.05));}` },
  // a column that bursts from the floor: A = radius, height, B.x = 1 falls from above
  pillar: { v: `void main(){${BILL}vec3 S=normalize(vec3(R.x,0.,R.z));vU=uv;float k=uB.x>.5?1.:1.-pow(1.-min(1.,uT*3.2),3.);vec3 p=q.xyz+S*(uv.x-.5)*uA.x*2.6+vec3(0.,1.,0.)*uv.y*uA.y*k+F*uA.x*.3;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(distance(q.xyz,cameraPosition)<uA.x+1.6)gl_Position=vec4(2.,2.,2.,1.);}`,
    f: `void main(){vec2 S=vec2(uA.x*2.6,uA.y),N=max(vec2(4.),floor(S*PX)),c=(floor(vU*N)+.5)/N;float x=abs(c.x-.5)*2.6,y=c.y;float n=vn(vec2(y*uA.y*1.3-uL*9.,uSeed)),n2=fb(vec2((c.x-.5)*S.x*1.8+uSeed,y*uA.y*1.1-uL*(uB.x>.5?-9.:9.)));
      float fall=uB.x>.5?step(1.-min(1.,uT*5.),y):1.;if(fall<.5)discard;float w=(1.-uT*uT)*(.62+.45*n)*(1.+.55*smoothstep(.22,0.,y)+.5*smoothstep(.75,1.,y)*(uB.x>.5?0.:1.))*(.75+.5*n2);if(x>w)discard;if(y>.72&&n2<(y-.72)*2.2&&uB.x<.5)discard;
      float h=(1.-x/w)*.98+n2*.42-.20-uT*.25;if((w-x)*uA.x<1.3/PX)h=.05;if(uT>.6&&n2<(uT-.6)*1.9)discard;show(max(h,.05));}` },
  // from one point to another, always turned to the camera: A = end minus start, width. B.x = jagged (lightning)
  beam: { v: `void main(){vU=uv;vec4 q=modelMatrix*vec4(0.,0.,0.,1.);vec3 d=uA.xyz,F=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),s=normalize(cross(d,F)+vec3(1e-4));vec3 p=q.xyz+d*uv.x+s*(uv.y-.5)*uA.w*(1.+uB.x*3.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    f: `void main(){float L=length(uA.xyz),W=uA.w*(1.+uB.x*3.);vec2 N=max(vec2(4.),floor(vec2(L,W)*PX)),c=(floor(vU*N)+.5)/N;float X=c.x*L,y=(c.y-.5)*W;
      if(uB.x>.5){float f=floor(uL*9.),z=(vn(vec2(X*.9+f*7.,uSeed+f))-.5)*2.4+(vn(vec2(X*2.6,uSeed-f))-.5)*1.1;y-=z*uA.w*1.05*min(1.,min(X,L-X)*1.2);}
      float n=fb(vec2(X*1.7-uL*13.,y*3.+uSeed)),w=uA.w*.5*(uB.x>.5?.8:.72+.5*n)*smoothstep(0.,.06,uT+.02)*uFade*(1.-(uB.x>.5?uT*uT*.7:0.));float e=abs(y);if(e>w)discard;float h=(1.-e/w)*1.0+(n-.5)*.7-.04;if(w-e<1.25/PX)h=.05;if(uB.x>.5&&h2(vec2(floor(X*1.5),floor(uL*9.)))<uT*uT*.9)discard;show(max(h,.05));}` },
  // the flash of a hit: A = radius, points. B.x = 1: all light, no dark rim
  star: { over: true, v: `void main(){${BILL}vU=uv*2.-1.;vec3 p=q.xyz+(R*vU.x+U*vU.y)*uA.x+F*.6;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    f: `void main(){float N=max(5.,floor(uA.x*PX));vec2 c=(floor(vU*N)+.5)/N;float a=atan(c.y,c.x)+uSeed,l=length(c),k=abs(fract(a/6.28318*uA.y)-.5)*2.,R=mix(.20,1.,pow(k,2.6))*(.55+.45*h2(vec2(floor(a/6.28318*uA.y),uSeed)))*(1.-pow(uT,3.))*min(1.,.45+uT*4.);if(l>R||l<uT*uT*.9*R)discard;float h=1.05-l/R*.75-uT*.3;if(uB.x>.5)h=max(h+.1,.5);else if((R-l)*uA.x<1.1/PX)h=.05;show(max(h,.05));}` },
  // a clump of dust or smoke: A = radius
  puff: { v: `void main(){${BILL}vU=uv*2.-1.;vec3 p=q.xyz+(R*vU.x+U*vU.y)*uA.x*(.6+.6*uT);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(distance(q.xyz,cameraPosition)<uA.x+1.6)gl_Position=vec4(2.,2.,2.,1.);}`,
    f: `void main(){float N=max(4.,floor(uA.x*PX));vec2 c=(floor(vU*N)+.5)/N;float l=length(c),n=fb(c*1.8+uSeed),R=.62+.5*n-uT*uT*.6;if(l>R)discard;float n2=fb(c*3.+uSeed*2.);if(n2<uT*uT*.85)discard;float h=.2+n*.5+(c.y-c.x*.4)*.42;if((R-l)*uA.x<1.1/PX)h=.05;gl_FragColor=vec4(h<.14?uC0:h<.36?uC1:h<.58?uC2:h<.78?uC3:uC4,1.);}` },
  // painted on the ground: A = x, z, radius, yaw. B.x: 0 cracks, 1 scorch, 2 sigil, 3 pool, 4 frost
  decal: { over: true, v: `void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    f: `void main(){vec2 c=(floor(vP.xz*PX)+.5)/PX-uA.xy;float s=sin(uA.w),k=cos(uA.w);c=vec2(c.x*k-c.y*s,c.x*s+c.y*k);float R=uA.z,l=length(c)/R,a=atan(c.y,c.x),g=1.-pow(1.-min(1.,uT*8.),3.),out_=smoothstep(.55,1.,uT);if(l>1.)discard;float n=fb(c*1.6+uSeed),h=0.;
      if(uB.x<.5){float bn=7.,w=(vn(vec2(l*R*1.3,floor((a+3.1416)/6.28318*bn)+uSeed))-.5)*.75,q=abs(fract((a+3.1416)/6.28318*bn+w)-.5)/bn*6.28318*l*R;float wd=(.24*(1.-l)*(1.-l*.3)+.03)*(1.-uB.y*.62);float b2=abs(fract((a+3.1416)/6.28318*bn*2.+w*2.3+.3)-.5)/bn*3.1416*l*R;float e=min(q-wd,l>.35?b2-wd*.6:9.);if(l>g)discard;if(e>.10-.055*uB.y)discard;h=e>0.?.03:(1.-l)*.85+.35*n+.12*sin(uL*7.+l*9.)-out_*1.1;if(out_>.9&&n<.5)discard;h=max(h,.03);}
      else if(uB.x<1.5){float r=.72+.4*n;if(l>r*g)discard;if(h2(floor(c*PX)+uSeed)<out_*1.05)discard;float edge=smoothstep(r-.34,r,l);h=n>.60+.25*uT*2.?.55-uT:edge>.4?.10:.02;}
      else if(uB.x<2.5){float t=uL*.7;float ring=min(abs(l-.94),abs(l-.80)),A=a+t,sp=6.,st=1e9;for(int i=0;i<2;i++){float o=float(i)*1.0472+t*(i==0?1.:-1.)*.8;for(int j=0;j<3;j++){float q=o+float(j)*2.0944;vec2 d=vec2(cos(q),sin(q));st=min(st,abs(dot(c/R,d)-.40)+step(.80,l)*9.);}}float tick=(l>.82&&l<.92&&fract(A/6.28318*24.)<.35&&h2(vec2(floor(A/6.28318*24.),uSeed))>.35)?0.:1.;float e=min(min(ring,st)*R*PX,tick*9.);if(l>g)discard;if(e>1.7)discard;h=e<.8?.75+.25*sin(uL*9.+l*8.):.2;h-=out_;if(h<=0.)discard;}
      else if(uB.x<3.5){float r=.74+.34*n+.03*sin(uL*3.);if(l>r*g*(1.-out_*.9))discard;float q=vn(c*1.5+vec2(uL*.7,-uL*.4))*.6+vn(c*3.6-uL*.9)*.4;h=.20+.28*floor(q*4.)/3.;if(q>.70)h=.9;if((r*g*(1.-out_*.9)-l)*R<1.6/PX)h=.7;}
      else{float q=abs(sin(a*3.+uSeed))*(.35)+.65;if(l>q*g)discard;float v=abs(vn(c*2.2+uSeed)-.5);h=v<.05?.95:.34+.3*n;if(h2(floor(c*PX))<out_)discard;}
      show(h);}` },
};

export interface Vx { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; kind: Kind; t: number; d: number; /** counts how often it was handed out: whoever keeps one can tell that it is still theirs */ gen: number; /** drift, blocks a second */ vx: number; vy: number; vz: number; on: boolean; /** lives until end() */ held: boolean; out: number; /** let go: it shrinks away */ end(): void; /** move the start of a beam and its end */ aim(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void }
interface Chip { /** x its length, and the colour it glows in */ long: number; glow: THREE.Color | null; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; b: number; va: number; s: number; t: number; d: number; f: number; hot: number; c: THREE.Color }
const CAPS: Record<Kind, number> = { arc: 18, crest: 20, cut: 44, lance: 14, wave: 14, wall: 16, blast: 22, pillar: 22, beam: 16, star: 14, puff: 46, decal: 26 }, GEO: Partial<Record<Kind, THREE.BufferGeometry>> = {}, CHIPS = 420;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), FPS = 18;
/** where the hero stands on the picture: x, y, radius in pixels, depth. Set once a frame by the view, shared by all */ export const HOLE = { value: new THREE.Vector4(-999, -999, 1, 0) };

export class Vfx {
  private pool = new Map<Kind, Vx[]>(); private chips: Chip[] = []; private idle: Chip[] = []; private tones = new Map<string, THREE.Color>(); private rock: THREE.InstancedMesh; private o = new THREE.Object3D(); private hot = new THREE.Color();
  constructor(private scene: THREE.Scene, private world: World) {
    this.rock = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), CHIPS); this.rock.setColorAt(0, new THREE.Color()); this.rock.count = 0; this.rock.frustumCulled = false; this.rock.castShadow = true; scene.add(this.rock);
  }
  private geo(k: Kind) { return (GEO[k] ??= k === 'arc' || k === 'crest' ? new THREE.PlaneGeometry(1, 1, 64, 6) : k === 'lance' ? new THREE.PlaneGeometry(1, 1, 8, 6) : k === 'wave' ? new THREE.PlaneGeometry(1, 1, 64, 5) : k === 'wall' ? new THREE.PlaneGeometry(1, 1, 24, 8) : new THREE.PlaneGeometry(1, 1)); }
  private make(k: Kind, x: number, y: number, z: number, secs: number, pal: readonly string[], A: number[], Bq: number[] = [0, 0, 0, 0], yaw = 0, tilt = 0): Vx {
    let l = this.pool.get(k); if (!l) this.pool.set(k, (l = [])); let q = l.find(o => !o.on);
    if (!q) {
      if (l.length >= CAPS[k]) q = l.reduce((a, b) => (a.t / a.d > b.t / b.d && !(k === 'cut' && a.held) ? a : b)); else {
        const S = SHADE[k], mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: !!S.over, depthWrite: !S.over, uniforms: { uT: { value: 0 }, uL: { value: 0 }, uSeed: { value: 0 }, uFade: { value: 1 }, uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() }, uC4: { value: new THREE.Color() }, uH: HOLE }, vertexShader: HEAD + 'uniform float uFade;float uFadeV(){return uFade;}' + S.v, fragmentShader: LIB + (k === 'decal' ? S.f : S.f.replace('void main(){', 'void main(){hole();')) });
        mat.customProgramCacheKey = () => 'vfx-' + k; const m = new THREE.Mesh(this.geo(k), mat), me = { m, kind: k, t: 0, d: 1, gen: 0, vx: 0, vy: 0, vz: 0, on: false, held: false, out: 1 } as Vx; me.end = () => { me.held = false; if (me.out >= 1) me.out = 0.999; }; me.aim = (a, b, c, d, e, f) => { m.position.set(a, b, c); const v = mat.uniforms.uA.value as THREE.Vector4; v.x = d - a; v.y = e - b; v.z = f - c; };
        m.frustumCulled = false; m.renderOrder = k === 'decal' ? 2 : 6; this.scene.add(m); l.push(me); q = me;
      }
    }
    const u = q.m.material.uniforms; u.uA.value.fromArray(A.length < 4 ? [...A, 0, 0, 0].slice(0, 4) : A); u.uB.value.fromArray(Bq); [u.uC0, u.uC1, u.uC2, u.uC3, u.uC4].forEach((c, i) => c.value.set(pal[i])); u.uSeed.value = rnd(40); u.uT.value = 0; u.uL.value = 0; u.uFade.value = 1;
    q.m.visible = q.on = true; q.m.position.set(x, y, z); q.m.rotation.set(0, yaw, tilt, 'YXZ'); q.t = 0; q.d = Math.max(0.05, secs); q.vx = q.vy = q.vz = 0; q.held = false; q.out = 1; q.gen++; return q;
  }
  /** a crescent over `span` radians between two radii; dir 1 = right hand to left. bulge gives it body */
  arc(x: number, y: number, z: number, yaw: number, span: number, r0: number, r1: number, dir: number, secs: number, pal: readonly string[], tilt = 0, bulge = 0.35) { return this.make('arc', x, y, z, secs, pal, [span, r0, r1, dir], [bulge, 0, 0, 0], yaw, tilt); }
  /** the clean sickle of a hero's blade. rag: tail in strands, prism: rainbow edge, crumble: falls to dust */
  crest(x: number, y: number, z: number, yaw: number, span: number, r0: number, r1: number, dir: number, secs: number, pal: readonly string[], tilt = 0, bulge = 0.3, rag = 0.5, prism = 0, crumble = 0) { return this.make('crest', x, y, z, secs, pal, [span, r0, r1, dir], [bulge, rag, prism, crumble], yaw, tilt); }
  /** a paper-thin cut from one point to another. needle: heavy at the far end, bend -1..1: a curved slit. secs 0 = held until end(), move it with aim() */
  cut(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, secs: number, pal: readonly string[], needle = false, prism = 0, hair = false, bend = 0) { const q = this.make('cut', x0, y0, z0, secs || 1, pal, [x1 - x0, y1 - y0, z1 - z0, width], [needle ? 1 : 0, prism, bend, hair ? 1 : 0]); q.held = !secs; return q; }
  /** a thrust, `from` blocks ahead */ lance(x: number, y: number, z: number, yaw: number, from: number, len: number, width: number, secs: number, pal: readonly string[]) { return this.make('lance', x, y, z, secs, pal, [from, len, width, 0], [1, 0, 0, 0], yaw); }
  /** a standing ring of flame or force that runs outwards */ wave(x: number, y: number, z: number, r0: number, r1: number, high: number, secs: number, pal: readonly string[]) { return this.make('wave', x, y, z, secs, pal, [r0, r1, high, 0]); }
  /** a curtain across the direction `yaw`. crest: water that curls over. gap: half width of a hole at `at`. Set vx/vz to make it travel; held until end() when secs is 0 */
  wall(x: number, y: number, z: number, yaw: number, len: number, high: number, secs: number, pal: readonly string[], o: { crest?: boolean; gap?: number; at?: number; lean?: number } = {}) { const q = this.make('wall', x, y, z, secs || 1, pal, [len, high, o.gap ?? 0, o.at ?? 0], [o.lean ?? 0, o.crest ? 1 : 0, 0, 0], yaw); q.held = !secs; return q; }
  /** an explosion. smoke 0..1: how much of it turns black */ blast(x: number, y: number, z: number, r: number, secs: number, pal: readonly string[], smoke = 0.8, squash = 1) { return this.make('blast', x, y, z, secs, pal, [r, smoke, squash, 0]); }
  /** a column out of the ground, or falling from the sky */ pillar(x: number, y: number, z: number, r: number, high: number, secs: number, pal: readonly string[], fromSky = false) { return this.make('pillar', x, y, z, secs, pal, [r, high, 0, 0], [fromSky ? 1 : 0, 0, 0, 0]); }
  /** a thick ray; secs 0 = held until end(), move it with aim() */ beam(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, secs: number, pal: readonly string[]) { const q = this.make('beam', x0, y0, z0, secs || 1, pal, [x1 - x0, y1 - y0, z1 - z0, width]); q.held = !secs; return q; }
  /** lightning */ bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, secs: number, pal: readonly string[]) { return this.make('beam', x0, y0, z0, secs, pal, [x1 - x0, y1 - y0, z1 - z0, width], [1, 0, 0, 0]); }
  /** the flash where something is struck */ star(x: number, y: number, z: number, r: number, secs: number, pal: readonly string[], points = 7, bare = false) { return this.make('star', x, y, z, secs, pal, [r, points, 0, 0], [bare ? 1 : 0, 0, 0, 0]); }
  smoke(x: number, y: number, z: number, n: number, spread: number, r: number, secs: number, pal: readonly string[] = PALS.smoke, up = 1.2) { for (let i = 0; i < n; i++) { const a = rnd(6.283), d = Math.sqrt(Math.random()) * spread, q = this.make('puff', x + Math.sin(a) * d, y + rnd(r), z + Math.cos(a) * d, secs * rnd(1.2, 0.7), pal, [r * rnd(1.25, 0.6), 0, 0, 0]); q.vx = Math.sin(a) * spread * 0.7; q.vz = Math.cos(a) * spread * 0.7; q.vy = up * rnd(1.3, 0.5); } }
  /** cubes that fly, tumble, bounce and lie still. hot 0..1: how long they glow */
  debris(x: number, y: number, z: number, n: number, speed: number, cols: readonly string[], size = 0.22, hot = 0, up = 1) { const f = this.world.floorAt(x, y + 2, z); for (let i = 0; i < n; i++) { const a = rnd(6.283), v = speed * rnd(1, 0.3); this.chip(cols[i % cols.length], { x: x + Math.sin(a) * 0.3, y: y + rnd(0.4), z: z + Math.cos(a) * 0.3, vx: Math.sin(a) * v, vy: speed * up * rnd(1.15, 0.5), vz: Math.cos(a) * v, a: rnd(6), b: rnd(6), va: rnd(14, -14), s: size * rnd(1.35, 0.45), t: 0, d: rnd(2.2, 1.2), f, hot, long: 1, glow: null }); } }
  private tone(h: string) { let c = this.tones.get(h); if (!c) this.tones.set(h, (c = new THREE.Color(h))); return c; }
  /** Dead chips are used again; at the cap the oldest one goes. */
  private chip(col: string, o: Omit<Chip, 'c'>) { const l = this.chips, q = this.idle.pop() ?? (l.length >= CHIPS ? l.shift()! : ({ c: new THREE.Color() } as Chip)); Object.assign(q, o); q.c.copy(this.tone(col)); l.push(q); }
  /** Splinters thrown towards (dx, dz). long: x length, glow: colour they burn in for `hot` seconds, spread in radians to either side */
  shards(x: number, y: number, z: number, dx: number, dz: number, n: number, speed: number, cols: readonly string[], size = 0.12, o: { spread?: number; up?: number; long?: number; hot?: number; glow?: string } = {}) {
    const f = this.world.floorAt(x, y + 1, z), A = Math.atan2(dx, dz), S = o.spread ?? 0.8; for (let i = 0; i < n; i++) { const a = A + rnd(S, -S), v = speed * rnd(1, 0.35); this.chip(cols[i % cols.length], { x: x + rnd(0.1, -0.1), y: y + rnd(0.15, -0.15), z: z + rnd(0.1, -0.1), vx: Math.sin(a) * v, vy: (o.up ?? 1) * speed * rnd(0.9, 0.25), vz: Math.cos(a) * v, a: rnd(6), b: a, va: rnd(16, -16), s: size * rnd(1.3, 0.6), t: 0, d: rnd(0.95, 0.5), f, hot: o.hot ?? 0, long: o.long ?? 1, glow: o.glow ? this.tone(o.glow) : null }); }
  }
  /** painted on the ground, over steps and stairs. fine 0..1: thinner cracks, for small blows */
  decal(kind: 'crack' | 'scorch' | 'sigil' | 'pool' | 'frost', x: number, y: number, z: number, r: number, secs: number, pal: readonly string[], yaw = rnd(6.283), fine = 0) {
    const q = this.make('decal', 0, 0, 0, secs || 1, pal, [x, z, r, yaw], [{ crack: 0, scorch: 1, sigil: 2, pool: 3, frost: 4 }[kind], fine, 0, 0]); q.held = !secs; const w = this.world, pos: number[] = [], idx: number[] = [];
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) { if (Math.hypot(i + 0.5 - x, j + 0.5 - z) > r + 0.75) continue; const f = w.floorAt(i + 0.5, y + 2.4, j + 0.5); if (Math.abs(f - y) > 3) continue; const n = pos.length / 3, Y = f + 0.04; pos.push(i, Y, j + 1, i + 1, Y, j + 1, i + 1, Y, j, i, Y, j); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    if (q.m.geometry !== GEO.decal) q.m.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); q.m.geometry = g; return q;
  }
  /** all at once, for something very big: flash, ring, smoke, cracks, stones */
  impact(x: number, y: number, z: number, r: number, pal: readonly string[], stones: readonly string[] = ['#5a5560', '#7d7480', '#3a3640'], crack = true) { this.blast(x, y + r * 0.3, z, r, 0.55, pal, 0.9, 0.85); this.wave(x, y, z, r * 0.3, r * 1.5, r * 0.55, 0.45, pal); if (crack) this.decal('crack', x, y, z, r * 1.35, 3.2, pal); this.debris(x, y + 0.2, z, Math.round(8 + r * 7), 4 + r * 1.6, stones, 0.14 + r * 0.045, 0.6, 1.25); this.smoke(x, y, z, Math.round(3 + r * 2), r * 0.9, 0.35 + r * 0.16, 0.9); }
  update(dt: number) {
    for (const l of this.pool.values()) for (const q of l) {
      if (!q.on) continue; q.t += dt; const u = q.m.material.uniforms; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      if (q.out < 1) { q.out -= dt * 4; if (q.out <= 0) { q.on = q.m.visible = false; continue; } } else if (!q.held && q.t >= q.d) { if ((q.kind === 'beam' && u.uB.value.x < 0.5) || q.kind === 'wall') { q.out = 0.999; } else { q.on = q.m.visible = false; continue; } }
      u.uT.value = q.held ? 0.3 : Math.min(1, (Math.floor(q.t * FPS) + 0.5) / FPS / q.d); u.uL.value = Math.floor(q.t * FPS) / FPS; u.uFade.value = Math.max(0, q.out);
    }
    let n = 0, w = 0; const o = this.o; for (const c of this.chips) {
      c.t += dt; if (c.t > c.d) { this.idle.push(c); continue; } c.vy -= 19 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.f + c.s / 2 && c.vy < 0) { c.y = c.f + c.s / 2; c.vy *= -0.38; c.vx *= 0.55; c.vz *= 0.55; c.va *= 0.4; if (Math.abs(c.vy) < 0.8) c.vy = 0; } c.a += c.va * dt; c.b += c.va * 0.7 * dt;
      o.position.set(c.x, c.y, c.z); o.rotation.set(c.a, c.b, 0); const S = c.s * Math.min(1, (c.d - c.t) * 4); o.scale.set(S, S, S * c.long); o.updateMatrix(); this.rock.setMatrixAt(n, o.matrix); const k = Math.max(0, c.hot - c.t) * 2.4; this.hot.copy(c.c); if (k > 0 && c.glow) { this.hot.r += k * c.glow.r; this.hot.g += k * c.glow.g; this.hot.b += k * c.glow.b; } else if (k > 0) { this.hot.r += k * 1.5; this.hot.g += k * 0.55; this.hot.b += k * 0.12; } this.rock.setColorAt(n, this.hot); n++; this.chips[w++] = c;
    }
    this.chips.length = w; this.rock.count = n; if (n) { this.rock.instanceMatrix.needsUpdate = true; this.rock.instanceColor!.needsUpdate = true; }
  }
  clear() { for (const l of this.pool.values()) for (const q of l) if (q.held) q.end(); }
  /** One of everything, too small to see: the graphics chip gets to know them before the first fight. */
  warm(x: number, y: number, z: number) { const p = PALS.fire, s = 0.08; this.arc(x, y, z, 0, 1, 0, 0.01, 1, s, p); this.crest(x, y, z, 0, 1, 0, 0.01, 1, s, p); this.cut(x, y, z, x, y + 0.01, z, 0.01, s, p); this.lance(x, y, z, 0, 0, 0.01, 0.01, s, p); this.wave(x, y, z, 0, 0.01, 0.01, s, p); this.wall(x, y, z, 0, 0.01, 0.01, s, p); this.blast(x, y, z, 0.01, s, p); this.pillar(x, y, z, 0.01, 0.01, s, p); this.beam(x, y, z, x, y + 0.01, z, 0.01, s, p); this.star(x, y, z, 0.01, s, p); this.smoke(x, y, z, 1, 0, 0.01, s); this.decal('crack', x, y, z, 0.1, s, p); }
}
