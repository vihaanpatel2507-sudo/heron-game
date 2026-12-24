const near=(x,z)=>Math.hypot(G.me.x-x,G.me.z-z);
window.MISC=async()=>{const R={},me=G.me,S=()=>G.S;G.settings.weather='clear';
 // crane pickup
 const cr=G.sites.spots.find(s=>s.kind==='crane');T.to(cr.x+1.2,cr.z,-Math.PI/2);await T.play(.6,1/30);R.crane=document.querySelector('#prompt')?.textContent;T.tap('use');await T.play(6,1/30);R.craneDone=!!S().done[cr.id];
 // flowers
 const v=G.sites.by.field5;T.to(v.x,v.z,0);await T.play(1,1/30);const q0=S().pick.v;for(let i=0;i<3;i++){R.fl=document.querySelector('#prompt')?.textContent;T.tap('use');await T.play(3,1/30)}R.picked=S().pick.v-q0;
 // haiku
 const h=G.sites.spots.find(s=>s.kind==='haiku');T.to(h.x,h.z,h.face??0);if(h.y)me.to(h.x,h.z,h.face??0,h.y);await T.play(1,1/30);R.hk=document.querySelector('#prompt')?.textContent;T.tap('use');let n=0;const lines=[];for(let k=0;k<700&&(G.inScene||k<20);k++){await T.play(.1,1/30,1);if(G.ui.talking()){lines.push([...document.querySelectorAll('#talk .picks button')].length);await T.pick(0)}const b=document.querySelector('#haiku button, .haikupick button');if(b&&k%10===0){b.click();n++}if(k%25===24)T.tap('use')}R.haiku=[Object.keys(S().haiku||{}).length,lines.length,n];
 // travel
 const p=G.travel(-560,230,0);await T.play(2.5,1/30);await until(()=>false,1);await p;R.travel=[near(-560,230)|0,Math.hypot(G.steed.x-me.x,G.steed.z-me.z)|0];
 // horse from afar
 G.steed.to(me.x+400,me.z,0);G.steed.call();await until(()=>Math.hypot(G.steed.x-me.x,G.steed.z-me.z)<6,20);R.call=+Math.hypot(G.steed.x-me.x,G.steed.z-me.z).toFixed(1);
 R.err=window.ERR;return R};
window.LOOKS=async n=>{const me=G.me;G.settings.weather='clear';G.settings.clock='still';G.st.rain=0;const hr=G.guides.heron;const v=(d,up,yaw,fov=42)=>{const y=me.h+yaw;LOOK(me.x+Math.sin(y)*d,me.y+up,me.z+Math.cos(y)*d,me.x,me.y+1.1,me.z,fov)};const cape=(c,yaw=2.6)=>async()=>{G.S.cape=c;G.S.hat='';G.wear();v(3.2,1.7,yaw);return c};const sad=id=>async()=>{G.steed.saddle(id);const s=G.steed,h=s.h??1.2;LOOK(s.x+Math.sin(h+1.4)*2.9,s.y+2.0,s.z+Math.cos(h+1.4)*2.9,s.x,s.y+1.15,s.z,44);return id};
 await T.hour(15.6);T.to(20,-60,Math.PI);await T.play(.5,1/30);
 return T.sheet(n,[cape('persimmon'),cape('red'),cape('lantern'),cape('gold'),async()=>{G.steed.to(23,-60,1.2);await T.play(.3,1/30);return sad('black')()},sad('white'),sad('green'),async()=>{G.S.cape='ash';G.S.hat='kasa';G.wear();v(1.6,1.75,.5);return'straw hat'},
 async()=>{G.S.hat='';G.wear();G.st.rain=1;G.st.wantRain=1;G.settings.weather='rain';me.to(284,-428,2.4);await G.light(true);await T.play(3,1/30);v(4,1.9,2.6,50);return'rain in the village'},async()=>{T.to(20,-60,Math.PI);await T.play(1,1/30);v(5,2.2,2.8,50);return'rain at home'},async()=>{G.st.rain=0;G.st.wantRain=0;G.settings.weather='clear';await T.hour(13);G.me.to(255,-356,2.9);await T.play(.5,1/30);LOOK(247.6,G.land.height(247,-350)+1.6,-350.5,251,G.land.height(250,-353),-354,45);return'stones'},async()=>{await T.hour(20.5);me.to(250,-352,2.9);await T.play(1,1/30);v(5,2.2,Math.PI,55);return'street at night'}],{cols:4,w:620,h:440})};
window.BIRD=async n=>{await T.hour(15);T.to(20,-60,Math.PI);const hr=G.guides.heron;hr.lead({x:900,z:-700});await T.play(4,1/30);const at=(dx,dy,dz)=>{const b=G.guides.bird.position;LOOK(b.x+dx,b.y+dy,b.z+dz,b.x,b.y,b.z,38);return hr.state+' '+(b.y-G.land.height(b.x,b.z)).toFixed(1)};return T.sheet(n,[()=>at(2.4,.4,-2),async()=>{await T.play(.2,1/60);return at(2.4,.4,-2)},async()=>{await T.play(.2,1/60);return at(-2.2,1.8,2)},async()=>{await T.play(.2,1/60);return at(0,-.6,3)}],{cols:4,w:560,h:420})};
