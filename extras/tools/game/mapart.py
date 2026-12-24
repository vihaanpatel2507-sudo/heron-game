# The game's paper map: ink and wash over the real relief, woods, water, roads and flower fields.
import re
s=open('tools/paint.py').read();exec(s[:s.index("B=1.0;R0=230")])
q=1500;t=((np.mgrid[0:q,0:q]+.5)/q*SP-SP/2);u=t/10+c-0.0
h=mc(H,u,order=3,mode='nearest');sm=gf(h,1.2);gy2,gx2=np.gradient(sm,SP/q);L=(1+gx2*.9+gy2*.9)/np.sqrt(1+gx2**2+gy2**2);w2=np.clip(mc(w,u,order=1),0,1)
j=np.clip(((t+SP/2)*k).astype(int),0,M-1);rd=im[j[0],j[1]];br=gf(bare[j[0],j[1]],1.2);f2=fl[j[0],j[1]]
g1=noise(q,3.1,21);g2=noise(q,60,22);g3=noise(q,1.6,23)
rgb=np.array([222,208,172])*np.ones((q,q,1));rgb*=(.93+.10*g2+.05*(g1-.5))[...,None]
sh=np.clip(1.06-(1-L)*.95,.36,1.18);rgb*=(sh[...,None])**np.array([.85,1.,1.15])
hi=np.clip((h-140)/500,0,1);rgb=rgb*(1-hi[...,None]*.18)+np.array([150,138,120])*hi[...,None]*.18
st=np.clip((w2*1.15-g3*.75-.12)*3,0,1)*np.clip(w2*2,0,1);rgb=rgb*(1-st[...,None]*.62)+np.array([74,88,58])*st[...,None]*.62
for a,cc in((1,[164,44,28]),(2,[240,232,208]),(3,[98,78,146])):
    m=gf(((f2-1)//80+1==a)&(f2>0),1.3)if False else gf(np.where((f2>0)&(((f2.astype(int)-1)//80+1)==a),1.,0.),1.4);rgb=rgb*(1-m[...,None]*.6)+np.array(cc)*m[...,None]*.6
# contour lines in sepia
for step,a in((20,.16),(100,.34)):
    d=np.abs(((sm/step)+.5)%1-.5)*step/np.maximum(np.hypot(gx2,gy2)*SP/q,.02*step);ln=np.clip(1.1-d,0,1)*a;rgb=rgb*(1-ln[...,None])+np.array([104,72,44])*ln[...,None]
wa=np.clip((WL+.2-h)*2.5,0,1);dd=edt(wa>.5);wc=np.array([116,142,150])*(1-.16*np.clip(dd/26,0,1))[...,None];lines=(np.abs((dd%7)-1.2)<.6)&(dd<23);wc=np.where(lines[...,None],wc*.84,wc);rgb=rgb*(1-wa[...,None])+wc*wa[...,None];ed=np.clip(1-np.abs(h-WL)*1.2/np.maximum(np.hypot(gx2,gy2)*3,.4),0,1)*.7;rgb=rgb*(1-ed[...,None])+np.array([52,50,46])*ed[...,None]
r1=np.clip((6.4-rd)/1.4,0,1)*(1-wa);r2=np.clip((3.9-rd)/1.3,0,1)*(1-wa);rgb=rgb*(1-r1[...,None]*.75)+np.array([86,58,36])*r1[...,None]*.75;rgb=rgb*(1-r2[...,None]*.9)+np.array([226,206,160])*r2[...,None]*.9
e=np.minimum(np.minimum(np.mgrid[0:q,0:q][0],q-1-np.mgrid[0:q,0:q][0]),np.minimum(np.mgrid[0:q,0:q][1],q-1-np.mgrid[0:q,0:q][1]));v=np.clip((e+34*g2-10)/70,0,1);rgb=rgb*(.72+.28*v)[...,None]
rgb+=((g3-.5)*9)[...,None];Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).save('out/map.jpg',quality=84);import os;print(os.path.getsize('out/map.jpg'))
