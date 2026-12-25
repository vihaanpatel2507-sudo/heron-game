// Ready-made human movements, mixed joint by joint. Used by the samurai and by everyone in the village.
import * as THREE from 'three'
import {raw,json,clamp} from '../js/kit.js'
let info,buf
export async function loadMoves(){if(!info)[info,buf]=await Promise.all([json('data/game/moves.json'),raw('data/game/moves.bin')]);return info}
export const lengthOf=n=>info.clips[n].d,loops=n=>!!info.clips[n].loop
const cache={};const clip=n=>cache[n]??=(()=>{const c=info.clips[n];if(!c)throw Error('no movement '+n);const k=info.joints.length;return{f:c.f,q:new Int16Array(buf,c.r,(c.f+1)*k*4),p:new Float32Array(buf,c.p,(c.f+1)*3),loop:c.loop}})()
// The work for all joints of one movement, on bare numbers and always with the same kinds of lists, so that the browser can make it fast.
const ALL=new Float32Array(256).fill(1),blend=(a,q,o,m,n,t,s,mask)=>{for(let k=0;k<n;k++){const w=mask[k];if(w===0)continue;const e=k*4,x=q[o+e]+(q[m+e]-q[o+e])*t,y=q[o+e+1]+(q[m+e+1]-q[o+e+1])*t,z=q[o+e+2]+(q[m+e+2]-q[o+e+2])*t,v=q[o+e+3]+(q[m+e+3]-q[o+e+3])*t;let g=s*w;if(a[e]*x+a[e+1]*y+a[e+2]*z+a[e+3]*v<0)g=-g;a[e]+=x*g;a[e+1]+=y*g;a[e+2]+=z*g;a[e+3]+=v*g}}
export class Motion{
 constructor(nodes,hips,hipsAt){this.nodes=nodes;this.hips=hips;this.at=hipsAt;const n=this.n=nodes.length;this.a=new Float32Array(n*4);this.p=new THREE.Vector3;this.w=0}
 clear(){this.a.fill(0);this.p.set(0,0,0);this.w=0;return this}
 // u runs 0 to 1 through the movement; mask, if given, is a weight for every joint
 add(name,u,w,mask){if(w<=.0005)return this;const c=clip(name),f=(c.loop?u-Math.floor(u):clamp(u,0,1))*c.f,i=Math.min(c.f-1,f|0),t=f-i,n=this.n,a=this.a,q=c.q,o=i*n*4,m=o+n*4;blend(a,q,o,m,n,t,w/32767,mask||ALL);
  const h=mask?w*(this.hm??1)*0:w;if(h){const p=c.p,b=i*3;this.p.x+=(p[b]+(p[b+3]-p[b])*t)*h;this.p.y+=(p[b+1]+(p[b+4]-p[b+1])*t)*h;this.p.z+=(p[b+2]+(p[b+5]-p[b+2])*t)*h;this.w+=h}return this}
 // the pose the joints hold right now, mixed in
 now(w,mask){if(w<=.0005)return this;const a=this.a;this.nodes.forEach((b,k)=>{const q=b.quaternion,e=k*4;let g=w*(mask?mask[k]:1);if(a[e]*q.x+a[e+1]*q.y+a[e+2]*q.z+a[e+3]*q.w<0)g=-g;a[e]+=q.x*g;a[e+1]+=q.y*g;a[e+2]+=q.z*g;a[e+3]+=q.w*g});if(!mask){const h=this.hips.position,o=this.at;this.p.x+=(h.x-o.x)*.01*w;this.p.y+=(h.y-o.y)*.01*w;this.p.z+=(h.z-o.z)*.01*w;this.w+=w}return this}
 apply(){const a=this.a,N=this.nodes;for(let k=0;k<N.length;k++){const e=k*4,x=a[e],y=a[e+1],z=a[e+2],v=a[e+3],m=Math.sqrt(x*x+y*y+z*z+v*v);if(m>1e-6)N[k].quaternion.set(x/m,y/m,z/m,v/m)}const w=this.w||1,o=this.at;this.hips.position.set(o.x+this.p.x/w*100,o.y+this.p.y/w*100,o.z+this.p.z/w*100)}
 mask(re){return Float32Array.from(this.nodes,b=>re.test(b.name)?1:0)}
}
// How far each gait carries a person, and where in the clip the left foot is furthest forward.
export const GAITS=[['walk',1.18,0],['jog',4.7,0],['sprint',7.5,.85]]
// Mixes walk, jog and sprint for a speed and says how fast to run through them.
export function gaitFor(v){const G=GAITS;if(v<=G[0][1])return[[0,1]];for(let i=0;i<2;i++)if(v<=G[i+1][1]){const f=(v-G[i][1])/(G[i+1][1]-G[i][1]);return[[i,1-f],[i+1,f]]}return[[2,1]]}
export function stride(v){const m=gaitFor(v);let s=0,d=0;for(const [i,w] of m){s+=GAITS[i][1]*w;d+=info.clips[GAITS[i][0]].d*w}return clamp(v/s,.35,1.35)/d}
export const walkMix=(m,v,ph,w)=>{for(const [i,k] of gaitFor(v))m.add(GAITS[i][0],ph+GAITS[i][2],w*k)}
