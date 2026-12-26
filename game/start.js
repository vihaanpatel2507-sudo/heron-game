// The start of the game, in five steps, each cut into small portions. A graphics chip that gets everything at once stands still for
// seconds; Windows then restarts it, and the browser takes 3D away from the page. So: one picture, one program, one first drawing at a
// time, each in a picture of its own on the screen, and the next only when the chip has finished the last one.
// Every step is numbered and says what it is working on: on the loading page, in the browser's console, and on the card that is shown if
// the chip is lost. Whatever goes wrong, the last line names the step and the very thing.
import {CARE,note,keep} from './care.js'
export const STEPS=['Parsing models','Uploading textures','Compiling shaders','First drawing','Measuring speed']
const ENDS=[0,.58,.72,.88,.98,1]/* where each step ends on the bar */,$=s=>document.querySelector(s),now=()=>performance.now(),sec=ms=>(ms/1e3).toFixed(1)+' s'
export const START={n:0,took:'not ready',item:'',log:[],times:[],worst:0,of:'',
 // where it is right now, in one line
 at:()=>START.n?`[${START.n}/${STEPS.length}] ${STEPS[START.n-1]}${START.item?': '+START.item:''}`:'before the start',
 // everything so far, for the card and the performance display
 text:()=>[...START.log.slice(-8),START.n<=STEPS.length&&!START.over?'> '+START.at():''].filter(Boolean).join('\n')}
let began=0,part=0,shown=''
const write=(s,how='info')=>{START.log.push(s);console[how]('Heron Field '+s)}
const bar=f=>{part=f;const a=ENDS[START.n-1]||0,b=ENDS[START.n]||1,v=a+(b-a)*Math.min(1,Math.max(0,f)),e=$('#bar');if(!e)return;e.style.transform=`scaleX(${v.toFixed(4)})`;const p=Math.floor(v*100)+'%';if(p!==shown)$('#pct').textContent=shown=p}
const show=()=>{const w=$('#what'),i=$('#item');if(w)w.textContent=`[${START.n}/${STEPS.length}] ${STEPS[START.n-1]}`;if(i)i.textContent=START.item}
// begin a step; what the last one did is written down with its time
export const step=n=>{done();START.n=n;START.item='';began=now();part=0;bar(0);show();note(START.at())}
export const done=(more='')=>{if(!START.n||!began)return;const ms=now()-began;START.times[START.n-1]=ms;write(`[${START.n}/${STEPS.length}] ${STEPS[START.n-1]}: done in ${sec(ms)}${more||START.sum?', '+(more||START.sum):''}`);START.sum='';began=0}
// what is being worked on, and how much of the step is behind us (0 to 1)
export const item=(name,f)=>{START.item=name;const s=START.at();note(s);console.debug('Heron Field '+s)/* every single thing, in the console's "Verbose" list */;show();if(f!==undefined)bar(f)}
export const progress=f=>{if(START.n===1)bar(f)}
export const over=()=>{done();START.took=sec(now());START.over=true;START.item='';write(`Ready after ${sec(now())}; longest wait for the graphics chip ${START.worst.toFixed(0)} ms${START.of?' ('+START.of+')':''}`)}
// something could not be loaded or made: the line says in which step, and with what
export const failed=e=>{const s=`${START.at()} FAILED: ${String(e?.message||e).slice(0,240)}`;write(s,'error');keep(s);return s}
// a program the graphics driver would not take is named too, and the driver's own words with it
export const badProgram=(gl,p,vs,fs)=>{const say=[gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].map(s=>(s||'').trim()).filter(Boolean).join(' | ').slice(0,400);write(`${START.at()} PROGRAM REFUSED: ${say||'no reason given'}`,'error')}
// ---- portions. pace() is called after every piece of work. It lets the work go on while the chip keeps up and stays under a screen
// picture's time, and otherwise waits: first for the chip, then for the next picture of the screen, so that the bar can move
const chan=new MessageChannel,line=[];chan.port1.onmessage=()=>line.shift()?.();const soon=f=>{line.push(f);chan.port2.postMessage(0)}/* a hidden page has its clocks slowed down to one beat a second; this is not */
const screen=()=>new Promise(r=>{let d=0;const go=()=>{if(!d){d=1;clearTimeout(t);r()}};const t=setTimeout(go,document.hidden?1:120);if(document.hidden)soon(go);else requestAnimationFrame(go)})
export function makePace(gl,gone=()=>false){let many=1,count=0,from=now();const most=()=>[12,4,2,1][CARE.n]
 // the chip has finished everything it was given
 const rest=(keen=false/* ask without a break: for measuring */)=>new Promise(r=>{if(gone())return r();const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),t=now();gl.flush();const look=()=>{if(!f||gone()||now()-t>8000||gl.clientWaitSync(f,0,0)!==gl.TIMEOUT_EXPIRED){if(f)gl.deleteSync(f);r()}else document.hidden||keen?soon(look):setTimeout(look,1)};soon(look)})
 const pace=async(all=false,weight=1)=>{if(gone())return new Promise(()=>{})/* the chip is gone and the card is up: nothing more is begun */;count+=weight;if(!all&&count<many&&now()-from<10)return 0
  const t=now();await rest();const ms=now()-from,wait=now()-t;if(wait>START.worst){START.worst=wait;START.of=START.at()}many=ms>24?Math.max(1,many>>1):ms<9?Math.min(most(),many*2):many;await screen();count=0;from=now();return ms}
 pace.rest=rest;pace.begin=()=>{count=0;from=now()};return pace}
// ---- pictures: every one is handed to the chip by name, before anything is drawn with it
const label=t=>{const i=t.image||{},n=(t.name||'picture').split('/').pop().replace(/\.\w+$/,'');return`${n} ${i.width||0}x${i.height||0}${i.depth>1?'x'+i.depth:''}`}
// everything a surface looks at: its own pictures, and those its additions ask for
export const picturesOf=(roots,asks,set=new Set)=>{const add=t=>{if(t?.isTexture&&!t.isRenderTargetTexture&&!t.isDepthTexture&&t.version>0&&t.image&&(t.image.data!==null))set.add(t)},seen=new Set,uni=u=>{for(const k in u){const v=u[k]?.value;Array.isArray(v)?v.forEach(add):add(v)}}
 const of=m=>{if(!m||seen.has(m))return;seen.add(m);for(const k in m)add(m[k]);uni(m.uniforms||asks(m))};for(const r of roots)r.traverse(o=>{[].concat(o.material||[]).forEach(of);of(o.customDepthMaterial)});return set}
export async function upload(renderer,set,pace,give=()=>{}){const by=new Map;for(const t of set)by.has(t.source)?by.get(t.source).push(t):by.set(t.source,[t]);let i=0,mb=0;const n=by.size
 for(const L of by.values()){const t=L[0],im=t.image,d=im.depth||1,size=(im.width||1)*(im.height||1)*4*(t.generateMipmaps?1.33:1);item(`${++i} of ${n}, ${label(t)}`,i/n)
  if(t.isDataArrayTexture&&d>1){/* layer by layer: all of them at once are thirty megabytes in one go */const end=t.onUpdate,gl=renderer.getContext();t.onUpdate=null;for(let k=0;k<d;k++){if(k<d-1)gl.generateMipmap=()=>{}/* the smaller copies are made once, after the last layer (three.js would begin a second texture if the setting itself were changed) */;t.addLayerUpdate(k);t.needsUpdate=true;try{renderer.initTexture(t)}finally{delete gl.generateMipmap}await pace(false,Math.max(1,Math.round(size/2.6e6)))}t.onUpdate=end;end?.(t)}
  else{for(const c of L)renderer.initTexture(c);await pace(false,Math.max(1,Math.round(size/2.6e6)))/* a large one counts for several */}
  give();mb+=size*d/1048576}
 START.sum=`${n} pictures, ${mb.toFixed(0)} MB`}
