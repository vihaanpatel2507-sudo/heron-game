// Every kind of surface is a small program, and the browser has to translate it for the graphics chip before it can be used. On Windows
// that takes far longer than anywhere else, and a program that is used before it is ready holds up all drawing in the browser; after some
// seconds of that the browser gives up on the chip and the game is over. So here: programs that say the same thing are made only once,
// a few are in the works at a time, and nothing is drawn before its program is ready.
import * as THREE from 'three'
import {note} from './care.js'
const nap=ms=>new Promise(r=>setTimeout(r,ms)),LIB={MeshStandardMaterial:'physical',MeshPhysicalMaterial:'physical',MeshLambertMaterial:'lambert',MeshPhongMaterial:'phong',MeshBasicMaterial:'basic',PointsMaterial:'points',MeshDepthMaterial:'depth',MeshToonMaterial:'toon',MeshMatcapMaterial:'matcap',LineBasicMaterial:'basic'}
const sum=t=>{let a=0x811c9dc5,b=5381;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b,33)+c|0}return(a>>>0).toString(36)+(b>>>0).toString(36)+t.length.toString(36)}
// how it went, for the card that is shown when the chip is lost
export const BUILD={done:0,all:0,worst:0,of:'',ms:0,text:()=>`programs ${BUILD.done} of ${BUILD.all} in ${(BUILD.ms/1e3).toFixed(1)} s, slowest ${(BUILD.worst/1e3).toFixed(1)} s ${BUILD.of}`}
export function makeBuild(renderer,{gone=()=>false,tell=()=>{},most=/Windows/.test(navigator.userAgent)?3:8}={}){const props=renderer.properties,named=new WeakSet
 const programs=m=>[...(props.get(m).programs?.values()||[])],ready=m=>programs(m).every(p=>p.isReady())
 // two materials whose programs read the same get the same name, whoever made them
 const share=m=>{const id=LIB[m.type];if(!id||named.has(m))return;named.add(m);let k='';m.customProgramCacheKey=()=>{if(!k){const s={uniforms:{},vertexShader:THREE.ShaderLib[id].vertexShader,fragmentShader:THREE.ShaderLib[id].fragmentShader};m.onBeforeCompile(s,renderer);k=sum(s.vertexShader+'\n//\n'+s.fragmentShader)}return k}}
 const works=new Map,look=()=>{for(const [m,t] of works)if(ready(m)){works.delete(m);BUILD.done++;const d=performance.now()-t;if(d>BUILD.worst){BUILD.worst=d;BUILD.of=m.name||m.type}}},down=async n=>{for(look();works.size>n&&!gone();look())await nap(6)}
 const list=roots=>{const L=new Map;for(const r of roots)r.traverse(o=>{if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite)||!o.material)return;for(const m of[].concat(o.material)){share(m);L.has(m)?L.get(m).push(o):L.set(m,[o])}});return L}
 // all the surfaces of these things, as they will be drawn into this picture
 const ahead=async(roots,camera,scene,target=null)=>{const t0=performance.now(),L=list([].concat(roots));BUILD.all+=L.size;for(const [m,os] of L){if(gone())return;const was=renderer.getRenderTarget();renderer.setRenderTarget(target);const one=f=>os.forEach(f);renderer.compile({traverse:one,traverseVisible(){}},camera,scene);renderer.setRenderTarget(was);works.set(m,performance.now());note(BUILD.text());tell(BUILD.done,BUILD.all);await down(most-1)}await down(0);BUILD.ms+=performance.now()-t0;note(BUILD.text())}
 // a rehearsal: everything f would draw is only prepared, in the very same way, and waited for. After that f can be called in earnest
 const rehearse=async f=>{const t0=performance.now(),draw=renderer.render;renderer.render=(s,c)=>{if(gone())return;for(const m of renderer.compile(s,c))if(!ready(m)&&!works.has(m)){works.set(m,performance.now());BUILD.all++}};try{await f()}finally{renderer.render=draw}note(BUILD.text());await down(0);BUILD.ms+=performance.now()-t0}
 return{ahead,rehearse,share}}
