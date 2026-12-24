// Packs scanned models into one small binary: positions 16-bit, normals 8-bit, simplified where they are dense.
import fs from 'node:fs'; import path from 'node:path'
import {MeshoptSimplifier as S} from './dl/npm2/meshoptimizer-0.22.0/package/meshopt_simplifier.module.js'
await S.ready;S.useExperimentalFeatures=true
const read=f=>{ if(f.endsWith('.glb')){const b=fs.readFileSync(f),n=b.readUInt32LE(12);return [JSON.parse(b.subarray(20,20+n)),[b.subarray(28+n)]]} const j=JSON.parse(fs.readFileSync(f));return [j,j.buffers.map(b=>fs.readFileSync(path.join(path.dirname(f),decodeURIComponent(b.uri))))]}
const T={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},M={5120:127,5121:255,5122:32767,5123:65535}
const acc=(j,B,i)=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],C=T[a.componentType],n=N[a.type],w=C.BYTES_PER_ELEMENT,st=v.byteStride||n*w,b=B[v.buffer],o=b.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),d=new DataView(b.buffer),out=a.normalized||a.componentType===5126?new Float32Array(a.count*n):new C(a.count*n),g={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];for(let k=0;k<a.count;k++)for(let c=0;c<n;c++){const x=d[g](o+k*st+c*w,true);out[k*n+c]=a.normalized?x/M[a.componentType]:x}return out}
const bin=[];let size=0;const put=t=>{const b=Buffer.from(t.buffer,t.byteOffset,t.byteLength),o=size;bin.push(b);size+=b.length;const p=(4-size%4)%4;if(p){bin.push(Buffer.alloc(p));size+=p}return o}
const out={}
const add=(name,P,Nr,U,I,extra)=>{const n=P.length/3,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<n;i++)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],P[i*3+c]);hi[c]=Math.max(hi[c],P[i*3+c])}
 const p=new Uint16Array(n*4),q=new Int8Array(n*4);for(let i=0;i<n;i++)for(let c=0;c<3;c++){p[i*4+c]=Math.round((P[i*3+c]-lo[c])/(hi[c]-lo[c]||1)*65535);q[i*4+c]=Math.round(Nr[i*3+c]*127)}
 const idx=n<65536?new Uint16Array(I):new Uint32Array(I);const r={n,t:I.length/3,lo:lo.map(x=>+x.toFixed(5)),hi:hi.map(x=>+x.toFixed(5)),p:put(p),q:put(q),u:put(new Float32Array(U)),i:put(idx),...extra};(out[name]??=[]).push(r);return r}
const compact=(I,...A)=>{const m=new Map,o=[];const J=new Uint32Array(I.length);I.forEach((v,k)=>{let x=m.get(v);if(x===undefined){x=m.size;m.set(v,x);o.push(v)}J[k]=x});return [J,...A.map(([a,n])=>{const b=new a.constructor(o.length*n);o.forEach((v,k)=>{for(let c=0;c<n;c++)b[k*n+c]=a[v*n+c]});return b})]}
const model=(name,want,mat=0)=>{const [j,B]=read(`dl/models/${name}/${name}.gltf`);j.nodes.forEach(nd=>{if(nd.mesh===undefined)return;for(const pr of j.meshes[nd.mesh].primitives){const s=nd.scale||[1,1,1];let P=acc(j,B,pr.attributes.POSITION),Q=acc(j,B,pr.attributes.NORMAL),U=acc(j,B,pr.attributes.TEXCOORD_0),I=new Uint32Array(acc(j,B,pr.indices));for(let i=0;i<P.length;i++)P[i]*=s[i%3]
  if(want&&I.length/3>want)[I]=S.simplifyWithAttributes(I,P,3,U,2,[.5,.5],null,want*3,.05);[I,P,Q,U]=compact(I,[P,3],[Q,3],[U,2]);const r=add(name,P,Q,U,I,{node:nd.name.replace(name,'').replace(/^_/,''),mat:j.materials[pr.material].name});console.log(name,r.node,r.n,r.t)}})}
model('antique_katana_01');model('boulder_01',30000);model('rock_moss_set_01',6000);model('rock_moss_set_02',5000);model('dandelion_01',2600);model('fern_02');model('periwinkle_plant',3000);model('shrub_sorrel_01');model('dead_tree_trunk',26000);model('tree_stump_01',16000);model('wooden_lantern_01');model('grass_medium_02')
fs.writeFileSync('../samurai-field/data/scans.bin',Buffer.concat(bin));fs.writeFileSync('../samurai-field/data/scans.json',JSON.stringify(out));console.log((size/1e6).toFixed(1),'MB')
// The samurai keeps his skeleton.
bin.length=0;size=0;const [j,B]=read('dl/hero/samurai-rigged.glb'),pr=j.meshes[0].primitives[0],P=acc(j,B,pr.attributes.POSITION),Q=acc(j,B,pr.attributes.NORMAL),U=acc(j,B,pr.attributes.TEXCOORD_0),J=acc(j,B,pr.attributes.JOINTS_0),W=acc(j,B,pr.attributes.WEIGHTS_0),I=new Uint32Array(acc(j,B,pr.indices)),sk=j.skins[0]
const w=new Uint8Array(W.length);for(let i=0;i<W.length;i++)w[i]=Math.round(W[i]*255)
const h=add('hero',P,Q,U,I,{});h.j=put(new Uint8Array(J));h.w=put(w)
const par={};j.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>par[c]=i));const ibm=acc(j,B,sk.inverseBindMatrices)
const nodes=j.nodes.map((n,i)=>({name:n.name,par:par[i]??-1,t:n.translation,r:n.rotation,s:n.scale,m:n.matrix}))
fs.writeFileSync('../samurai-field/data/hero.bin',Buffer.concat(bin));fs.writeFileSync('../samurai-field/data/hero.json',JSON.stringify({...h,nodes,joints:sk.joints,ibm:Array.from(ibm).map(x=>+x.toFixed(6))}));console.log('hero',(size/1e6).toFixed(1),'MB',nodes.filter(n=>!sk.joints.includes(nodes.indexOf(n))))
