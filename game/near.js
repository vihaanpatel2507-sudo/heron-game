// The whole country is not brought in at once: what belongs to one place is fetched when he comes near it, long before it can be seen.
import * as THREE from 'three'
import {tex} from '../js/kit.js'
import {CARE} from './care.js'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// a picture that can already be used in a material but is only fetched when load() is called
export const later=(path,o={})=>{const t=new THREE.Texture;t.colorSpace=o.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.load=async G=>{const w=await tex(path,o);t.copy(w);t.name=path;t.version++;if(G?.ready){/* handed to the chip now, on its own, and not in the moment it is first seen */G.renderer.initTexture(t);await wait(40)}};return t}
// Every part has a name, a way to tell how far away it is, from how near it is wanted (r), from how near it can be seen (seen), and a
// way to load it.
export function makeNear(G){const L=[];let t=0,calm=0,busy=0,all;const whole=new Promise(r=>all=r)
 const go=z=>z.run??=(async()=>{busy++;for(let k=0;;k++)try{await z.load();z.done=true;break}catch(e){console.warn('not here yet:',z.name,e);if(k<8)await wait(1500*(k+1));else{z.run=null;break}}busy--})()
 return{list:L,whole/* kept once every part is here */,add:z=>{L.push(z)},
  // before the first picture: only what can be seen from where the journey begins. The rest comes while he is on his way
  first:()=>Promise.all(L.filter(z=>z.dist()<z.seen).map(go)),
  // after a jump across the map, while the screen is still dark; a very slow line does not hold him there for ever
  here:()=>Promise.race([Promise.all(L.filter(z=>!z.done&&z.dist()<z.seen).map(go)),wait(9000)]),
  step(dt){if(!L.length||(t-=dt)>0)return;t=.4;calm+=.4;let next=null;for(let i=L.length;i--;){const z=L[i];if(z.done){L.splice(i,1);if(!L.length)all();continue}if(z.run)continue;z.d=z.dist();if(z.d<z.r)go(z);else if(!next||z.d<next.d)next=z}
   // a computer with room to spare fetches the rest in quiet moments, nearest first
   if(next&&!busy&&!CARE.n&&calm>12){calm=6;go(next)}}}}
