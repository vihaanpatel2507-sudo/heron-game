import fs from 'node:fs';import {MeshoptSimplifier as S} from './dl/npm2/meshoptimizer-0.22.0/package/meshopt_simplifier.module.js'
await S.ready;S.useExperimentalFeatures=true
const rd=(n,C)=>{const b=fs.readFileSync(`mid/${n}.raw`);return new C(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
const P=rd('P',Float32Array),N=rd('N',Float32Array),U=rd('U',Float32Array),J=rd('J',Uint8Array),W=rd('W',Uint8Array);let I=rd('T',Uint32Array)
const A=new Float32Array(P.length/3*5);for(let i=0;i<P.length/3;i++)A.set([N[i*3],N[i*3+1],N[i*3+2],U[i*2],U[i*2+1]],i*5)
const want=(+process.argv[2]||330000)*3;const [K,err]=S.simplifyWithAttributes(I,P,3,A,5,[.6,.6,.6,.4,.4],null,want,.02);I=K
const m=new Map,o=[];const X=new Uint32Array(I.length);I.forEach((v,k)=>{let x=m.get(v);if(x===undefined){x=m.size;m.set(v,x);o.push(v)}X[k]=x});const n=o.length,lo=[9,9,9],hi=[-9,-9,-9];for(const v of o)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],P[v*3+c]);hi[c]=Math.max(hi[c],P[v*3+c])}
const p=new Uint16Array(n*4),q=new Int8Array(n*4),u=new Float32Array(n*2),jj=new Uint8Array(n*4),w=new Uint8Array(n*4);o.forEach((v,i)=>{for(let c=0;c<3;c++){p[i*4+c]=Math.round((P[v*3+c]-lo[c])/(hi[c]-lo[c])*65535);q[i*4+c]=Math.round(N[v*3+c]*127)}u[i*2]=U[v*2];u[i*2+1]=U[v*2+1];for(let c=0;c<4;c++){jj[i*4+c]=J[v*4+c];w[i*4+c]=W[v*4+c]}})
const bin=[];let s=0;const put=t=>{const b=Buffer.from(t.buffer,t.byteOffset,t.byteLength),a=s;bin.push(b);s+=b.length;while(s%4){bin.push(Buffer.alloc(1));s++}return a}
const old=JSON.parse(fs.readFileSync('../samurai-field/data/hero.json'));const h={n,t:X.length/3,lo,hi,p:put(p),q:put(q),u:put(u),i:put(X),j:put(jj),w:put(w),nodes:old.nodes,joints:old.joints,ibm:old.ibm}
fs.writeFileSync('../samurai-field/data/hero.bin',Buffer.concat(bin));fs.writeFileSync('../samurai-field/data/hero.json',JSON.stringify(h));console.log(n,h.t,'error',err.toFixed(5),(s/1e6).toFixed(1),'MB')
