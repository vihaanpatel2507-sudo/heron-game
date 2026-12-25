// Puts the whole open world into one page that opens with a double-click: no Python, no terminal, no internet.
// Run:  node extras/tools/game/onefile.mjs        (writes "Heron Field.html" next to game.html)
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url'
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'),R=(...p)=>path.join(ROOT,...p),read=p=>fs.readFileSync(R(p),'utf8')
// ---- the program: every file becomes a function that hands out what the others ask of it
const mods=new Map,order=[],wants=new Map,find=(from,s)=>s==='three'?'three/three.module.js':path.posix.normalize(path.posix.join(path.posix.dirname(from),s))
const IMP=/^import\s+(?:(\*\s+as\s+(\w+))|\{([^}]*)\})\s+from\s+'([^']+)';?|^import\s+'([^']+)';?/gm
const add=(p,trail=[])=>{if(trail.includes(p))throw Error('round trip: '+[...trail,p].join(' > '));if(mods.has(p))return;let s=read(p);const deps=[];for(const m of s.matchAll(IMP))deps.push(find(p,m[4]||m[5]));for(const d of deps)add(d,[...trail,p]);mods.set(p,s);order.push(p)}
add('game/main.js')
for(const p of order)for(const m of mods.get(p).matchAll(IMP)){const d=find(p,m[4]||m[5]);if(!wants.has(d))wants.set(d,new Set);if(m[1])wants.get(d).add('*');else if(m[3])for(const n of m[3].split(',').map(x=>x.trim()).filter(Boolean))wants.get(d).add(n.split(/\s+as\s+/)[0])}
const id=p=>JSON.stringify(p),names=new Map
let js='const $SHELF={};\n'
for(const p of order){let s=mods.get(p),out=[];const have=new Set;s=s.replace(/^export\s*\{([^}]*)\};?/gm,(m,l)=>{for(const n of l.split(',').map(x=>x.trim()).filter(Boolean)){const [a,b]=n.split(/\s+as\s+/);out.push([b||a,a]);have.add(b||a)}return''})
 s=s.replace(IMP,(m,star,as,list,from,bare)=>{const d=find(p,from||bare);if(bare)return'';if(star)return`const ${as}=$SHELF[${id(d)}];`;return`const {${list.split(',').map(x=>x.trim()).filter(Boolean).map(n=>n.replace(/\s+as\s+/,':')).join(',')}}=$SHELF[${id(d)}];`})
 s=s.replace(/^export\s+(?=(?:async\s+)?function|const|let|class)/gm,'');for(const n of wants.get(p)||[])if(n!=='*'&&!have.has(n))out.push([n,n]);if(/^(import|export)\s/m.test(s))throw Error('left over in '+p)
 js+=p==='game/main.js'?`// ---- ${p}\n${s}\n`:`// ---- ${p}\n$SHELF[${id(p)}]=await(async()=>{${s}\nreturn{${out.map(([a,b])=>a===b&&p.startsWith('three')?a:`get ${a}(){return ${b}}`).join(',')}}})();\n`}
js=js.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--')
// ---- the pictures, shapes and movements: everything the program names, and nothing else
const used=new Set,text=[...mods].filter(([p])=>!p.startsWith('three')).map(([,s])=>s).join('\n'),walk=d=>fs.readdirSync(R(d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]),all=walk('data'),list=process.argv.includes('--list')?JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--list')+1],'utf8')).filter(f=>f.startsWith('data/')):null
const keepList=path.join(path.dirname(fileURLToPath(import.meta.url)),'onefile.json');if(list)fs.writeFileSync(keepList,JSON.stringify([...new Set(list)].sort(),null,1));for(const f of JSON.parse(fs.readFileSync(keepList,'utf8'))){if(!fs.existsSync(R(f)))throw Error('missing '+f);used.add(f)}
for(const m of text.matchAll(/data\/[\w./-]+\.(?:json|bin|gz|jpg|png)/g))if(fs.existsSync(R(m[0]))&&!used.has(m[0]))console.log('note: named but not in the list:',m[0])
let bytes=0,files='';for(const f of used){let b=fs.readFileSync(R(f)),z='';bytes+=b.length;if(/\.(bin|json)$/.test(f)){const g=zlib.gzipSync(b,{level:9});if(g.length<b.length*.93){b=g;z=' data-z'}}files+=`<script type="text/plain" data-f="${f}"${z}>${b.toString('base64')}</script>\n`}
// ---- the page itself
const FETCH=`// The files of the world are in this page. Whatever the program asks for is taken from here instead of from the network.
{const shelf=new Map;for(const e of document.querySelectorAll('script[data-f]'))shelf.set(e.dataset.f,e);const old=globalThis.fetch?.bind(globalThis),bytes=Uint8Array.fromBase64?t=>Uint8Array.fromBase64(t):t=>{const s=atob(t),n=s.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=s.charCodeAt(i);return u}
 globalThis.fetch=async(p,...a)=>{const e=shelf.get(p);if(!e)return old(p,...a);await new Promise(r=>setTimeout(r));let b=bytes(e.textContent);if(e.hasAttribute('data-z'))b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());return new Response(b)}
 globalThis.emptyShelf=()=>{for(const e of shelf.values())e.remove();shelf.clear()}}
`
let html=read('game.html');const cut=(a,b)=>{if(!html.includes(a))throw Error('page: '+a);html=html.replace(a,()=>b)}
cut('<link rel="stylesheet" href="game/game.css">','<style>\n'+read('game/game.css')+'</style>');html=html.replace(/<script type="importmap">.*?<\/script>\n?/s,'')
const i=js.indexOf('// ---- game/compat.js'),j=js.indexOf('// ----',i+10);js=js.slice(0,j)+FETCH+js.slice(j)
cut('<script type="module" src="game/main.js"></script>',files+'<script type="module">\n'+js+'\nif(G.warm)Promise.all([G.warm,G.near.whole]).then(emptyShelf)/* a careful start fetches skies and places again and again, so it keeps the shelf */\n</script>')
fs.writeFileSync(R('Heron Field.html'),html);console.log(order.length,'program files,',used.size,'data files,',(bytes/1e6).toFixed(1),'MB of world in a page of',(Buffer.byteLength(html)/1e6).toFixed(1),'MB')
