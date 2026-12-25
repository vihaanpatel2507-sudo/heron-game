// Getting the graphics chip. A browser can refuse it for a moment (it has just been restarted), refuse it to this website (it was
// interrupted here twice), draw without it, or have it switched off. So: ask more than once, look at what was given, and if the chip
// is not there, a card says what is wrong and how to turn it on. A website is not allowed to change that setting itself.
import {crashes,noteCrash,died,mark,decide,watch,CARE,keep,last} from './care.js'
const KEY='heron-field-slow',wait=ms=>new Promise(r=>setTimeout(r,ms)),UA=navigator.userAgent,WIN=/Windows/.test(UA),MAC=/Mac/.test(UA)
/* the picture is finished in textures of the game's own, so the canvas itself needs neither see-through nor depth */
const ASK={alpha:false,depth:false,stencil:false,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false}
const probe=(kind='webgl2')=>{try{const g=document.createElement('canvas').getContext(kind);if(!g||g.isContextLost())return false;g.getExtension('WEBGL_lose_context')?.loseContext();return true}catch{return false}}
// drawing done by the ordinary processor, and the small chips that share the computer's memory
const SOFT=/swiftshader|llvmpipe|softpipe|basic render|software/i,SMALL=/intel(?!.*\barc\b)|radeon(\(tm\))? (vega \d+ )?graphics|mali|adreno|powervr|videocore/i
const nameOf=gl=>{try{const e=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER))}catch{return''}}
export async function askChip(canvas,say=()=>{}){let why='';const hear=c=>c.addEventListener('webglcontextcreationerror',e=>{why=e.statusMessage||why});hear(canvas)
 for(const [ms,powerPreference] of[[0,'high-performance'],[300,'default'],[700,'default'],[1500,'low-power']]){if(ms){say('Waiting for the graphics chip');await wait(ms)}
  let gl=null;try{gl=canvas.getContext('webgl2',{...ASK,powerPreference})}catch(e){why=why||String(e.message)}
  if(gl&&!gl.isContextLost()){const chip=nameOf(gl),soft=SOFT.test(chip);if(soft)await offer(chip);if(died&&crashes()>3)await tired();say('Trying out the graphics chip');const weak=soft||SMALL.test(chip);decide(gl,weak);watch(gl);mark('loading');return{canvas,gl,chip,soft,weak}}
  if(gl){/* this one is gone for good: go on with a fresh canvas */const c=canvas.cloneNode(false);canvas.replaceWith(c);canvas=c;hear(c)}
  if(/policy|blocked/i.test(why))break}
 help(why);return new Promise(()=>{})}
// ---- the cards
const B=navigator.brave?'Brave':/Edg\//.test(UA)?'Edge':/OPR\//.test(UA)?'Opera':/Firefox\//.test(UA)?'Firefox':/Chrome\//.test(UA)?'Chrome':/Safari\//.test(UA)?'Safari':'',NAME=B||'the browser'
const PAGE={Brave:'brave',Edge:'edge',Opera:'opera',Chrome:'chrome'}[B],SETTINGS=PAGE&&!/Android|iPhone|iPad/.test(UA)?PAGE+'://settings/system':''
const DRIVER=WIN?'Update the graphics driver: Windows Settings, Windows Update, Advanced options, Optional updates. Then restart the computer.':'Install the latest system updates. Then restart the computer.'
const el=(t,c,...x)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...x);return e},button=(text,main,f)=>{const b=el('button','b'+(main?' main':''),text);b.type='button';b.onclick=()=>f(b);return b}
const card=({title,text,steps=[],buttons=[],details})=>{document.querySelector('#chip')?.remove();const box=el('div','nochip',el('h1','',title),el('p','',text));box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title)
 if(steps.length)box.append(el('ol','',...steps.map(s=>el('li','',...[].concat(s)))));if(buttons.length)box.append(el('div','go',...buttons));if(details)box.append(el('details','',el('summary','','Details for whoever helps you'),el('p','',details)))
 const back=el('div','',box);back.id='chip';document.body.append(back);box.querySelector('.b.main')?.focus({preventScroll:true});return back}
// how to turn the setting on, with the address of the settings page ready to paste: browsers do not let a page open it
const turnOn=()=>{if(SETTINGS){const code=el('code','',SETTINGS),key=MAC?'Command':'Ctrl',copy=button('Copy the settings address',true,b=>{const ok=()=>{b.textContent=`Copied. Now press ${key} + T, then ${key} + V, then Enter`},no=()=>{getSelection().selectAllChildren(code)};navigator.clipboard?navigator.clipboard.writeText(SETTINGS).then(ok,no):no()}),sw=el('span','sw');sw.setAttribute('aria-hidden','true')
  return{copy,steps:[['Open a new tab and go to ',code],['Turn on “Use graphics acceleration when available” ',sw],[`Press Relaunch, then come back to the game.`]]}}
 if(B==='Firefox')return{steps:['Open Settings, General, and go down to Performance.','Untick “Use recommended performance settings” and tick “Use hardware acceleration when available”.','Close every Firefox window, then open the game again.']}
 return{steps:['Update the browser and the system, or try the newest Chrome or Edge.']}}
// the browser draws, but without the chip: that would be very slow, so ask before the world is loaded
const offer=chip=>{try{if(sessionStorage.getItem(KEY)==='slow')return}catch{}return new Promise(go=>{const t=turnOn(),c=card({title:'Turn on graphics acceleration',text:`${NAME[0].toUpperCase()+NAME.slice(1)} is not using this computer’s graphics chip, so the game would be very slow. Only you can switch it on; a website is not allowed to.`,steps:[...t.steps,'Already on? '+DRIVER],
 buttons:[...(t.copy?[t.copy]:[]),button('Play anyway, slowly',false,()=>{try{sessionStorage.setItem(KEY,'slow')}catch{}c.remove();go()})],details:`${chip} | ${UA}`})})}
export function help(why=''){mark('');const old=!probe()&&probe('webgl'),blocked=/blocked/i.test(why),again=button('Try again',true,()=>location.reload()),details=`${why||'The browser gave no reason.'} | crashes today: ${crashes()}${last()?' | last time: '+last():''} | ${UA}`;document.querySelector('#load')?.classList.add('stop')
 // a page that reloads itself does not lift a block; the browser's own button does, and so do two minutes of waiting
 if(blocked)card({title:'The graphics chip needs a short rest',text:`It was interrupted more than once, so ${NAME} has paused 3D on this website for about two minutes. Leave this page open and the game comes back by itself, with a simpler picture.`,steps:[`In a hurry? Press ${MAC?'Command + R':'F5'}, or the browser’s own reload button.`,...keeps()],details})
 else if(/policy/i.test(why))card({title:'3D graphics are not allowed here',text:'The settings of this computer do not let the browser use 3D graphics. That is common on school and work computers.',steps:['Ask the person who looks after this computer to allow WebGL.','Or play on another computer.'],buttons:[again],details})
 else if(old)card({title:'The graphics driver is too old',text:'The browser can only offer an older kind of 3D graphics (WebGL 1). The game needs WebGL 2.',steps:[DRIVER,`Update ${NAME} too, or try the newest Chrome or Edge.`],buttons:[again],details})
 else{const t=turnOn();if(t.copy)again.classList.remove('main');card({title:'Turn on graphics acceleration',text:`The game cannot reach this computer’s graphics chip. Most often the setting is switched off in ${NAME}. Only you can switch it on; a website is not allowed to.`,steps:[...t.steps,'Already on? '+DRIVER],buttons:[...(t.copy?[t.copy]:[]),again],details})}
 // when the chip comes back by itself, so does the game
 if(!probe()){const watch=setInterval(()=>{if(!document.hidden&&probe()){clearInterval(watch);location.reload()}},4000)}}
// what helps when the chip keeps being interrupted
const keeps=()=>['Close other games and heavy programs.',...(WIN?[`Two graphics chips in this laptop? Windows Settings, System, Display, Graphics: add ${NAME} and choose “High performance”. Then restart ${NAME}.`]:[]),DRIVER]
// ---- cut off again and again, for lack of memory most likely: say so instead of starting over for ever
const tired=()=>new Promise(go=>{const c=card({title:'This device keeps stopping the game',text:'It was cut off several times, most likely because the memory ran out. The game will ask for as little as it can.',steps:['Close other tabs and apps first.','If it stops again, a computer with more memory will do better.'],buttons:[button('Try once more',true,()=>{c.remove();go()})],details:`cut off while ${died} | crashes today: ${crashes()} | ${UA}`})})
// ---- the chip was taken away while the game was running
export function interrupted(on,details){mark('');keep(details);noteCrash();const n=crashes();const go=()=>{const u=new URL(location.href);if(on)u.searchParams.set('go','on');if(u.href===location.href)location.reload();else location.replace(u)};if(n<2)setTimeout(go,3000)/* the first time it goes on by itself */;card({title:'The picture was interrupted',text:`The graphics chip stopped for a moment.${on?' Your journey is saved.':''} The game goes on ${n<2?'by itself in a moment, ':''}with a simpler picture.`,steps:n>1?keeps():[],buttons:[button(on?'Go on':'Try again',true,go)],details:`${details} | crashes today: ${n} | ${UA}`})}
