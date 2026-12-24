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
# ---- places. r: level ground, f: where it meets the hill again
shore=lambda x,z0,dz:next(z for z in np.arange(z0,z0+dz*200,dz) if hat(x,z)<WL+.35)
dock=(-70,shore(-70,-600,-2))
P={'home':dict(x=0,z=0,name='Heron Hill',r=0),
 'village':dict(x=275,z=-425,name='Sagimura Village',r=78,f=130),
 'paddies':dict(x=95,z=-520,name='Rice Terraces',r=46,f=80),
 'dock':dict(x=dock[0],z=dock[1]+13,name='Fishing Pier',r=9,f=26),
 'pagoda':dict(x=-590,z=-965,name='Lakeside Pagoda',r=30,f=70),
 'shrine':dict(x=-1475,z=-545,name='Cloud Shrine',r=26,f=62),
 'castle':dict(x=1215,z=590,name='The Empty Keep',r=40,f=95),
 'tower':dict(x=640,z=-150,name='Old Watchtower',r=9,f=26),
 'farm1':dict(x=-560,z=230,name='West Farm',r=22,f=48),
 'farm2':dict(x=420,z=470,name='East Farm',r=22,f=48),
 'deer':dict(x=-360,z=900,name='Deer Woods',r=0),
 'spring1':dict(x=-930,z=-260,name='Maple Hot Spring',r=11,f=30),
 'spring2':dict(x=700,z=-1010,name='Stone Hot Spring',r=11,f=30),
 'spring3':dict(x=-250,z=1330,name='Forest Hot Spring',r=11,f=30),
 'spring4':dict(x=960,z=1060,name='Ridge Hot Spring',r=11,f=30)}
def river(x):# the two banks of the river at this x
    zs=[z for z in np.arange(-300,-900,-1) if hat(x,z)<WL];return zs[0],zs[-1]
for x in range(420,640,20):
    a,b2=river(x);print('river at x',x,'banks',a,b2,'width',a-b2)
bx=520;ba,bb=river(bx);P['bridge']=dict(x=bx,z=(ba+bb)/2,name='Long Bridge',r=0,a=float(ba+7),b=float(bb-7))
for k,p in P.items():p['y']=round(hat(p['x'],p['z']),2)
P['dock']['y']=round(WL+1.15,2)
for k,p in P.items():print(k,p)
# ---- roads: a walker's way over the map, gentle slopes preferred
W0=c-250;n=500;h=H[W0:W0+n,W0:W0+n];wet=h<WL+.6;sl=SL[W0:W0+n,W0:W0+n]
used=np.zeros((n,n),bool);PD=(-3,-74)
def way(a,b,ok_wet=False):
    A=(int(round(a[1]/10+c-W0)),int(round(a[0]/10+c-W0)));B=(int(round(b[1]/10+c-W0)),int(round(b[0]/10+c-W0)))
    cost=np.full((n,n),1e18);fr={};cost[A]=0;q=[(0,A)]
    while q:
        f,u=heapq.heappop(q)
        if u==B:break
        for dy in(-2,-1,0,1,2):
            for dx in(-2,-1,0,1,2):
                if (dx==0 and dy==0) or (abs(dx)==2 and dy==0) or(abs(dy)==2 and dx==0) or (abs(dx)==2 and abs(dy)==2):continue
                v=(u[0]+dy,u[1]+dx)
                if not(1<v[0]<n-2 and 1<v[1]<n-2) or wet[v]:continue
                x,z=(v[1]+W0-c)*10,(v[0]+W0-c)*10
                if np.hypot((x-PD[0])*.8,z-PD[1])<34:continue
                L=10*np.hypot(dx,dy);g=abs(h[v]-h[u])/L;k=L*(1+(g/.10)**2*1.1+3.0*max(0,sl[v]-.35))*(.62 if used[v] else 1)
                if cost[u]+k<cost[v]:
                    cost[v]=cost[u]+k;fr[v]=u;heapq.heappush(q,(cost[v]+.6*10*np.hypot(v[0]-B[0],v[1]-B[1]),v))
    p=[B]
    while p[-1]!=A:p.append(fr[p[-1]])
    for u in p:used[u]=True
    q=np.array([[(x+W0-c)*10,(y+W0-c)*10] for y,x in p[::-1]],float);q[0]=a;q[-1]=b
    for _ in range(3):q[1:-1]=q[1:-1]*.5+(q[:-2]+q[2:])*.25
    from scipy.interpolate import splprep,splev
    if len(q)>4:
        t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];tck,_=splprep(q.T,u=t,s=len(q)*2.5);k=max(4,int(t[-1]/8));q=np.array(splev(np.linspace(0,t[-1],k),tck)).T;q[0]=a;q[-1]=b
    return q
px=lambda z:1.55+1.9*np.sin(z*.115+.55)-1.0*np.exp(-z*z*.02)-.035*z
xy=lambda k,dx=0,dz=0:(P[k]['x']+dx,P[k]['z']+dz)
home_n=(px(-34),-34);home_s=(px(14),14)
R=[('path',np.array([[px(z),z] for z in np.arange(14,-35,-2.)]))]
def add(name,a,b):R.append((name,way(a,b)));q=R[-1][1];print('road',name,'%.0f m'%np.hypot(*np.diff(q,axis=0).T).sum())
gate=xy('village',-30,88);add('home-village',home_n,gate)
vs=xy('village',6,-6);R.append(('street',np.array([gate,xy('village',-26,60),xy('village',-14,28),vs,xy('village',30,-34),xy('village',58,-60)])))
nw=xy('village',-70,-20);R.append(('lane',np.array([vs,xy('village',-34,-14),nw])))
add('village-paddies',nw,xy('paddies',30,18));add('paddies-dock',xy('paddies',30,18),xy('dock',0,8));add('dock-pagoda',xy('dock',0,8),xy('pagoda',24,22));add('pagoda-shrine',xy('pagoda',24,22),xy('shrine',34,16));add('shrine-spring1',xy('shrine',34,16),xy('spring1',-14,12))
add('spring1-farm1',xy('spring1',-14,12),xy('farm1',-8,-26));add('farm1-home',xy('farm1',-8,-26),home_s);add('farm1-deer',xy('farm1',-8,-26),xy('deer'));add('home-farm2',home_s,xy('farm2',-24,-8));add('deer-spring3',xy('deer'),xy('spring3',12,-13))
ne=xy('village',58,-60);add('village-bridge',ne,(bx,P['bridge']['a']+5));R.append(('bridge',np.array([(bx,P['bridge']['a']+5),(bx,P['bridge']['b']-5)])));add('bridge-spring2',(bx,P['bridge']['b']-5),xy('spring2',-14,10));add('village-tower',ne,xy('tower',-10,-2));add('tower-castle',xy('tower',-10,-2),xy('castle',-36,-14));add('farm2-castle',xy('farm2',-24,-8),xy('castle',-36,-14));add('castle-spring4',xy('castle',-36,-14),xy('spring4',10,-14))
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
json.dump(dict(size=M,span=SP,wood=N,places=P,roads=[[a,[[round(float(x),1),round(float(z),1)] for x,z in q]] for a,q in R],flowers=F,water=WL),open('out/world.json','w'))
# picture of it all, also the base of the in-game map
R0=230;L=(0.6-gx*.7-gy*.7)/np.sqrt(1+gx**2+gy**2);
