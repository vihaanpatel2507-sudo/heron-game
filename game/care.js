// What this computer can carry. Browsers do not tell how much graphics memory there is, and a phone ends a page that takes too much
// without a word. So: a short test of the chip before anything is loaded, pictures no larger than fit, never much work waiting for the
// chip at once, and a memory of runs that ended badly, so that the next one asks for less.
import {count as eased} from './parts.js'
const KEY='heron-field-chip-7'/* a new version of the game starts without the old one's bad memories */,RUN='heron-field-run',LAST='heron-field-last',GOOD='heron-field-good',DAY=864e5,UA=navigator.userAgent
const read=()=>{try{const l=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(l)?l.filter(t=>Date.now()-t<DAY):[]}catch{return[]}}
export const crashes=()=>read().length,noteCrash=()=>{try{localStorage.setItem(KEY,JSON.stringify([...read(),Date.now()].slice(-6)))}catch{}}
// ---- how far it got, in words: kept, so that the card can still say it after the page has been loaded anew
let far=''
export const note=s=>{far=s;put()},keep=s=>{try{localStorage.setItem(LAST,s.slice(0,900))}catch{}},last=()=>{try{return localStorage.getItem(LAST)||''}catch{return''}}
// ---- the page leaves a mark while it runs and takes it away when it is left in the ordinary way: a mark still there means it was cut off
let stage='';const put=()=>{try{stage&&!document.hidden?sessionStorage.setItem(RUN,stage+(far?', '+far:'')):sessionStorage.removeItem(RUN)}catch{}}
export const died=(()=>{try{const s=sessionStorage.getItem(RUN)||'';sessionStorage.removeItem(RUN);if(s){noteCrash();keep('cut off while '+s)}return s}catch{return''}})(),mark=s=>{stage=s;put()}
// two minutes of play without trouble: from then on this computer is trusted with the full picture
export const wentWell=()=>{try{localStorage.setItem(GOOD,'1')}catch{}},trusted=()=>{try{return localStorage.getItem(GOOD)==='1'}catch{return false}}
document.addEventListener('visibilitychange',put);addEventListener('pageshow',put);addEventListener('pagehide',()=>{try{sessionStorage.removeItem(RUN)}catch{}})
// ---- the test: a little arithmetic on many dots, a few times over. Milliseconds for one full round; a strong chip needs one or two.
// It begins with a small corner, so that a very weak chip is recognised before it is given a round that would take it long
export async function test(gl){const T=[];const next=()=>new Promise(r=>{const c=new MessageChannel;c.port1.onmessage=()=>{c.port1.close();r()};c.port2.postMessage(0)});try{const N=1536,sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;'+s);gl.compileShader(o);return o},p=gl.createProgram(),a=sh(gl.VERTEX_SHADER,'void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}'),b=sh(gl.FRAGMENT_SHADER,'out vec4 c;void main(){vec4 v=fract(gl_FragCoord.xyxy*vec4(.013,.017,.019,.023));for(int i=0;i<96;i++){v=v.yzwx*v+vec4(.11,.23,.31,.17);v=v.zwxy*.5+v*.4;}c=v;}');gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p)
  const t=gl.createTexture(),f=gl.createFramebuffer(),px=new Uint8Array(4),round=n=>{gl.viewport(0,0,n,n);const s=performance.now();gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-s};gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,N,N);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.useProgram(p)
  round(256);await next();const small=Math.min(round(384),round(384))*16
  // the first rounds are for waking the chip up; one that is already known to be slow is not asked any further
  if(small>200)T.push(small);else for(let i=0,all=0;i<14&&all<70;i++){await next();const d=round(N);all+=d;if(i)T.push(d)}
  gl.useProgram(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);gl.deleteFramebuffer(f);gl.deleteTexture(t);gl.deleteProgram(p);gl.deleteShader(a);gl.deleteShader(b)}catch{}return T.length?Math.min(...T):0}
// ---- how careful to be, from 0 (a strong computer) to 3 (it was cut off again and again)
// n above 0 is the safe profile: lighter surfaces (the word LITE in the shaders), one dot for every point of the page, a third of the grass,
// small shadow pictures, no picture larger than 1024 dots. It is what every chip gets that is not known to be strong
export const CARE={n:0,best:2,ms:0,ground:1024,relief:1024,shadow:1024,portion:6e5,dots:1.5,grass:1,why:''}
// Apple's own chips, and cards with a memory of their own. Everything else shares the computer's memory, or did not say what it is
const APPLE=/apple/i,CARD=/geforce|quadro|\brtx\b|\bgtx\b|radeon(\(tm\))? (rx|pro w?)\s?\d{3,4}|\barc(\(tm\))? [ab]\d/i
const PHONE=/Android|iPhone|iPad|iPod|Mobile/i.test(UA)||/Mac/.test(UA)&&navigator.maxTouchPoints>1
export async function decide(gl,weak,chip=''){const hurt=Math.max(0,crashes()-eased())/* an interruption that one certain thing was to blame for is dealt with there, and costs the rest of the picture nothing */,ram=navigator.deviceMemory||8,ms=CARE.ms=await test(gl),slow=ms>8,q=new URLSearchParams(location.search);/* only a known strong chip gets everything, and through Direct3D or an unknown driver not before it has run well for two minutes */const strong=APPLE.test(chip)&&!/Windows/.test(UA),card=CARD.test(chip),first=!strong&&!(card&&trusted());let n=weak||slow||ram<=4||first?1:0;CARE.why=strong?'strong chip':card?first?'graphics card, first time':'graphics card':weak?'shared-memory chip':'unknown chip';if(PHONE||ms>40||ram<=2)n=2;n=Math.min(3,n+hurt)/* every interruption of the last day makes it one step more careful */;if(q.has('care'))n=Math.max(0,Math.min(3,+q.get('care')||0))
 Object.assign(CARE,{n,best:hurt>2?10:hurt>1?8:hurt||weak||slow||PHONE?5:first?3:2,ground:[1024,1024,512,512][n],relief:[1024,512,512,512][n],shadow:[1024,512,512,512][n],portion:[6e5,3e5,1.5e5,8e4][n],dots:n?1:1.5,grass:n?.35:1});images(n);return CARE}
// ---- pictures: only a few are unpacked at the same time, and none is larger than the chip of a small laptop can hold many of. A sky or
// one picture for a whole body may have 2048 dots, everything else 1024, and less than that where memory is short
const LIMIT=[[/_r\.jpg$/,1024,256,256,256],[/hero_|people_/,2048,1024,1024,512],[/horse_d/,2048,1024,1024,512],[/^data\/sky/,2048,2048,1024,1024],[/./,1024,512,512,512]]/* how rough a thing is needs the fewest dots of all */
export const limitOf=name=>LIMIT.find(l=>l[0].test(name))[1+CARE.n]
// Unpacking a picture and making it smaller takes the processor up to a tenth of a second; a helper beside the page does it, so the page
// itself never stands still. Where a browser has no such helpers, or one fails, the page does it as before
const helpers=()=>{let W=[],n=0,rest=0,broken=typeof Worker==='undefined';const jobs=new Map,end=()=>{for(const w of W)w.terminate();W=[]},src=`onmessage=async e=>{const {id,b,o,most}=e.data;try{let im=await createImageBitmap(b,o);const by=most/Math.max(im.width,im.height);if(by<1){const s=await createImageBitmap(im,{...o,imageOrientation:'none',resizeWidth:Math.round(im.width*by),resizeHeight:Math.round(im.height*by),resizeQuality:'high'});im.close();im=s}postMessage({id,im},[im])}catch(x){postMessage({id})}}`
 const start=()=>{const u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));for(let i=0;i<2;i++){const w=new Worker(u);w.onmessage=e=>{const f=jobs.get(e.data.id);jobs.delete(e.data.id);f?.(e.data.im);clearTimeout(rest);if(!jobs.size)rest=setTimeout(end,8000)};w.onerror=()=>{broken=true;for(const f of jobs.values())f();jobs.clear()};W.push(w)}setTimeout(()=>URL.revokeObjectURL(u),2e4)}
 return(b,{name,...o},most)=>new Promise(r=>{if(broken)return r();try{clearTimeout(rest);if(!W.length)start();const id=++n;jobs.set(id,r);W[id%W.length].postMessage({id,b,o,most})}catch{broken=true;r()}})}
const images=n=>{const make=globalThis.createImageBitmap,help=helpers(),most=[8,4,2,1][n],line=[];let busy=0;const turn=()=>busy<most?(busy++,Promise.resolve()):new Promise(r=>line.push(r)),done=()=>{const r=line.shift();r?r():busy--}
 globalThis.createImageBitmap=async(src,...a)=>{await turn();try{const o=typeof a.at(-1)==='object'?a.at(-1):{};if(o.name&&src instanceof Blob){const im=await help(src,o,limitOf(o.name));if(im)return im}const im=await make(src,...a);if(!o.name/* not for the chip: a page of the map, or a sheet that is cut up first */||!(im instanceof ImageBitmap))return im;const w=im.width,h=im.height,by=limitOf(o.name)/Math.max(w,h);if(by>=1)return im
  try{const s=await make(im,{...o,imageOrientation:'none',resizeWidth:Math.round(w*by),resizeHeight:Math.round(h*by),resizeQuality:'high'});im.close();return s}catch{return im}}finally{done()}}}
// ---- once a picture is with the chip, the computer's own copy of it (four hundred megabytes in all) is given back
const sent=new Set;let open=false;const shut=()=>{for(const i of sent)i.close();sent.clear()}
export const watch=gl=>{for(const k of['texImage2D','texSubImage2D']){const f=gl[k];gl[k]=function(...a){const r=f.apply(this,a),s=a[a.length-1];if(s instanceof ImageBitmap){sent.add(s);if(open)setTimeout(shut,2000)}return r}}},tidy=()=>{open=true;shut()},give=shut
// ---- pictures the chip still has to draw. When too many are waiting, the next one waits too, instead of piling up until Windows steps in
export const makeQueue=gl=>{const q=[];return{full(max){while(q.length&&gl.clientWaitSync(q[0],0,0)!==gl.TIMEOUT_EXPIRED)gl.deleteSync(q.shift());return q.length>=max},add(){const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(f)q.push(f);gl.flush()}}}
