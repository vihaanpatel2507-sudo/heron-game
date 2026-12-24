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
json.dump(dict(places=P,bx=bx),open('out/places.json','w'),default=float)
