# Hill to stand on, a river winding to a lake, and how sheltered each spot is.
import numpy as np,json
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter,zoom
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
N=1024;S=10240.; m=json.load(open('../samurai-field/data/land.json'))[0] if isinstance(json.load(open('../samurai-field/data/land.json')),list) else json.load(open('../samurai-field/data/land.json'))
a=np.fromfile('land.raw','u1').reshape(N,N,3); lo0,hi0=.86,1551.31; H=(a[...,0]*256.+a[...,1])/65535*(hi0-lo0)+lo0; F=a[...,2]
x=(np.arange(N)/N-.5)*S; X,Z=np.meshgrid(x,x)
v=[(z,H[int((z/S+.5)*N),int((-380/S+.5)*N)]) for z in range(-4000,1,400)]; print('valley floor',[(z,round(float(h))) for z,h in v])
H=H*1.12
hill=96*np.exp(-((X+14)**2+(Z-40)**2)/(2*235**2))+14*np.exp(-((X-10)**2+(Z-6)**2)/(2*60**2)); H=H+hill
P=np.array([(5300,700,24),(3800,250,24),(2600,-60,26),(1700,-300,26),(1100,-420,26),(640,-560,30),(260,-690,38),(-40,-860,60),(-210,-1120,150),(-330,-1480,185),(-430,-1850,120),(-440,-2150,45),(-430,-2400,10)],float); t=np.arange(len(P)); T=np.linspace(0,len(P)-1,900); C=CubicSpline(t,P)(T)
d,k=cKDTree(C[:,:2]).query(np.c_[X.ravel(),Z.ravel()]); w=C[k,2]; d=d.reshape(N,N); w=w.reshape(N,N); wob=gaussian_filter(np.random.default_rng(3).normal(size=(N,N)),5); wob/=wob.std(); w=w*(1+.16*wob)
L=11.; s=np.clip((d-w)/(130+.9*w+H*.10),0,1); s=s*s*(3-2*s); bed=np.where(d<w,L-1.2-6*(1-np.clip(d/w,0,1)**2),L+.6); H=bed*(1-s)+np.maximum(H,L+1.5)*s
ao=sum(np.clip((gaussian_filter(H,q)-H)/(q*k2),-1,1)*wt for q,k2,wt in ((1.5,5.,.35),(5,6.,.35),(16,7.,.3))); ao=np.clip(.62-ao*.75,0,1)
lo,hi=float(H.min()),float(H.max()); print('range',lo,hi,'hero ground',H[N//2,N//2])
q=((H-lo)/(hi-lo)*65535).round().astype('<u2'); open('../samurai-field/data/land.bin','wb').write(q.tobytes()+F.tobytes()+(ao*255).astype('u1').tobytes())
json.dump(dict(size=N,metres=S,low=lo,high=hi,water=L),open('../samurai-field/data/land.json','w'))
gx,gz=np.gradient(H)[1]/10,np.gradient(H)[0]/10; sh=(-gx*.6+gz*-.5+.62)/np.sqrt(1+gx*gx+gz*gz); c=np.stack([sh*200]*3,-1); c[H<L]=(60,90,140); Image.fromarray(c.clip(0,255).astype('u1')).save('relief2.png')
