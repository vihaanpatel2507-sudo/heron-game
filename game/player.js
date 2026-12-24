// The samurai under the player's hands: running, jumping, climbing, swimming, sitting and small actions.
// Ready-made movements carry the body; feet are then set on the real slope and his left hand kept on the scabbard.
import * as THREE from 'three'
import {clamp,mix,smooth} from '../js/kit.js'
import {Motion,walkMix,stride,lengthOf,loops} from './moves.js'
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2
export const wrap=a=>a-TAU*Math.round(a/TAU)
export function makePlayer({hero,land,solids,input}){
 const K=hero.kit,{bone,root}=hero,M=new Motion(K.nodes,bone.Hips,K.hipsAt),ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
 const me={x:0,y:0,z:0,yv:0,vx:0,vz:0,vy:0,h:0,speed:0,mode:'ground',ph:0,run:false,walk:false,air:0,hard:0,depth:0,water:0,act:null,ride:null,sit:null,on:null,grade:0,step:null,event:()=>{},busy:false,lean:0,carry:null}
 const W={idle:1,move:0,air:0,swim:0,act:0,ride:0,land:0},RA=M.mask(/^Right(Shoulder|Arm|ForeArm|Hand)/),UP=M.mask(/^(Left|Right)(Shoulder|Arm|ForeArm|Hand)|Spine|neck|Head/),LN=K.nodes.filter(n=>/^Left(Shoulder|Arm|ForeArm|Hand)/.test(n.name)),LQ=LN.map(()=>new THREE.Quaternion),GR=[0,0],t1=V(),t2=V(),t3=V()
 const X=V(1),Y=V(0,1),Z=V(0,0,1);let clock=0
 // ---- pose
 const near=dt=>{const m=me.mode,t=W;const g={idle:0,move:0,air:0,swim:0,act:0,ride:0};if(m==='act')g.act=1;else if(m==='ride')g.ride=1;else if(m==='air')g.air=1;else if(m==='swim')g.swim=1;else{g.move=smooth(.15,.9,me.speed);g.idle=1-g.move}const k=m==='air'?16:m==='act'?9:m==='swim'?6:8;let s=0;for(const n in g){t[n]=dt?ease(t[n],g[n],k,dt):g[n];if(t[n]<.002)t[n]=0;s+=t[n]}for(const n in g)t[n]/=s}
 me.pose=(tm,dt=0)=>{clock+=dt;near(dt);const st=hero.stance,busy=st>0&&st<1;M.clear();if(W.idle>0||busy){K.stand(tm);if(W.idle>0)M.now(W.idle);if(busy&&W.idle<1)M.now(7*(1-W.idle),RA)}
  if(W.move>0)walkMix(M,Math.max(.7,me.speed),me.ph,W.move)
  if(W.air>0){const u=.24+me.air*.95;M.add('leap',Math.min(u,1),W.air*(1-smooth(.8,1.1,u)));M.add('air',me.air/2.5,W.air*smooth(.8,1.1,u))}
  if(W.swim>0){const f=smooth(.25,1.1,me.speed);M.add('swim',me.ph,W.swim*f);M.add('tread',clock/3.33,W.swim*(1-f))}
  if(W.ride>0)M.add('ride',clock/1.667,W.ride)
  if(me.act||W.act>0){const a=me.act||me.lastAct;if(a?.fn){if(W.act>.003){a.fn(K,tm,a.t);M.now(W.act)}}else if(a){M.add(a.clip,a.t/a.d,Math.max(W.act,.001));if(a.from&&a.mix<1)M.add(a.from,a.fu,W.act*(1-a.mix)*3)}}
  if(me.hard>0){const u=1-me.hard;M.add('land',.20+u*.55,.9*Math.sin(Math.min(1,me.hard*1.6)*1.5708)*me.hardK)}
  if(me.carry)M.add(me.carry,me.carry==='carry'?me.ph:clock/2.5,5,UP)
  M.apply();K.settle();if(me.mode==='ride'||W.ride>.3)return me.seat?.(tm,dt)
  // lean into a turn and forward up a slope
  if(W.move>.1){K.turn('Hips',Z,-me.lean*W.move);K.turn('Spine02',X,clamp(me.grade,-.4,.6)*.28*W.move)}
  const feet=(W.idle+W.move)*(1-.45*smooth(1.5,5,me.speed));if(feet>.03&&me.mode!=='air'){const sn=Math.sin(me.h),cs=Math.cos(me.h),F=[];let low=0;for(const [i,s] of[[0,'Left'],[1,'Right']]){const f=K.pos(s+'Foot',V()),t=K.pos(s+'ToeBase',V()),wx=me.x+f.x*cs+f.z*sn,wz=me.z-f.x*sn+f.z*cs,tx=me.x+t.x*cs+t.z*sn,tz=me.z-t.x*sn+t.z*cs,a=clamp(solids.floor(wx,wz,me.y,.45).h-me.y,-.42,.42),b=clamp(solids.floor(tx,tz,me.y,.45).h-me.y,-.5,.5);GR[i]=dt?ease(GR[i],a,16,dt):a;F.push([s,f,t,GR[i],b-a]);low=Math.min(low,GR[i])}
   low*=feet;bone.Hips.position.y+=low*100;K.settle();for(const [s,f,t,d,sl] of F){const a=K.pos(s+'UpLeg',t1),e=K.pos(s+'Leg',t2),h=K.pos(s+'Foot',t3),pole=e.clone().addScaledVector(a,-.5).addScaledVector(h,-.5).add(V(0,0,.05)),toe=t.clone().sub(f);toe.y+=clamp(sl,-.12,.12)*feet;f.y+=d*feet;K.leg(s,f,pole.normalize(),toe.normalize())}}
  const rest=(W.move*(1-smooth(5.2,6.8,me.speed))+0)*(me.carry?0:1);if(rest>.02){LN.forEach((n,i)=>LQ[i].copy(n.quaternion));K.hipNow.copy(K.inv).multiply(bone.Hips.matrixWorld).multiply(K.hipsInv);K.reach('Left',K.onHip(V(.262,1.005,.115)),V(.75,-.1,-.75));K.orient('Left',V(-.42,-.36,.62),V(-.30,.55,.62));K.grip('Left',.62,.5);LN.forEach((n,i)=>{const q=n.quaternion.clone();n.quaternion.copy(LQ[i]).slerp(q,rest)});bone.LeftShoulder.updateMatrixWorld(true)}
  if(W.idle<1){const l=hero.look,k=1-W.idle;if(me.mode!=='act'){K.turn('neck',Y,clamp(l.yaw,-.8,.8)*.35*k);K.turn('Head',Y,clamp(l.yaw,-.8,.8)*.5*k);K.turn('Head',X,l.pitch*.5*k)}
   // the drawn sword stays in his fist, trailing behind him when he runs
   const out=st>.36&&me.mode!=='swim';K.drawn.value=st>.36?1:0;K.hand.visible=out;if(out){K.grip('Right',1.02,.9);const m=K.pos('RightHandMiddle1',V()),i=K.pos('RightHandIndex2',V()),p=K.pos('RightHandPinky2',V()),h=K.pos('RightHand',V()),r=smooth(1,5,me.speed),bl=V(mix(-.42,-.30,r),mix(-.50,-.22,r),mix(.72,-.85,r)).normalize(),c=m.add(i).add(p).multiplyScalar(1/3),ax=i.clone().sub(p).normalize().negate().lerp(bl,.55).normalize();K.hand.quaternion.setFromUnitVectors(Y,ax);K.hand.position.copy(c).addScaledVector(ax,.105)}}}
 hero.pose=me.pose
 // ---- small actions
 me.play=(clip,o={})=>{const own=typeof clip==='function',L=own?o.d||1:lengthOf(clip),a={clip,fn:own?clip:null,t:(o.from||0)*L,d:L,rate:o.rate||1,loop:o.loop??(!own&&loops(clip)),to:o.to??1,done:o.done,lock:!!o.lock,hold:!!o.hold,mix:1,mark:o.mark,at:o.at??.5,fired:false};if(me.act&&!me.act.fn&&!own){a.from=me.act.clip;a.fu=me.act.t/me.act.d;a.mix=0}me.act=me.lastAct=a;me.mode='act';me.speed=me.vx=me.vz=0;return a}
 me.go=(x,z,h,done,max)=>{me.auto={x,z,h,done,max,t:0}}
 me.stop=()=>{if(me.mode==='act'){me.lastAct=me.act;me.act=null;me.mode='ground'}}
 const acting=dt=>{const a=me.act;if(!a)return;a.mix=Math.min(1,a.mix+dt*5);a.t+=dt*a.rate;if(a.mark&&!a.fired&&a.t>=a.d*a.at){a.fired=true;a.mark()}if(a.t>=a.d*a.to){if(a.loop)a.t-=a.d;else if(a.hold)a.t=a.d*a.to;else{me.stop();a.done?.()}}}
 // up onto a ledge between knee and head height
 const ledge=()=>{const s=Math.sin(me.h),c=Math.cos(me.h);for(const r of[.55,.8]){const px=me.x+s*r,pz=me.z+c*r,f=solids.floor(px,pz,me.y,1.75);if(f.on&&f.h-me.y>.55){const hi=solids.floor(me.x+s*1.3,me.z+c*1.3,f.h,.4).h;return{h:f.h,ok:hi>f.h-.6}}}return null}
 const climb=l=>{const x=me.x,z=me.z,y=me.y,s=Math.sin(me.h),c=Math.cos(me.h),up=l.h-y;const a=me.play('climb',{rate:.92,lock:true,done(){me.x=x+s*1.3;me.z=z+c*1.3;me.y=me.yv=solids.floor(me.x,me.z,l.h,.5).h;W.act=0;W.idle=1}});a.root=u=>{me.x=x-s*.32*smooth(0,1,u);me.z=z-c*.32*smooth(0,1,u);me.y=me.yv=y+(up-1)*smooth(.05,.8,u)};me.event('climb')}
 // ---- movement
 const G=15,step=(dt,yaw)=>{const I=me.auto?{free:true,tap:()=>false,held:()=>false,mag:0,mx:0,mz:0}:input;me.busy=me.mode==='act'&&me.act?.lock;let mx=0,mz=0,mag=0;if(I.free){const s=Math.sin(yaw),c=Math.cos(yaw);mx=I.mx*c+I.mz*s;mz=-I.mx*s+I.mz*c;mag=I.mag}{const a=me.auto;if(a){const dx=a.x-me.x,dz=a.z-me.z,d=Math.hypot(dx,dz);a.t+=dt;if(a.near||d<.12||a.t>(a.max||4)){a.near=true;const e=wrap(a.h-me.h);me.h=wrap(me.h+clamp(e,-6*dt,6*dt));if(d<.8){const k=1-Math.exp(-dt*9);me.x+=dx*k;me.z+=dz*k}if(Math.abs(e)<.04||a.t>8){me.h=a.h;if(d<3){me.x=a.x;me.z=a.z}me.auto=null;me.speed=0;a.done?.()}}else{mx=dx/d;mz=dz/d;mag=d>2.2?.8:.5}}}me.wish=mag
  if(me.mode==='ride'){acting(dt);return}
  if(me.mode==='act'){if(me.act?.root)me.act.root(me.act.t/me.act.d);acting(dt);if(me.mode==='act'){if(mag>.3&&!me.act.lock&&me.act.t>.4){const f=me.act.leave;me.stop();f?.()}else{me.speed=0;me.yv=me.y;place();return}}}
  if(I.free&&I.tap('walk'))me.walk=!me.walk;me.run=I.free&&(I.held('run')||(I.runLock&&I.device==='touch'))&&mag>.2;if(me.run)me.walk=false
  const wet=land.waterAt(me.x,me.z),bed=land.height(me.x,me.z);me.water=wet;me.depth=wet-bed
  const want=mag<.05?0:me.mode==='swim'?(me.run?3.0:1.9)*Math.max(.5,mag):me.run?7.4*(me.swift||1):me.walk||mag<.55?1.55:4.5,wade=me.mode==='ground'&&wet>me.y+.25?clamp(1-(wet-me.y)*.42,.42,1):1
  if(me.mode!=='air'){if(mag>.05){const to=Math.atan2(mx,mz),d=wrap(to-me.h),rate=me.mode==='swim'?3.4:me.speed<1.2?11:me.speed<5.4?8:5.2,turn=clamp(d,-rate*dt,rate*dt);me.h=wrap(me.h+turn);me.lean=ease(me.lean,clamp(turn/dt*.018*me.speed/5,-.17,.17),7,dt);const face=smooth(2.6,.9,Math.abs(d));me.speed+=clamp(want*wade*face*slow(me.grade)-me.speed,-16*dt,(me.mode==='swim'?3:11)*dt)}else{me.lean=ease(me.lean,0,7,dt);me.speed+=clamp(-me.speed,-(me.mode==='swim'?2.4:15)*dt,0)}me.vx=Math.sin(me.h)*me.speed;me.vz=Math.cos(me.h)*me.speed}
  else if(mag>.05){me.vx+=mx*5*dt;me.vz+=mz*5*dt;const s=Math.hypot(me.vx,me.vz),m=Math.max(4.5,me.v0||0);if(s>m){me.vx*=m/s;me.vz*=m/s}me.h=wrap(me.h+clamp(wrap(Math.atan2(me.vx,me.vz)-me.h),-3*dt,3*dt))}
  if(I.free&&I.tap('jump')){if(me.mode==='ground'){const l=ledge();if(l?.ok){climb(l);place();return}me.mode='air';me.air=0;me.vy=5.35;me.v0=me.speed;me.y+=.02;me.event('jump')}else if(me.mode==='swim'){const l=ledge();if(l?.ok){climb(l);place();return}}}
  // too steep to climb: only the part of the step that does not go uphill is kept
  if(me.mode==='ground'&&!me.on){const e=.45,gx=(land.height(me.x+e,me.z)-land.height(me.x-e,me.z))/(2*e),gz=(land.height(me.x,me.z+e)-land.height(me.x,me.z-e))/(2*e),g=Math.hypot(gx,gz);if(g>.95){const k=smooth(.95,1.3,g),u=(me.vx*gx+me.vz*gz)/g;if(u>0){me.vx-=gx/g*u*k;me.vz-=gz/g*u*k}if(g>1.35){const s=(g-1.35)*6;me.vx-=gx/g*s;me.vz-=gz/g*s}}me.grade=ease(me.grade,(gx*Math.sin(me.h)+gz*Math.cos(me.h)),8,dt)}else me.grade=ease(me.grade,0,8,dt)
  const n=Math.max(1,Math.ceil(Math.hypot(me.vx,me.vz)*dt/.16));let touched=null;for(let i=0;i<n;i++){const o=solids.push(me.x+me.vx*dt/n,me.z+me.vz*dt/n,.30,me.y,me.mode==='swim'?.6:1.6,me.mode==='ground'?.46:.25);if(o.hit)touched=o.hit;me.x=o.x;me.z=o.z}
  {const L=2150,r=Math.max(Math.abs(me.x),Math.abs(me.z));if(r>L){me.x=clamp(me.x,-L,L);me.z=clamp(me.z,-L,L);me.event('edge')}}
  if(touched&&me.speed>.4){const dx=me.x-me.px,dz=me.z-me.pz,go=Math.hypot(dx,dz)/dt;me.speed=Math.min(me.speed,Math.max(go*1.05,.25))}me.px=me.x;me.pz=me.z
  const f=solids.floor(me.x,me.z,me.y,me.mode==='ground'?.5:.3);me.on=f.on
  if(me.mode==='air'){me.air+=dt;me.vy-=G*dt;me.y+=me.vy*dt;if(!f.on&&wet-f.h>1.25&&me.y<wet-.9){me.mode='swim';me.event('splash',Math.min(1,-me.vy/9));me.speed=Math.hypot(me.vx,me.vz)*.35;me.vy*=.25}else if(me.y<=f.h){me.y=f.h;me.mode='ground';const hit=-me.vy;me.speed=Math.min(Math.hypot(me.vx,me.vz),me.speed+3);if(hit>11&&me.speed>2.5){me.play('roll',{rate:1.35,lock:true,from:.12});const s=Math.sin(me.h),c=Math.cos(me.h);me.act.root=()=>{const o=solids.push(me.x+s*3.6*dt,me.z+c*3.6*dt,.3,me.y);me.x=o.x;me.z=o.z;me.y=me.yv=solids.floor(o.x,o.z,me.y,.6).h}}else{me.hard=1;me.hardK=clamp((hit-3)/7,.12,.95);if(hit>9)me.speed*=.3}me.event('land',hit);me.vy=0}}
  else if(me.mode==='swim'){const flat=smooth(.25,1.1,me.speed),to=wet-mix(1.24,1.03,flat);me.vy=(me.vy+(to-me.y)*22*dt)*Math.exp(-5*dt);me.y+=me.vy*dt;if(f.on&&f.h>me.y+.1||me.depth<1.12){me.mode='ground';me.y=Math.max(me.y,f.h);me.event('shore')}}
  else{if(me.depth>1.32&&!f.on){me.mode='swim';me.vy=-1;me.event('splash',.25)}else if(me.y-f.h>.55){me.mode='air';me.air=.35;me.vy=-1;me.v0=me.speed}else me.y=f.h}
  if(me.hard>0)me.hard=Math.max(0,me.hard-dt*2.4)
  if(me.mode==='swim')me.ph+=dt*mix(.6,1.0,smooth(1.5,3,me.speed));else if(me.speed>.1){const a=me.ph;me.ph+=dt*stride(Math.max(.7,me.speed));if(me.mode==='ground'&&(Math.floor(a*2+.35)!==Math.floor(me.ph*2+.35)))me.event('step',me.speed)}
  me.yv=me.mode==='ground'?(Math.abs(me.y-me.yv)>1?me.y:ease(me.yv,me.y,20,dt)):me.y;place()}
 const slow=g=>g>0?1/(1+g*g*1.5):1
 const place=()=>{root.position.set(me.x,me.yv,me.z);root.rotation.set(0,me.h,0);hero.gait.on=me.mode==='ground'||me.mode==='air'?smooth(1.2,7,me.speed):0}
 me.update=step;me.place=place;me.to=(x,z,h,y)=>{me.x=me.px=x;me.z=me.pz=z;me.y=me.yv=y??solids.floor(x,z,land.height(x,z)+1,.5).h;if(land.waterAt(x,z)-me.y>1.4)me.y=me.yv=land.waterAt(x,z)-1.1;if(h!==undefined)me.h=h;me.vx=me.vz=me.vy=me.speed=0;me.mode='ground';me.act=me.auto=null;me.hard=0;W.idle=1;W.move=W.air=W.swim=W.act=W.ride=0;place()}
 // ---- poses of my own: kneeling back on the heels, and a prayer with joined hands and a deep bow
 me.poses={seiza(K,tm){const b=Math.sin(tm*1.2);K.start();K.nodes;bone.Hips.position.y-=60+b*.15;K.settle();K.turn('Hips',X,.02);K.turn('Spine02',X,.03+b*.006);K.turn('Spine01',X,.03-b*.008);K.turn('neck',Y,clamp(hero.look.yaw,-.8,.8)*.5);K.turn('Head',Y,clamp(hero.look.yaw,-.8,.8)*.5);K.turn('Head',X,.06+hero.look.pitch*.6);const h=K.pos('Hips',V());for(const [s,e] of[['Left',1],['Right',-1]]){K.leg(s,V(.075*e,.075,h.z-.085),V(.26*e,.05,1).normalize(),V(-.05*e,-.35,-1).normalize());K.reach(s,V(.155*e,h.y+.035,h.z+.235),V(.9*e,.1,-.45));K.orient(s,V(-.38*e,-.18,.9),V(-.95*e,.0,-.35));K.grip(s,.18,.1)}K.drawn.value=0;K.hand.visible=false},
  pray(K,tm,t){K.stand(tm);const j=smooth(.1,.8,t)*smooth(4.9,4.2,t),w=smooth(1.5,2.4,t)*smooth(4.1,3.2,t);bone.Hips.position.z-=9*w;K.settle();K.turn('Hips',X,.22*w);K.turn('Spine02',X,.24*w);K.turn('Spine01',X,.22*w);K.turn('Spine',X,.18*w);K.turn('neck',X,.12*w);if(j>.01){const c=K.pos('Spine',V()),n=K.pos('neck',V()),u=n.clone().sub(c).normalize(),f=V(0,-u.z,u.y).normalize(),p=c.clone().addScaledVector(u,-.02).addScaledVector(f,.27),q=['Left','Right'].map(s=>K.pos(s+'Hand',V()));['Left','Right'].forEach((s,i)=>{const e=i?-1:1;K.reach(s,q[i].lerp(p.clone().add(V(.022*e,0,0)),j),V(.8*e,-.6,-.2));if(j>.6){K.orient(s,u.clone().addScaledVector(f,.35),f.clone().negate().addScaledVector(u,.2));K.grip(s,.04,.1)}})}const F=K.nodes.filter(b=>/Foot$/.test(b.name));for(const [s,e] of[['Left',1],['Right',-1]])K.leg(s,V(.095*e+(e>0?.02:0),.085,e*.03),V(.12*e,0,1),V(.18*e,-.05,1).normalize());K.drawn.value=0;K.hand.visible=false}}
 return me
}
