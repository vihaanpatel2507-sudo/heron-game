// Cloth: position-based dynamics (Verlet points, distance constraints solved in small substeps), wind pressure on each point, collisions with the body.
import * as THREE from 'three'
export class Cloth{
 constructor(nu,nv,at,pinned,{slackU=1,slackV=1,mass=1,drag=.5,bend=.25}={}){this.nu=nu;this.nv=nv;const n=this.n=nu*nv,p=this.p=new Float32Array(n*3),v=new THREE.Vector3;this.free=new Float32Array(n);this.drag=drag/mass
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i;at(i/(nu-1),j/(nv-1),v);p.set([v.x,v.y,v.z],k*3);this.free[k]=pinned(i,j)?0:1}
  this.q=p.slice();this.pin=p.slice();const c=[],add=(a,b,s,w)=>{const d=Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2])*s;c.push(a,b,d,w)}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i;if(i+1<nu)add(k,k+1,slackU,1);if(j+1<nv)add(k,k+nu,slackV,1);if(i+1<nu&&j+1<nv){const s=(slackU+slackV)/2;add(k,k+nu+1,s,.35);add(k+1,k+nu,s,.35)}if(i+2<nu)add(k,k+2,slackU,bend);if(j+2<nv)add(k,k+2*nu,slackV,bend)}
  this.c=c;const g=this.geometry=new THREE.BufferGeometry,uv=new Float32Array(n*2),ix=[];for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){uv.set([i/(nu-1),j/(nv-1)],(j*nu+i)*2);if(i+1<nu&&j+1<nv){const k=j*nu+i;ix.push(k,k+nu,k+1,k+1,k+nu,k+nu+1)}}
  g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(this.N=new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ix);this.normals()}
 normals(){const {nu,nv,p,N}=this;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i,l=(i?k-1:k)*3,r=(i<nu-1?k+1:k)*3,u=(j?k-nu:k)*3,d=(j<nv-1?k+nu:k)*3,ax=p[r]-p[l],ay=p[r+1]-p[l+1],az=p[r+2]-p[l+2],bx=p[u]-p[d],by=p[u+1]-p[d+1],bz=p[u+2]-p[d+2];const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,m=1/(Math.sqrt(x*x+y*y+z*z)||1);N[k*3]=x*m;N[k*3+1]=y*m;N[k*3+2]=z*m}}
 step(dt,wind,hit,sub=8){const {p,q,c,free,N,n,drag}=this,h=dt/sub,h2=h*h,w=this.w||(this.w=new Float64Array(3));
  for(let s=0;s<sub;s++){for(let k=0;k<n;k++){const a=k*3;if(!free[k]){for(let e=0;e<3;e++){q[a+e]=p[a+e];p[a+e]+=(this.pin[a+e]-p[a+e])*.35}continue}
    const vx=(p[a]-q[a])/h,vy=(p[a+1]-q[a+1])/h,vz=(p[a+2]-q[a+2])/h;wind(p,a,w);const rx=w[0]-vx,ry=w[1]-vy,rz=w[2]-vz,f=(rx*N[a]+ry*N[a+1]+rz*N[a+2])*drag,g=drag*.16;q[a]=p[a];q[a+1]=p[a+1];q[a+2]=p[a+2];
    p[a]+=vx*h*.9975+(f*N[a]+rx*g)*h2;p[a+1]+=vy*h*.9975+(f*N[a+1]+ry*g-9.81)*h2;p[a+2]+=vz*h*.9975+(f*N[a+2]+rz*g)*h2}
   for(let e=0;e<c.length;e+=4){const a=c[e]*3,b=c[e+1]*3,fa=free[c[e]],fb=free[c[e+1]],W=fa+fb;if(!W)continue;const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,m=(d-c[e+2])/d*c[e+3]/W;p[a]+=dx*m*fa;p[a+1]+=dy*m*fa;p[a+2]+=dz*m*fa;p[b]-=dx*m*fb;p[b+1]-=dy*m*fb;p[b+2]-=dz*m*fb}
   if(hit)for(let k=0;k<n;k++)if(free[k])hit(p,q,k*3)}
  this.normals();const g=this.geometry;g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true}
}
// Pushes a point out of a capsule and lets it slide with friction.
export function capsule(p,q,k,a,b,r){const ax=a.x,ay=a.y,az=a.z,dx=b.x-ax,dy=b.y-ay,dz=b.z-az,px=p[k]-ax,py=p[k+1]-ay,pz=p[k+2]-az;let t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz+1e-9);t=t<0?0:t>1?1:t;const ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t,d=ex*ex+ey*ey+ez*ez;if(d<r*r&&d>1e-10){const m=r/Math.sqrt(d)-1;p[k]+=ex*m;p[k+1]+=ey*m;p[k+2]+=ez*m;for(let e=0;e<3;e++)q[k+e]+=(p[k+e]-q[k+e])*.35}}
