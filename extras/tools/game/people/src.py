import json,numpy as np
from PIL import Image
F='/Users/vihaanpatel/Desktop/projects/Heron game/data/'
H=json.load(open(F+'hero.json'));b=open(F+'hero.bin','rb').read()
n=H['n'];lo=np.array(H['lo']);hi=np.array(H['hi'])
P=np.frombuffer(b,np.uint16,n*4,H['p']).reshape(n,4)[:,:3]/65535*(hi-lo)+lo
N=np.frombuffer(b,np.int8,n*4,H['q']).reshape(n,4)[:,:3].astype(float);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
UV=np.frombuffer(b,np.float32,n*2,H['u']).reshape(n,2)
J=np.frombuffer(b,np.uint8,n*4,H['j']).reshape(n,4);W=np.frombuffer(b,np.uint8,n*4,H['w']).reshape(n,4)/255.
I=np.frombuffer(b,np.uint32,H['t']*3,H['i']).reshape(-1,3)
names=[H['nodes'][i]['name'] for i in H['joints']];main=J[np.arange(n),W.argmax(1)]
def tex(k):return np.asarray(Image.open(F+f'tex/hero_{k}.jpg').convert('RGB')).astype(np.float32)/255
def sample(T,uv):
    h,w=T.shape[:2];x=np.clip(uv[...,0]*w-.5,0,w-1.001);y=np.clip((uv[...,1])*h-.5,0,h-1.001);i=x.astype(int);j=y.astype(int);f=(x-i)[...,None];g=(y-j)[...,None]
    return (T[j,i]*(1-f)+T[j,i+1]*f)*(1-g)+(T[j+1,i]*(1-f)+T[j+1,i+1]*f)*g
# joint places in the resting body
import math
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def world():
    M=[None]*len(H['nodes'])
    def g(i):
        if M[i] is not None:return M[i]
        x=H['nodes'][i];m=np.eye(4);r=quat(x['r']) if x.get('r') else np.eye(3);s=np.array(x['s'] if x.get('s') else [1,1,1]);m[:3,:3]=r*s;m[:3,3]=x['t'] if x.get('t') else [0,0,0]
        M[i]=m if x['par']<0 else g(x['par'])@m;return M[i]
    return {H['nodes'][i]['name']:g(i) for i in range(len(H['nodes']))}
JW={k:v[:3,3] for k,v in world().items()}
