"""Places, roads, forests and flower fields of the open world, worked out from the height map."""
import numpy as np,json,heapq,gzip,sys
from scipy.ndimage import gaussian_filter as gf,distance_transform_edt as edt,map_coordinates as mc,zoom
from PIL import Image,ImageDraw
D='/Users/vihaanpatel/Desktop/projects/Heron game/data/';m=json.load(open(D+'land.json'));N=m['size'];b=open(D+'land.bin','rb').read()
H=m['low']+np.frombuffer(b,np.uint16,N*N).reshape(N,N)*(m['high']-m['low'])/65535;c=N//2;WL=m['water']
def hat(x,z):
    u=x/10+c;v=z/10+c;i=int(u);j=int(v);f=u-i;g=v-j;return float((H[j,i]*(1-f)+H[j,i+1]*f)*(1-g)+(H[j+1,i]*(1-f)+H[j+1,i+1]*f)*g)
gy,gx=np.gradient(H,10.);SL=np.hypot(gx,gy)
rng=np.random.default_rng(9)
def noise(n,cell,seed):# smooth value noise, n x n
    r=np.random.default_rng(seed);k=int(n/cell)+4;g=r.random((k,k));y,x=np.mgrid[0:n,0:n]/cell;return mc(g,[y+1,x+1],order=3,mode='wrap')
W=json.load(open('out/roads.json'));P=W['places'];R=[(a,np.array(q)) for a,q in W['roads']]
# ---- the painted map, 2048 squares over 4400 m: road distance, bare ground, flowers, wood
M=2048;SP=4400.;k=M/SP;im=np.full((M,M),16.,np.float32);yy,xx=np.mgrid[0:M,0:M];X=(xx+.5)/k-SP/2;Z=(yy+.5)/k-SP/2
for name,q in R:
    if name=='bridge':continue
    for a,b2 in zip(q[:-1],q[1:]):
        lo=np.minimum(a,b2)-18;hi=np.maximum(a,b2)+18;i0,j0=[max(0,int((v+SP/2)*k)) for v in lo];i1,j1=[min(M,int((v+SP/2)*k)+2) for v in hi]
        x=X[j0:j1,i0:i1];z=Z[j0:j1,i0:i1];d=b2-a;t=np.clip(((x-a[0])*d[0]+(z-a[1])*d[1])/max(1e-6,d@d),0,1);s=np.hypot(x-a[0]-t*d[0],z-a[1]-t*d[1]);im[j0:j1,i0:i1]=np.minimum(im[j0:j1,i0:i1],s)
road=np.clip(im*16,0,255).astype(np.uint8)
def disc(x,z,r,f):return np.clip((r+f-np.hypot(X-x,Z-z))/f,0,1)
wob=noise(M,9,3)*.6+noise(M,3.2,4)*.4
bare=np.zeros((M,M))
for kx,r,f,a in[('village',40,42,.80),('dock',5,9,.8),('pagoda',19,10,.95),('shrine',17,9,.95),('castle',30,14,.9),('farm1',9,9,.8),('farm2',9,9,.8),('tower',6,6,.7),('spring1',7,5,.9),('spring2',7,5,.9),('spring3',7,5,.9),('spring4',7,5,.9)]:
    p=P[kx];bare=np.maximum(bare,a*disc(p['x'],p['z'],r,f))
bare=np.clip(bare*1.25-(wob-.35)*.8*(bare>0),0,1);pd=P['paddies']
# flowers: soft patches by kind. 0 none, up to 80 red lilies, 81-160 white pampas, 161-240 violet bellflower
fl=np.zeros((M,M),np.uint8);F=[(120,-215,46,'r'),(-190,-330,70,'w'),(-330,170,60,'v'),(210,160,64,'w'),(-430,-420,58,'r'),(430,-330,40,'v'),(520,240,75,'w'),(-150,520,70,'r'),(-760,-40,62,'w'),(-280,-720,50,'v'),(820,330,70,'r'),(60,820,70,'w'),(-1180,-420,58,'r'),(-760,560,80,'w'),(330,900,64,'v'),(600,-760,48,'r'),(300,-1080,70,'w'),(1040,120,80,'w'),(-880,-760,60,'v'),(-1000,330,72,'r'),(620,760,72,'v'),(-420,1500,80,'w'),(180,1380,70,'r'),(1100,900,60,'r')]
for x,z,r,q in F:
    s=np.clip(1.15-np.hypot(X-x,Z-z)/r-(wob-.4)*1.2,0,1);v=(s*78).astype(np.uint8);o={'r':1,'w':81,'v':161}[q];fl=np.where(v>8,o+np.minimum(v,78),fl)
fl[(im<2.2)]=0
# woods over the whole ten kilometres, in patches with open meadow between, never on roads, water, cliffs or sites
w=noise(N,34,11)*.55+noise(N,13,12)*.3+noise(N,5,13)*.15;yy2,xx2=np.mgrid[0:N,0:N];X2=(xx2-c)*10.;Z2=(yy2-c)*10.;r2=np.hypot(X2,Z2)
w=np.clip((w-.47)*6.5,0,1);w=np.maximum(w,np.clip(1.25-np.hypot(X2-P['deer']['x'],(Z2-P['deer']['z']-40)*.8)/290,0,1));w=np.maximum(w,np.clip(1.2-np.hypot(X2+1250,Z2+640)/330,0,1)*.8)
w*=np.clip((H-WL-3)/6,0,1)*np.clip((840-H)/160,0,1)*np.clip((1.0-SL)/.3,0,1)*np.clip((r2-150)/110,0,1)
for kx,p in P.items():
    if kx in('deer','home','bridge'):continue
    rr=max(34,p['r']+26);w*=np.clip((np.hypot(X2-p['x'],Z2-p['z'])-rr)/40,0,1)
for x,z,r,q in F:w*=np.clip((np.hypot(X2-x,Z2-z)-r*.7)/40,0,1)
wood=(w*255).astype(np.uint8)
raw=road.tobytes()+(bare*255).astype(np.uint8).tobytes()+fl.tobytes()+wood.tobytes();open('out/paint.bin.gz','wb').write(gzip.compress(raw,9));import os;print('paint',os.path.getsize('out/paint.bin.gz'))
json.dump(dict(size=M,span=SP,wood=N,places=P,roads=[[a,[[round(float(x),1),round(float(z),1)] for x,z in q]] for a,q in R],flowers=F,water=WL),open('out/world.json','w'),default=float)
# picture of it all, also the base of the in-game map
R0=230;L=(0.6-gx*.7-gy*.7)/np.sqrt(1+gx**2+gy**2);
B=1.0;R0=230;L=(0.62-gx*.8-gy*.8)/np.sqrt(1+gx**2+gy**2);q=1400
def up(a,o=1):
    t=(np.mgrid[0:q,0:q]+.5)/q*2*R0+c-R0-.5;return mc(a,t,order=o)
h=up(H);l=np.clip(up(L),.15,1.3);w2=up(w);t=((np.mgrid[0:q,0:q]+.5)/q*4600-2300);j=((t+SP/2)*k).astype(int);ok=((j>=0)&(j<M)).all(0);jj=np.clip(j,0,M-1);rd=np.where(ok,im[jj[0],jj[1]],16);br=np.where(ok,bare[jj[0],jj[1]],0);f2=np.where(ok,fl[jj[0],jj[1]],0)
rgb=np.array([112,122,66])*np.ones((q,q,1));rgb=rgb*(1-w2[...,None]*.55)+np.array([38,58,30])*w2[...,None]*.55;rgb=np.where((br>.4)[...,None],[176,152,112],rgb);col=np.where(f2>160,1,np.where(f2>80,2,np.where(f2>0,3,0)))
for i,cc in((1,[120,96,170]),(2,[214,204,178]),(3,[176,52,38])):rgb=np.where((col==i)[...,None],np.array(cc)*.7+rgb*.3,rgb)
rgb=rgb*(.45+.6*l[...,None]);rgb=np.where((rd<3.2)[...,None],[205,182,138],rgb);rgb=np.where((h<WL)[...,None],[58,92,118],rgb);Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).save('shots/world.png')
