// The world in squares of 64 metres. Only the squares around the player are at work: nine close ones (3 x 3) in full detail and a belt of
// forty around them (7 x 7 in all, a good two hundred metres to every side) in the simple version. A square that comes into reach waits in
// a line and is brought in piece by piece, one square in a picture at the most and never more than a thousandth of a second or two of work; one that falls behind is put away.
//
// Three sorts of things use the squares: what is built (built.js), what grows (plants.js), and things that stand alone and are taken out
// of the scene while he is far away (boats, banners, villagers ...). The ground and the far forests have squares of their own.
import * as THREE from 'three'
export const SIZE=64,NEAR=1,FAR=3
const at=v=>Math.floor(v/SIZE)
export function makeChunks(){const map=new Map,line=[],jobs=[],makers=[],things=[];let ci=1e9,cj=1e9,version=0,waking=null,after=null
 const get=(i,j)=>{const k=i+','+j;let c=map.get(k);if(!c)map.set(k,c={i,j,tier:0,ready:false,pieces:[],plants:null});return c}
 const C={get x(){return ci},get z(){return cj},active:[],get version(){return version},get near(){return C.active.reduce((n,c)=>n+(c.tier===2&&c.ready),0)},get mid(){return C.active.reduce((n,c)=>n+(c.tier===1&&c.ready),0)},get waiting(){return line.length+(jobs.length?1:0)},things,get awake(){return things.reduce((n,t)=>n+t.on,0)},
  of:(x,z)=>get(at(x),at(z)),
  // what has to be made for a square before it can be shown: each gives a list of small jobs
  maker:f=>{makers.push(f)},
  // he has come to another place: which squares are at work now?
  move(x,z){const i=at(x),j=at(z);if(i===ci&&j===cj)return false;ci=i;cj=j;for(const c of C.active)c.tier=0;const old=C.active;C.active=[];for(let b=-FAR;b<=FAR;b++)for(let a=-FAR;a<=FAR;a++){const c=get(i+a,j+b);c.d=Math.max(Math.abs(a),Math.abs(b));c.tier=c.d<=NEAR?2:1;C.active.push(c)}
   for(const c of old)if(!c.tier){c.ready=false;c.plants=null;if(!c.pieces.length)map.delete(c.i+','+c.j)}
   line.length=0;for(const c of C.active)if(!c.ready&&c!==C.now)line.push(c);line.sort((a,b)=>a.d-b.d);version++;return true},
  // the next small jobs of one square. With "all" the nine close ones are finished at once: at the start, and behind the dark screen of a journey
  step(all){let n=0;const t0=performance.now();for(;;){if(!jobs.length){if(C.now){if(C.now.tier)C.now.ready=true;C.now=null;version++;if(!line.length)after?.();if(!all)return n/* never more than one square in one picture */}if(!line.length||all&&line[0].d>NEAR)return n;C.now=line.shift();for(const m of makers)jobs.push(...m(C.now));continue}if(!C.now?.tier){jobs.length=0;C.now=null;continue}jobs.shift()();n++;if(!all&&performance.now()-t0>1.2)return n}},
  onCalm:f=>{after=f},
  // ---- things that stand alone. o: the objects; where: a function that says where they are; r: how large they are
  thing(o,where,r=0,name=''){const t={o:[].concat(o),where,r,name,on:true,made:true};things.push(t);return t},
  far:(t,x,z)=>{const p=t.where();return Math.hypot(p.x-x,p.z-z)-t.r},
  // before the start: whatever is out of reach leaves the scene, and has never been drawn
  rest(scene,x,z,within=FAR*SIZE+40){C.scene=scene;let n=0;for(const t of things)if(C.far(t,x,z)>within){t.on=t.made=false;t.up=t.o.map(o=>o.parent===scene?scene:null);t.o.forEach((o,i)=>t.up[i]&&o.removeFromParent());n++}return n},
  // and during the game: the nearest one that is wanted is made ready in the background and joins in after that, one at a time
  tend(x,z,make){if(waking)return;let best=null,bd=FAR*SIZE+40;for(const t of things){const d=C.far(t,x,z);if(t.on){if(d>FAR*SIZE+140){t.on=false;t.up=t.o.map(o=>o.parent===C.scene?C.scene:null);t.o.forEach((o,i)=>t.up[i]&&o.removeFromParent())}}else if(d<bd){bd=d;best=t}}if(best)C.wake(best,make)},
  async wake(t,make){waking=t;try{const shown=t.made?null:await make(t);t.made=true;if(!t.on){t.on=true;t.o.forEach((o,i)=>{if(!o.parent)t.up[i]?.add(o)});shown?.()}}catch(e){t.made=true;t.skip=true;console.error(e)}finally{waking=null}},
  // after a jump: everything within reach of the new place, before the screen gets light again
  async here(x,z,make){while(waking)await new Promise(r=>setTimeout(r,10));C.move(x,z);C.step(true);for(const t of things)if(!t.on&&C.far(t,x,z)<FAR*SIZE)await C.wake(t,make)}}
 return C}
