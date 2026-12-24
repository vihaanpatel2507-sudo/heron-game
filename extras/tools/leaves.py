import numpy as np,sys
from PIL import Image,ImageDraw,ImageFilter
sys.path.insert(0,'.'); from tex import solid
O='../samurai-field/data/tex/'; r=np.random.default_rng(5)
def leafpoly(cx,cy,s,rot):
    P=[]; ang=[-128,-88,-44,0,44,88,128]; ln=[.42,.72,.95,1.06,.95,.72,.42]
    for i,(a,l) in enumerate(zip(ang,ln)):
        if i: b=np.radians((ang[i-1]+a)/2); P.append((.27*np.sin(b),-.27*np.cos(b)))
        a=np.radians(a); d=np.array([np.sin(a),-np.cos(a)]); e=np.array([d[1],-d[0]])*-1
        for f,w in ((.45,-.095),(.6,-.115),(.62,-.085),(.8,-.06),(1,0),(.8,.06),(.62,.085),(.6,.115),(.45,.095)): P.append(tuple(d*l*f+e*w))
    P.append((.05,.12)); P.append((-.05,.12)); c,q=np.cos(rot),np.sin(rot); return [(cx+s*(x*c-y*q),cy+s*(x*q+y*c)) for x,y in P],[(cx+s*(l*np.sin(np.radians(a))*c+l*np.cos(np.radians(a))*q)*.95,cy+s*(l*np.sin(np.radians(a))*q-l*np.cos(np.radians(a))*c)*.95) for a,l in zip(ang,ln)]
def leaf(im,al,cx,cy,s,rot,col):
    p,v=leafpoly(cx,cy,s,rot); m=Image.new('L',im.size); ImageDraw.Draw(m).polygon(p,fill=255); sh=m.filter(ImageFilter.GaussianBlur(5)); im.paste(Image.eval(im,lambda k:int(k*.62)),(3,5),Image.eval(sh,lambda k:int(k*.7))) ; im.paste(tuple(int(c) for c in col),(0,0)+im.size,m); d=ImageDraw.Draw(im)
    for e in v: d.line((cx,cy,*e),fill=tuple(int(min(255,c*1.28+10)) for c in col),width=max(1,int(s/42)))
    al.paste(255,(0,0)+im.size,m)
def col(): t=r.random(); a=np.array([[176,32,20],[206,58,22],[150,18,22],[222,92,30]][r.integers(4)])*(.72+.5*t); return a.clip(0,255)
S=1024; im=Image.new('RGB',(S,S),(90,24,16)); al=Image.new('L',(S,S)); d=ImageDraw.Draw(im); da=ImageDraw.Draw(al)
for a,b in (((512,1015),(505,560)),((506,800),(300,560)),((508,720),(740,480)),((505,560),(470,220)),((505,560),(660,260)),((300,560),(180,380))):
    d.line((*a,*b),fill=(74,42,30),width=9); da.line((*a,*b),fill=255,width=9)
for x,y,s in [(180,360,165),(320,590,150),(250,760,120),(470,200,190),(670,240,175),(750,470,180),(520,470,185),(360,360,170),(620,690,150),(820,300,130),(560,860,95),(840,620,120),(330,170,130)]: leaf(im,al,x,y,s,r.normal(0,.7)+(x-512)/700,col())
a=np.asarray(al); g=np.asarray(im).astype(float)*(1+.10*r.normal(size=(S,S,1))); Image.fromarray(np.dstack([solid(g.clip(0,255).astype('u1'),a),a])).resize((512,512),Image.LANCZOS).save(O+'maple_d.png',optimize=True)
im=Image.new('RGB',(256,256),(150,40,20)); al=Image.new('L',(256,256)); leaf(im,al,128,140,118,0,(196,46,24)); Image.fromarray(np.dstack([solid(np.asarray(im),np.asarray(al)),np.asarray(al)])).resize((128,128),Image.LANCZOS).save(O+'leaf_d.png',optimize=True)
# Pampas plume: hundreds of silky hairs combed to one side of a stalk
W,Hh=512,1024; al=np.zeros((Hh,W),np.float32); lum=np.zeros((Hh,W),np.float32); I=Image.new('L',(W,Hh)); D=ImageDraw.Draw(I)
stalk=lambda t:(215+70*t*t,1010-930*t)
for k in range(26):
    t0=.30+.62*k/26; bx,by=stalk(t0); L=(1-.55*k/26)*(300+r.normal(0,30)); dr=.55+.25*r.random(); pts=[]
    for i in range(24): f=i/23; pts.append((bx+L*.62*np.sin(f*1.35)*dr*(1.1),by-L*(f*.95-.62*f*f)*1.0))
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]): D.line((x0,y0,x1,y1),fill=int(170+60*r.random()),width=2)
    for i in range(1,24):
        x,y=pts[i]
        for _ in range(16): a=r.normal(-.5,.8); l=r.gamma(3,7); D.line((x,y,x+l*np.cos(a),y+l*np.sin(a)),fill=int(60+120*r.random()),width=1)
for i in range(60): (x0,y0),(x1,y1)=stalk(i/60*.93),stalk((i+1)/60*.93); D.line((x0,y0,x1,y1),fill=255,width=6 if i<30 else 4)
I=I.filter(ImageFilter.GaussianBlur(.7)); a=np.asarray(I).astype(np.float32); y=np.arange(Hh)[:,None]/Hh; c=np.stack([225-40*y+0*a,205-45*y+0*a,172-60*y+0*a],-1)*(.75+.25*np.minimum(1,a/160))[...,None]
Image.fromarray(np.dstack([c.clip(0,255).astype('u1'),np.minimum(255,a*1.35).astype('u1')])).resize((256,512),Image.LANCZOS).save(O+'plume_d.png',optimize=True)
A='dl/npm/package/src/lib/assets/'; 
for n,s in (('pine',512),('oak',512)):
    Image.open(A+f'bark/{n}_color_1k.jpg').convert('RGB').resize((s,s)).save(O+f'bark_{n}_d.jpg',quality=84); Image.open(A+f'bark/{n}_normal_1k.jpg').convert('RGB').resize((s,s)).save(O+f'bark_{n}_n.jpg',quality=84,subsampling=0)
p=Image.open(A+'leaves/pine_color.png').convert('RGBA'); print(p.size); q=np.asarray(p.resize((512,512),Image.LANCZOS)); Image.fromarray(np.dstack([solid(q[...,:3],q[...,3]),q[...,3]])).save(O+'pine_d.png',optimize=True)
s=Image.new('RGB',(1300,520),(120,140,160)); x=0
for f in ('maple_d','pine_d','plume_d','leaf_d'): i=Image.open(O+f+'.png'); s.paste(i,(x,0),i); x+=i.width+6
s.save('leaves.png')
# a sky with no moon in it, for nights when it is below the horizon
k=np.asarray(Image.open(O+'../sky/kloppenheim_02.jpg')).astype(np.float32); W=k.shape[1]; u=(np.arange(W)/W*360-215.64)%360; src=np.where(u<90,180-u,np.where(u>270,540-u,u)); j=((src+215.64)%360/360*W).astype(int)%W; Image.fromarray(k[:,j].astype('u1')).save(O+'../sky/kloppenheim_02_dark.jpg',quality=84,optimize=True)
