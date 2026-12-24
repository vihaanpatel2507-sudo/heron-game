// drives the game by hand and saves what it draws
window.T={async load(){for(let i=0;i<400&&!(window.G&&G.ready);i++)await new Promise(r=>setTimeout(r,100));return !!(window.G&&G.ready)},
 to(x,z,h=Math.PI,yaw){G.me.to(x,z,h);G.cam.yaw=yaw??h+Math.PI;G.cam.rest=0;G.cam.near=9;G.see(0);G.land.visit(x,z);while(G.plants.step(),0);for(let i=0;i<14;i++)G.plants.step()},
 keys:new Set,run(sec,keys=[],dt=1/60){const I=G.input;for(const k of keys)dispatchEvent(new KeyboardEvent('keydown',{code:k}));for(let t=0;t<sec;t+=dt)G.frame(dt);for(const k of keys)dispatchEvent(new KeyboardEvent('keyup',{code:k}))},
 async shot(name,q=.86){G.frame(1/60);const c=G.renderer.domElement,w=c.width,h=c.height;const b=await new Promise(r=>c.toBlob(r,'image/jpeg',q));await fetch('/_shot?name='+name+'.jpg',{method:'POST',body:b});return `${name} ${w}x${h}`},
 async hour(h){G.st.hour=h;G.settings.clock='still';await G.light(true);G.frame(1/60)},
 info(){const i=G.renderer.info;return{calls:i.render.calls,tris:i.render.triangles,geo:i.memory.geometries,tex:i.memory.textures,prog:i.programs.length}},
 async cost(n=30){const g=G.renderer.getContext(),px=new Uint8Array(4);const sync=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);G.frame(1/60);sync();let a=performance.now();let js=0;for(let i=0;i<n;i++){const b=performance.now();G.frame(1/60);js+=performance.now()-b}sync();return{ms:+((performance.now()-a)/n).toFixed(2),js:+(js/n).toFixed(2),...this.info()}}}
// several moments on one sheet: each step is a function that sets the moment up
T.sheet=async(name,steps,{cols=3,w=620,h=465,crop=1}={})=>{const c=document.createElement('canvas'),k=c.getContext('2d');c.width=cols*w;c.height=Math.ceil(steps.length/cols)*h;k.font='16px sans-serif';for(let i=0;i<steps.length;i++){const r=await steps[i]();G.frame(1/600);const s=G.renderer.domElement,W=s.width*crop,H=s.height*crop,x=(i%cols)*w,y=(i/cols|0)*h,f=Math.min(W/w,H/h),sw=w*f,sh=h*f;k.drawImage(s,(s.width-sw)/2,(s.height-sh)/2,sw,sh,x,y,w,h);k.fillStyle='#fff';k.fillText(i+(typeof r==='string'?' '+r:''),x+8,y+20)}const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));await fetch('/_shot?name='+name+'.jpg',{method:'POST',body:b});return name+' '+c.width+'x'+c.height}
T.down=k=>dispatchEvent(new KeyboardEvent('keydown',{code:k}));T.up=k=>dispatchEvent(new KeyboardEvent('keyup',{code:k}));T.go=(s,dt=1/60)=>{for(let t=0;t<s-1e-6;t+=dt)G.frame(dt)};T.side=(a=1.45,p=.06,d=3.2)=>{G.cam.yaw=G.me.h+a;G.cam.pitch=p;G.cam.want=G.cam.dist=d;G.cam.rest=0;G.cam.near=9;G.see(0)}
// lets scenes with waiting in them run on
T.play=async(s,dt=1/60,every=2)=>{let i=0;for(let t=0;t<s-1e-6;t+=dt){G.frame(dt);if(i++%every===0)await T.tick()}}
T.tap=k=>{G.input.press(k)}
T.pick=async(i=0)=>{const b=[...document.querySelectorAll('#talk .picks button')][i];b?.click();await new Promise(r=>setTimeout(r,20));return b?.textContent}

// a short pause that a hidden page does not slow down
T.tick=()=>new Promise(r=>{const c=new MessageChannel;c.port1.onmessage=()=>{c.port1.close();r()};c.port2.postMessage(0)})
