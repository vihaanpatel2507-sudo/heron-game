// a row of pieces on the village ground, to look at them
window.STAGE=async(names,{x=275,z=-425,gap=10,cols=6,hour=15.2,size=1}={})=>{const B=G.built;(window.PUT||[]).forEach(B.remove);window.PUT=names.map((n,i)=>B.place(n,x+(i%cols)*gap,z+(i/cols|0)*gap,0,{s:size}));await T.hour(hour)}
window.LOOK=(ex,ey,ez,x,y,z,fov=40)=>{G.cam.shot={eye:G.V(ex,ey,ez),look:G.V(x,y,z),fov};G.cam.lookAt=null;for(let i=0;i<3;i++)G.see(0);G.camera.fov=fov;G.cam.fov=fov;G.see(0)}
window.VIEW=(p,{yaw=.6,pitch=.2,k=2.3,fov=32}={})=>{const R=p.R*k/Math.tan(fov/2*Math.PI/180)*.5,c=p.c;LOOK(c.x+Math.sin(yaw)*Math.cos(pitch)*R,Math.max(p.y+.6,c.y+Math.sin(pitch)*R),c.z+Math.cos(yaw)*Math.cos(pitch)*R,c.x,c.y,c.z,fov)}
window.UP=(x,z,h=70,tilt=.35,yaw=0,fov=50)=>{const y=G.land.height(x,z);LOOK(x+Math.sin(yaw)*h*tilt,y+h,z+Math.cos(yaw)*h*tilt,x,y,z,fov)}
window.EYE=(x,z,h,{d=9,up=2.2,side=0,fov=48,lift=1.4}={})=>{const y=G.land.height(x,z),s=Math.sin(h),c=Math.cos(h);LOOK(x-s*d+c*side,Math.max(G.land.height(x-s*d+c*side,z-c*d-s*side)+.5,y+up),z-c*d-s*side,x,y+lift,z,fov)}
