// Getting the graphics chip. A browser can refuse it for a moment (it has just been restarted), refuse it to this website (it was
// interrupted here twice), draw without it, or have it switched off. So: ask more than once, look at what was given, and if the chip
// is not there, a card says what is wrong and how to turn it on. A website is not allowed to change that setting itself.
import {crashes,noteCrash,died,mark,decide,watch,CARE,keep,last} from './care.js'
import {START} from './start.js'
const KEY='heron-field-slow',wait=ms=>new Promise(r=>setTimeout(r,ms)),UA=navigator.userAgent,WIN=/Windows/.test(UA),MAC=/Mac/.test(UA)
/* the picture is finished in textures of the game's own, so the canvas itself needs neither see-through nor depth */
export const ASK={alpha:false,depth:false,stencil:false,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false}
const probe=(kind='webgl2')=>{try{const g=document.createElement('canvas').getContext(kind);if(!g||g.isContextLost())return false;g.getExtension('WEBGL_lose_context')?.loseContext();return true}catch{return false}}
// drawing done by the ordinary processor, and the small chips that share the computer's memory
const SOFT=/swiftshader|llvmpipe|softpipe|basic render|software/i,SMALL=/intel(?!.*\barc(\(tm\))? [ab]\d)|\buhd\b|\biris\b|radeon(\(tm\))?( r\d| (rx )?vega \d\d?\b)?( mobile)? graphics|radeon(\(tm\))? \d{3}m\b|\bvega (3|6|7|8|9|10|11)\b|mali|adreno|powervr|videocore/i
const nameOf=gl=>{try{const e=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER))}catch{return''}}
export async function askChip(canvas,say=()=>{}){let why='';const hear=c=>c.addEventListener('webglcontextcreationerror',e=>{why=e.statusMessage||why});hear(canvas)
 /* "default" leaves the choice between two chips to the system: asking for the strong one makes some Windows laptops switch over while the page is open, and the chip is lost in that moment */for(const [ms,powerPreference] of[[0,'default'],[300,'default'],[900,'default'],[1500,'low-power']]){if(ms){say('Waiting for the graphics chip');await wait(ms)}
  let gl=null;try{gl=canvas.getContext('webgl2',{...ASK,powerPreference})}catch(e){why=why||String(e.message)}
  if(gl&&!gl.isContextLost()){const chip=nameOf(gl),soft=SOFT.test(chip);if(soft)await offer(chip);if(died&&crashes()>3)await tired();say('Trying out the graphics chip');const weak=soft||SMALL.test(chip);await decide(gl,weak,chip);watch(gl);mark('loading');return{canvas,gl,chip,soft,weak}}
  if(gl){/* this one is gone for good: go on with a fresh canvas */const c=canvas.cloneNode(false);canvas.replaceWith(c);canvas=c;hear(c)}
  if(/policy|blocked/i.test(why))break}
 help(why);return new Promise(()=>{})}
// ---- the cards
const B=navigator.brave?'Brave':/Edg\//.test(UA)?'Edge':/OPR\//.test(UA)?'Opera':/Firefox\//.test(UA)?'Firefox':/Chrome\//.test(UA)?'Chrome':/Safari\//.test(UA)?'Safari':'',NAME=B||'the browser'
const PAGE={Brave:'brave',Edge:'edge',Opera:'opera',Chrome:'chrome'}[B],SETTINGS=PAGE&&!/Android|iPhone|iPad/.test(UA)?PAGE+'://settings/system':''
const DRIVER=WIN?'Update the graphics driver: Windows Settings, Windows Update, Advanced options, Optional updates. Then restart the computer.':'Install the latest system updates. Then restart the computer.'
const el=(t,c,...x)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...x);return e},button=(text,main,f)=>{const b=el('button','b'+(main?' main':''),text);b.type='button';b.onclick=()=>f(b);return b}
const card=({title,text,steps=[],buttons=[],details,open=false,state=null})=>{document.querySelector('#chip')?.remove();const box=el('div','nochip',el('h1','',title),el('p','',text));box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title)
 if(steps.length)box.append(el('ol','',...steps.map(s=>el('li','',...[].concat(s)))));if(buttons.length)box.append(el('div','go',...buttons));if(state)box.append(state)
 if(details){const t=el('p','lines',details),d=el('details','',el('summary','','Details for whoever helps you'),t);d.open=open;if(navigator.clipboard)d.append(button('Copy details',false,b=>navigator.clipboard.writeText(details).then(()=>{b.textContent='Copied'},()=>getSelection().selectAllChildren(t))));box.append(d)}
 const back=el('div','',box);back.id='chip';document.body.append(back);box.querySelector('.b.main')?.focus({preventScroll:true});return back}
// The way back after the chip was lost, always by hand. A page that starts itself again runs into the browser's block: after two
// interruptions it gives a website no 3D for about two minutes, and a page that reloads itself does not lift that. So the button looks
// first whether the chip can be had, and says how long it still takes if not.
const reload=(go=()=>location.reload())=>{const since=Date.now(),state=el('p','state'),key=MAC?'Command + R':'F5';state.setAttribute('role','status');let free=false,t=0
 const look=()=>{if(free&&state.textContent)return true;if(!free)free=probe();const left=Math.ceil((125e3-(Date.now()-since))/1e3);state.textContent=free?'The graphics chip is ready again.':left>0?`${NAME[0].toUpperCase()+NAME.slice(1)} is keeping 3D off for this page. It lets go in about ${left>90?'two minutes':left>45?'a minute':left+' seconds'}. In a hurry? Press ${key}.`:`Still no 3D. Press ${key}. If that does not help, close ${NAME} completely and open it again.`;state.className='state'+(free?' good':'');if(free)clearInterval(t);return free}
 const b=button('Reload Graphics',true,()=>{if(look()){b.disabled=true;b.textContent='Loading again';go()}});t=setInterval(()=>{if(!document.hidden)look()},3000);setTimeout(look,400);return{button:b,state,stop:()=>{free=true;clearInterval(t)}}}
// how to turn the setting on, with the address of the settings page ready to paste: browsers do not let a page open it
const turnOn=()=>{if(SETTINGS){const code=el('code','',SETTINGS),key=MAC?'Command':'Ctrl',copy=button('Copy the settings address',true,b=>{const ok=()=>{b.textContent=`Copied. Now press ${key} + T, then ${key} + V, then Enter`},no=()=>{getSelection().selectAllChildren(code)};navigator.clipboard?navigator.clipboard.writeText(SETTINGS).then(ok,no):no()}),sw=el('span','sw');sw.setAttribute('aria-hidden','true')
  return{copy,steps:[['Open a new tab and go to ',code],['Turn on “Use graphics acceleration when available” ',sw],[`Press Relaunch, then come back to the game.`]]}}
 if(B==='Firefox')return{steps:['Open Settings, General, and go down to Performance.','Untick “Use recommended performance settings” and tick “Use hardware acceleration when available”.','Close every Firefox window, then open the game again.']}
 return{steps:['Update the browser and the system, or try the newest Chrome or Edge.']}}
// the browser draws, but without the chip: that would be very slow, so ask before the world is loaded
const offer=chip=>{try{if(sessionStorage.getItem(KEY)==='slow')return}catch{}return new Promise(go=>{const t=turnOn(),c=card({title:'Turn on graphics acceleration',text:`${NAME[0].toUpperCase()+NAME.slice(1)} is not using this computer’s graphics chip, so the game would be very slow. Only you can switch it on; a website is not allowed to.`,steps:[...t.steps,'Already on? '+DRIVER],
 buttons:[...(t.copy?[t.copy]:[]),button('Play anyway, slowly',false,()=>{try{sessionStorage.setItem(KEY,'slow')}catch{}c.remove();go()})],details:`${chip} | ${UA}`})})}
export function help(why=''){mark('');const old=!probe()&&probe('webgl'),blocked=/blocked/i.test(why),again=button('Try again',true,()=>location.reload()),details=[last()?'Last time: '+last():'',why||'The browser gave no reason.',`crashes today: ${crashes()}`,UA].filter(Boolean).join('\n');document.querySelector('#load')?.classList.add('stop')
 if(blocked){const r=reload();card({title:'The graphics chip needs a short rest',text:`It was interrupted more than once, so ${NAME} has switched 3D off for this website for about two minutes. Nothing is broken. Wait for it, then press the button; the game starts with a simpler picture.`,steps:keeps(),buttons:[r.button],state:r.state,details,open:true})}
 else if(/policy/i.test(why))card({title:'3D graphics are not allowed here',text:'The settings of this computer do not let the browser use 3D graphics. That is common on school and work computers.',steps:['Ask the person who looks after this computer to allow WebGL.','Or play on another computer.'],buttons:[again],details})
 else if(old)card({title:'The graphics driver is too old',text:'The browser can only offer an older kind of 3D graphics (WebGL 1). The game needs WebGL 2.',steps:[DRIVER,`Update ${NAME} too, or try the newest Chrome or Edge.`],buttons:[again],details})
 else{const t=turnOn();if(t.copy)again.classList.remove('main');card({title:'Turn on graphics acceleration',text:`The game cannot reach this computer’s graphics chip. Most often the setting is switched off in ${NAME}. Only you can switch it on; a website is not allowed to.`,steps:[...t.steps,'Already on? '+DRIVER],buttons:[...(t.copy?[t.copy]:[]),again],details})}}
// what helps when the chip keeps being interrupted
const keeps=()=>['Close other games and heavy programs.',...(WIN?[`Two graphics chips in this laptop? Windows Settings, System, Display, Graphics: add ${NAME} and choose “High performance”. Then restart ${NAME}.`]:[]),DRIVER]
// ---- cut off again and again, for lack of memory most likely: say so instead of starting over for ever
const tired=()=>new Promise(go=>{const c=card({title:'This device keeps stopping the game',text:'It was cut off several times, most likely because the memory ran out. The game will ask for as little as it can.',steps:['Close other tabs and apps first.','If it stops again, a computer with more memory will do better.'],buttons:[button('Try once more',true,()=>{c.remove();go()})],details:`cut off while ${died} | crashes today: ${crashes()} | ${UA}`})})
// ---- the chip was taken away while the page was open. Nothing starts again by itself: the card stays, says in which step it happened, and
// waits for the button
// the browser says when the chip can be had again ("webglcontextrestored"). Everything that was on it is gone, pictures and programs alike,
// so the game is loaded anew: by itself after the first interruption of the day, with a simpler picture; after that only by hand, since two
// interruptions in a row make the browser switch 3D off for minutes
let again=null
export const restored=()=>again?.()
export function interrupted(on,details,part=''){const at=START.over?'':START.at();mark('');keep(details);noteCrash();const n=crashes(),go=()=>{const u=new URL(location.href);if(on)u.searchParams.set('go','on');if(u.href===location.href)location.reload();else location.replace(u)},r=reload(go);if(n<2&&!died)again=()=>{again=null;r.state.textContent='The graphics chip is back. The game goes on by itself in a moment.';r.state.className='state good';r.stop();setTimeout(()=>{r.button.disabled=true;r.button.textContent='Loading again';go()},2500)};document.querySelector('#load')?.classList.add('stop')
 card({title:'The picture was interrupted',text:`The graphics chip stopped, so the game was halted.${on?' Your journey is saved.':''} Press the button to load the graphics again${part?'. The part that stopped it will be drawn in a simpler way this time.':', with a simpler picture.'}`,steps:[...(at?[['It stopped at this step: ',el('code','',at)]]:[]),...(n>1?keeps():[])],buttons:[r.button],state:r.state,details:`${details}\ncrashes today: ${n}\n${UA}`,open:true})}
