// His journeys: finds a way through the field to each stop, runs it, and takes up the pose that belongs there.
import * as THREE from 'three'
import {clamp,mix,smooth} from './kit.js'
import {pathX} from './grass.js'
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)

// A map of half-metre squares: what is in the way, how far the nearest of it is, and how steep the ground is.
export function makeMap(land,solid){
 const CELL=.5,HALF=84,N=HALF*2/CELL,top=new Float32Array(N*N),wall=new Float32Array(N*N),away=new Float32Array(N*N).fill(99),steep=new Float32Array(N*N),v=V()
 const col=x=>clamp(Math.floor((x+HALF)/CELL),0,N-1),cell=(x,z)=>col(z)*N+col(x),at=i=>[(i%N+.5)*CELL-HALF,((i/N|0)+.5)*CELL-HALF]
 const ground=(x,z)=>{const n=land.near,S=512,B=land.nearSize,u=clamp((x/B+.5)*S-.5,0,S-2),w=clamp((z/B+.5)*S-.5,0,S-2),i=u|0,j=w|0,f=u-i,g=w-j;return mix(mix(n[j*S+i],n[j*S+i+1],f),mix(n[j*S+S+i],n[j*S+S+i+1],f),g)}
 // wall: what hides him from the camera. Stems and poles are too thin to matter.
 const raise=(x,z,h,thin)=>{if(Math.abs(x)<HALF&&Math.abs(z)<HALF){const c=cell(x,z);if(h>top[c])top[c]=h;if(!thin&&h>wall[c])wall[c]=h}}
 for(const s of solid){
  if(s.mesh){s.mesh.updateMatrixWorld(true);const p=s.mesh.geometry.attributes.position;for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(s.mesh.matrixWorld);const h=v.y-ground(v.x,v.z);if(h>.12)raise(v.x,v.z,h)}}
  else for(let x=s.x-s.r;x<=s.x+s.r+.01;x+=Math.min(.4,s.r))for(let z=s.z-s.r;z<=s.z+s.r+.01;z+=Math.min(.4,s.r))if(Math.hypot(x-s.x,z-s.z)<=s.r*1.05)raise(x,z,s.h,s.thin||s.r<.2)
 }
 const P=land.POND;for(let i=0;i<N*N;i++){const [x,z]=at(i),h=ground(x,z);if(top[i]>.12||(Math.hypot((x-P.x)*.72,z-P.z)<P.r+7&&h<P.y+.05))away[i]=0;steep[i]=Math.hypot(ground(x+.5,z)-ground(x-.5,z),ground(x,z+.5)-ground(x,z-.5))}
 // distance to the nearest obstacle, swept forward and back
 const D=CELL,E=CELL*1.4142;for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const c=j*N+i;away[c]=Math.min(away[c],away[c-1]+D,away[c-N]+D,away[c-N-1]+E,away[c-N+1]+E)}for(let j=N-2;j>0;j--)for(let i=N-2;i>0;i--){const c=j*N+i;away[c]=Math.min(away[c],away[c+1]+D,away[c+N]+D,away[c+N+1]+E,away[c+N-1]+E)}
 const space=(x,z)=>away[cell(x,z)]
 // A* over the squares. Open ground and the worn path are cheap, squeezing past things and steep banks are not.
 const cost=new Float32Array(N*N),from=new Int32Array(N*N),HEAP=[];const route=(ax,az,bx,bz)=>{
  const a=cell(ax,az),b=cell(bx,bz),guess=i=>Math.hypot((i%N)-(b%N),(i/N|0)-(b/N|0))*CELL*.8;cost.fill(1e9);from.fill(-1);cost[a]=0;HEAP.length=0
  const put=(f,i)=>{let k=HEAP.push([f,i])-1;while(k){const p=k-1>>1;if(HEAP[p][0]<=f)break;[HEAP[p],HEAP[k]]=[HEAP[k],HEAP[p]];k=p}},take=()=>{const r=HEAP[0],l=HEAP.pop();if(HEAP.length){HEAP[0]=l;let k=0;for(;;){let c=k*2+1;if(c>=HEAP.length)break;if(c+1<HEAP.length&&HEAP[c+1][0]<HEAP[c][0])c++;if(HEAP[c][0]>=HEAP[k][0])break;[HEAP[c],HEAP[k]]=[HEAP[k],HEAP[c]];k=c}}return r}
  put(guess(a),a);while(HEAP.length){const [f,i]=take();if(i===b)break;if(f>cost[i]+guess(i)+1e-3)continue;const x=i%N,z=i/N|0;for(let dz=-1;dz<2;dz++)for(let dx=-1;dx<2;dx++){if(!dx&&!dz)continue;const X=x+dx,Z=z+dz;if(X<1||Z<1||X>N-2||Z>N-2)continue;const c=Z*N+X,s=away[c],[wx,wz]=at(c),ends=Math.min(Math.hypot(wx-ax,wz-az),Math.hypot(wx-bx,wz-bz));if(s<.5&&ends>1.1)continue;const track=Math.abs(wx-pathX(wz))<.7&&wz<12&&wz>-30?.8:1,g=cost[i]+CELL*Math.hypot(dx,dz)*track*(1+1.6*smooth(1.8,.5,s)+(s<.5?6:0)+1.5*smooth(.25,.8,steep[c]));if(g<cost[c]){cost[c]=g;from[c]=i;put(g+guess(c),c)}}}
  if(from[b]<0&&a!==b)return null;const cells=[];for(let i=b;i>=0;i=from[i])cells.push(at(i));cells.reverse();cells[0]=[ax,az];if(cells.length<2)cells.push([bx,bz]);cells[cells.length-1]=[bx,bz]
  // round the corners, never into anything
  for(let k=0;k<60;k++)for(let i=1;i<cells.length-1;i++){const l=cells[i-1],r=cells[i+1],c=cells[i],x=mix(c[0],(l[0]+r[0])/2,.6),z=mix(c[1],(l[1]+r[1])/2,.6);if(space(x,z)>=Math.min(.8,space(c[0],c[1])))cells[i]=[x,z]}
  return makeLine(cells)}
 // how far a line of sight stays clear of tall things, from a to b
 const clearTo=(a,b)=>{const l=a.distanceTo(b),n=Math.ceil(l/.3);for(let i=3;i<=n;i++){v.copy(b).sub(a).multiplyScalar(i/n).add(a);const h=wall[cell(v.x,v.z)];if(h>.5&&h>v.y-ground(v.x,v.z)-.05)return l*(i-2)/n}return l}
 return {route,space,clearTo,ground,top,away,N,CELL,HALF}
}
// A polyline that can be asked for the point and the direction at any distance along it.
function makeLine(p){const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const length=s.at(-1);let k=0;const at=d=>{d=clamp(d,0,length);while(k&&s[k]>d)k--;while(k<p.length-2&&s[k+1]<d)k++;const f=(d-s[k])/Math.max(1e-6,s[k+1]-s[k]);return[mix(p[k][0],p[k+1][0],f),mix(p[k][1],p[k+1][1],f)]};return{length,at,points:p,heading(d){const a=at(d-.5),b=at(d+.5);return Math.atan2(b[0]-a[0],b[1]-a[1])}}}

export const CRUISE=6.2
export function makeJourney({hero,land,map,stops,start='home'}){
 const root=hero.root,gait=hero.gait;root.rotation.order='YXZ'
 const me={stop:start,goal:start,phase:'stay',speed:0,turn:0,heading:0,remain:0,line:null,sword:false,x:0,z:0,y:0},faceAt=n=>wrap(Math.PI+stops[n].yaw+stops[n].face)
 let along=0
 const settle=(dt)=>{root.position.set(me.x,me.y-.02,me.z);root.rotation.set(0,me.heading,-clamp(me.turn*me.speed*.012,-.16,.16));root.updateMatrixWorld(true)}
 const ease=(v,to,step)=>v<to?Math.min(to,v+step):Math.max(to,v-step)
 // Straight there, already in the pose.
 const jump=n=>{const s=stops[n];Object.assign(me,{stop:n,goal:n,phase:'stay',speed:0,turn:0,line:null,remain:0,x:s.at[0],z:s.at[1],y:land.height(...s.at),heading:faceAt(n),sword:s.pose==='sword'});gait.on=0;gait.kneel=s.pose==='kneel'?1:0;hero.stance=me.sword?1:0;settle()}
 const go=n=>{if(!stops[n]||n===me.goal)return false;me.goal=n;me.sword=false;if(me.phase==='run')plan();else me.phase='rise';return true}
 const plan=()=>{const s=stops[me.goal];me.line=map.route(me.x,me.z,...s.at);if(!me.line){jump(me.goal);return}along=0;me.phase='run';me.remain=me.line.length}
 const step=dt=>{const s=stops[me.phase==='stay'?me.stop:me.goal];let on=0,kneel=0,rate=1.1,reach=.25
  if(me.phase==='rise'&&gait.kneel<=.25&&hero.stance<=.02)plan()
  if(me.phase==='run'){
   const L=me.line,want=L.heading(along+.5+me.speed*.10),err=wrap(want-me.heading);me.turn=ease(me.turn,clamp(err*6.5,-5.2,5.2),dt*40);me.heading=wrap(me.heading+me.turn*dt)
   const top=Math.min(CRUISE,Math.sqrt(2*4.2*Math.max(0,me.remain)+.09))*clamp(1.25*Math.cos(err)+.05,.06,1);me.speed=ease(me.speed,top,dt*(me.speed<top?5.5:9));along+=me.speed*dt;me.remain=Math.max(0,L.length-along);[me.x,me.z]=L.at(along)
   const f=me.speed/CRUISE;on=Math.max(smooth(.02,.42,f),.45*smooth(.15,1,Math.abs(err)));rate=mix(1.12,1.74,smooth(0,1,f));reach=mix(.22,1.1,f)
   if(me.remain<.05){me.phase='turn';me.speed=0}
  }else if(me.phase==='turn'){const err=wrap(faceAt(me.goal)-me.heading);me.turn=ease(me.turn,clamp(err*4.2,-3.1,3.1),dt*16);me.heading=wrap(me.heading+me.turn*dt);on=.5*smooth(.06,.7,Math.abs(err));if(Math.abs(err)<.02&&gait.on<.03){me.phase='stay';me.stop=me.goal;me.turn=0;me.sword=s.pose==='sword'}
  }else{me.turn=0;if(me.phase==='stay')kneel=s.pose==='kneel'&&!me.sword&&hero.stance<.02?1:0;if(hero.want!==(me.sword&&gait.kneel<.05?1:0))hero.draw()}
  gait.on=ease(gait.on,on,dt*(on>gait.on?4.5:3.2));gait.kneel=ease(gait.kneel,kneel,dt/(kneel?1.15:.85));gait.rate=rate;gait.reach=reach
  const h=land.height(me.x,me.z);me.y+=(h-me.y)*Math.min(1,dt*(me.phase==='run'?16:30));settle()}
 jump(start)
 return {me,go,jump,step,faceAt,sword(){if(me.phase!=='stay')return null;me.sword=!me.sword;return me.sword}}
}
