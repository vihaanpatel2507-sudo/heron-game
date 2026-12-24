from src import *
print({k:v.round(3).tolist() for k,v in JW.items() if 'Hand' not in k or k in('LeftHand','RightHand')})
G=[names.index(q) for q in('Head','neck','headfront','head_end') if q in names]
T=I[np.isin(main[I],G).all(1)];print('head triangles',len(T))
D=tex('d');NM=tex('n')
S=1024;Y0,Y1=1.36,1.58;A=2.4  # azimuth +-2.4 rad
ZC=.02
col=np.zeros((S,S,3),np.float32);dep=np.zeros((S,S),np.float32);nor=np.zeros((S,S,3),np.float32);pos=np.zeros((S,S,3),np.float32)
p=P[T];az=np.arctan2(p[...,0],p[...,2]-ZC);r=np.hypot(p[...,0],p[...,2]-ZC)
u=(az/A*.5+.5)*S;v=(1-(p[...,1]-Y0)/(Y1-Y0))*S
for k in range(len(T)):
    a,bb=u[k],v[k]
    if a.max()-a.min()>S*.4:continue
    x0,x1=int(max(0,a.min())),int(min(S-1,a.max()+1));y0,y1=int(max(0,bb.min())),int(min(S-1,bb.max()+1))
    if x1<x0 or y1<y0:continue
    X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(bb[1]-bb[2])*(a[0]-a[2])+(a[2]-a[1])*(bb[0]-bb[2])
    if abs(d)<1e-9:continue
    w0=((bb[1]-bb[2])*(X-a[2])+(a[2]-a[1])*(Y-bb[2]))/d;w1=((bb[2]-bb[0])*(X-a[2])+(a[0]-a[2])*(Y-bb[2]))/d;w2=1-w0-w1
    m=(w0>=-1e-3)&(w1>=-1e-3)&(w2>=-1e-3)
    if not m.any():continue
    rr=w0*r[k][0]+w1*r[k][1]+w2*r[k][2];yy=np.arange(y0,y1+1);sl=(slice(y0,y1+1),slice(x0,x1+1));m&=rr>dep[sl]
    # only faces that look outward
    nn=np.cross(p[k][1]-p[k][0],p[k][2]-p[k][0]);c=p[k].mean(0);
    if nn@np.array([c[0],0,c[2]-ZC])<=0:continue
    uv=w0[...,None]*UV[T[k][0]]+w1[...,None]*UV[T[k][1]]+w2[...,None]*UV[T[k][2]];C=sample(D,uv)
    dep[sl]=np.where(m,rr,dep[sl]);col[sl]=np.where(m[...,None],C,col[sl]);q=w0[...,None]*N[T[k][0]]+w1[...,None]*N[T[k][1]]+w2[...,None]*N[T[k][2]];nor[sl]=np.where(m[...,None],q,nor[sl])
np.savez_compressed('head.npz',col=col,dep=dep,nor=nor)
out=np.concatenate([col,np.repeat((np.clip((dep-.03)/.12,0,1))[...,None],3,2),nor*.5+.5],1)
Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save('../shots/unwrap.jpg',quality=90)
