// The safety net for graphics drivers nobody has tried. If the chip is lost while one certain thing is drawn for the first time, that thing
// is remembered. The next time it is drawn in the plainest way there is, and if even that is too much, it is left out: the game starts, and
// only that one thing looks simpler. A new version of the game tries everything again.
import * as THREE from 'three'
const KEY='heron-field-parts',NOW='heron-field-part',VERSION='7'
const read=()=>{try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');return d.v===VERSION&&d.parts||{}}catch{return{}}},parts=read()
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({v:VERSION,parts}))}catch{}}
export const level=name=>parts[name]||0,count=()=>Object.values(parts).reduce((a,b)=>a+b,0),simpler=()=>Object.entries(parts).map(([n,l])=>n+(l>1?' (left out)':' (plain)')).join(', ')
// what is being drawn for the first time right now
let now=''
export const trying=name=>{now=name;try{name?sessionStorage.setItem(NOW,name):sessionStorage.removeItem(NOW)}catch{}}
// the chip is gone: whose fault was it?
export const blame=()=>{if(!now)return'';const n=now;parts[n]=(parts[n]||0)+1;save();trying('');return n}
try{const s=sessionStorage.getItem(NOW);sessionStorage.removeItem(NOW);if(s){parts[s]=(parts[s]||0)+1;save()}}catch{}/* the whole page was taken away in the middle of it */
addEventListener('pagehide',()=>{try{sessionStorage.removeItem(NOW)}catch{}})
// the name of a thing: that of its surface, and its size where many things have none
export const nameOf=o=>{const g=o.geometry,n=[].concat(o.material)[0]?.name||o.name;return n||`${o.type} ${((g?.index?.count||g?.attributes.position?.count||0)/3)|0}`}
// the plainest surface that still looks like it: colour and picture, ordinary light, nothing of the game's own
const CARRY=/^(openland)$/ /* without the ground there is nothing to stand on */,plain=new Map,simple=m=>{if(!plain.has(m)){const p=new THREE.MeshLambertMaterial({side:m.side,alphaTest:m.alphaTest,vertexColors:m.vertexColors,transparent:m.transparent,opacity:m.opacity});p.map=m.map||null;if(m.color)p.color.copy(m.color);p.name='plain '+(m.name||'thing');plain.set(m,p)}return plain.get(m)}
export const ease=roots=>{if(!Object.keys(parts).length)return;for(const r of[].concat(roots))r.traverse(o=>{if(!(o.isMesh||o.isPoints)||!o.material)return;const n=nameOf(o),l=level(n);if(!l||CARRY.test(n))return;const M=[].concat(o.material);if(l>1||o.isPoints||M.some(m=>m.isShaderMaterial)||/^(wfar|built.*)$/.test(n)&&l>1){o.layers.mask=0;o.castShadow=false;return}o.material=Array.isArray(o.material)?M.map(simple):simple(o.material);o.customDepthMaterial=undefined;o.userData.plain=true})}
