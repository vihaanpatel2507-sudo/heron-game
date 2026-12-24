// Everything that stops a body or can be stood on, kept in squares of eight metres.
// Shapes: a circle {x,z,r,y0,y1} or a turned box {x,z,hx,hz,a,y0,y1}. A box may have top(u,v): the height of its floor at that spot.
import {clamp} from '../js/kit.js'
export function makeSolids(land,extra=[]){
 const C=8,grid=new Map,key=(i,j)=>i*100003+j,all=[]
 const add=s=>{s.y0??=-1e4;s.y1??=1e4;if(s.hx){s.c=Math.cos(s.a||0);s.s=Math.sin(s.a||0);s.R=Math.hypot(s.hx,s.hz)}else s.R=s.r;for(let i=Math.floor((s.x-s.R-1)/C);i<=Math.floor((s.x+s.R+1)/C);i++)for(let j=Math.floor((s.z-s.R-1)/C);j<=Math.floor((s.z+s.R+1)/C);j++){const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}all.push(s);return s}
 const at=(x,z)=>grid.get(key(Math.floor(x/C),Math.floor(z/C)))||none,none=[]
 const topOf=(s,x,z)=>{if(!s.top)return s.y1;const dx=x-s.x,dz=z-s.z;return s.top(dx*s.c-dz*s.s,dx*s.s+dz*s.c)}
 const over=(s,x,z,m=0)=>{const dx=x-s.x,dz=z-s.z;if(!s.hx)return dx*dx+dz*dz<(s.r+m)**2;return Math.abs(dx*s.c-dz*s.s)<s.hx+m&&Math.abs(dx*s.s+dz*s.c)<s.hz+m}
 // the floor under a point: the land, or the highest thing not more than a step above the feet
 const floor=(x,z,y,step=.5)=>{let h=land.height(x,z),on=null;for(const s of at(x,z)){if(s.ghost||s.wall||!over(s,x,z))continue;const t=topOf(s,x,z);if(t>h&&t<=y+step){h=t;on=s}}const one=s=>{if(s.wall||!s.top||!over(s,x,z))return;const t=topOf(s,x,z);if(t>h&&t<=y+step){h=t;on=s}};for(const e of extra)e(x,z,0,one);return{h,on}}
 // push a circle out of whatever it overlaps between knee and head; returns what was touched
 const out={x:0,z:0,hit:null,nx:0,nz:0},push=(x,z,r,y,tall=1.7,step=.5)=>{out.hit=null;for(let it=0;it<3;it++){let moved=false;const one=s=>{if(s.ghost||s.y0>y+tall||s.y1<=y+.05)return;if(!s.wall&&topOf(s,x,z)<=y+step)return;const dx=x-s.x,dz=z-s.z;if(!s.hx){const d=Math.hypot(dx,dz),m=s.r+r-d;if(m>1e-4){const k=d>1e-4?1/d:0;out.nx=k?dx*k:1;out.nz=dz*k;x+=out.nx*m;z+=out.nz*m;out.hit=s;moved=true}}else{const u=dx*s.c-dz*s.s,v=dx*s.s+dz*s.c,qu=clamp(u,-s.hx,s.hx),qv=clamp(v,-s.hz,s.hz);let nu=u-qu,nv=v-qv,d=Math.hypot(nu,nv),m;if(d>r)return;if(d>1e-4){m=r-d;nu/=d;nv/=d}else{const eu=s.hx-Math.abs(u),ev=s.hz-Math.abs(v);if(eu<ev){nu=Math.sign(u)||1;nv=0;m=eu+r}else{nu=0;nv=Math.sign(v)||1;m=ev+r}}out.nx=nu*s.c+nv*s.s;out.nz=-nu*s.s+nv*s.c;x+=out.nx*m;z+=out.nz*m;out.hit=s;moved=true}};for(const s of at(x,z))one(s);for(const e of extra)e(x,z,r,one);if(!moved)break}out.x=x;out.z=z;return out}
 // how far a line of sight reaches before something solid
 const ray=(o,d,L,r=.18)=>{for(let t=.5;t<L;t+=.22){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;if(y<land.height(x,z)+r)return t-.2;for(const s of at(x,z)){if(s.thin||s.ghost||y<s.y0||y>(s.top?topOf(s,x,z):s.y1)+r)continue;if(over(s,x,z,r))return t-.2}}return L}
 return{extra,add,floor,push,ray,at,over,topOf,all,remove(s){for(const l of grid.values()){const i=l.indexOf(s);if(i>=0)l.splice(i,1)}}}
}
