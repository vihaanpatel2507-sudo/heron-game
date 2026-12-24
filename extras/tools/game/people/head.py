from src import *
try:
    from scipy.ndimage import gaussian_filter as GF
except Exception:
    def GF(a,s,mode='nearest'):
        def one(a,s,ax):
            if s<=0:return a
            r=int(3*s+1);k=np.exp(-.5*(np.arange(-r,r+1)/s)**2);k/=k.sum();b=np.pad(a,[(r,r) if i==ax else (0,0) for i in range(a.ndim)],mode='edge');return np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),ax,b)
        s=[s,s] if np.isscalar(s) else s;return one(one(a,s[0],0),s[1],1)
Z=np.load('head.npz');COL,DEP=Z['col'],Z['dep'];US=1024;ZC=.02
Y0,YB,YT=1.345,1.565,1.657;TB=.62
CW,CH=1024,768
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def tab(y,T):T=np.array(sorted(T));return np.interp(y,T[:,0],T[:,1])
def u2az(u):
    x=2*u-1;return np.sign(x)*(1.9-np.sqrt(np.maximum(0,3.61-3.6*np.abs(x))))/1.8*np.pi
def take(M,az,y):
    x=(az/2.4*.5+.5)*US-.5;v=(1-(y-1.36)/.22)*US-.5;x=np.clip(x,0,US-1.01);v=np.clip(v,0,US-1.01);i=x.astype(int);j=v.astype(int);f=x-i;g=v-j
    if M.ndim==3:f=f[...,None];g=g[...,None]
    return (M[j,i]*(1-f)+M[j,i+1]*f)*(1-g)+(M[j+1,i]*(1-f)+M[j+1,i+1]*f)*g
AF=[(1.395,-.1),(1.426,.10),(1.440,.30),(1.447,.42),(1.472,.62),(1.503,.72),(1.53,.70),(1.545,.62),(1.553,.56),(1.557,.50),(1.56,.0)]
def rng(s):return np.random.default_rng(s)
def noise(h,w,s,seed,aspect=1):
    n=GF(rng(seed).standard_normal((h,w)),[s*aspect,s]);return n/n.std()
def pushpull(c,m):
    if min(m.shape)<=2:
        s=m.sum();return np.broadcast_to((c*m[...,None]).sum((0,1))/max(s,1e-6),c.shape).copy()
    h,w=m.shape;H,Wd=(h+1)//2,(w+1)//2;cp=np.pad(c*m[...,None],((0,h%2),(0,w%2),(0,0)));mp=np.pad(m,((0,h%2),(0,w%2)))
    cs=cp.reshape(H,2,Wd,2,3).sum((1,3));ms=mp.reshape(H,2,Wd,2).sum((1,3));lo=pushpull(cs/np.maximum(ms,1e-6)[...,None],np.minimum(ms,1.))
    yy=(np.arange(h)+.5)/2-.5;xx=(np.arange(w)+.5)/2-.5;y0=np.clip(np.floor(yy).astype(int),0,H-1);x0=np.clip(np.floor(xx).astype(int),0,Wd-1);y1=np.minimum(y0+1,H-1);x1=np.minimum(x0+1,Wd-1);fy=np.clip(yy-y0,0,1)[:,None,None];fx=np.clip(xx-x0,0,1)[None,:,None]
    up=(lo[y0][:,x0]*(1-fx)+lo[y0][:,x1]*fx)*(1-fy)+(lo[y1][:,x0]*(1-fx)+lo[y1][:,x1]*fx)*fy
    return c*m[...,None]+up*(1-m[...,None])
# ---------- shape: distance from the head's axis, for the angle from the front and the height
NA,NY=640,441;A1=np.linspace(0,np.pi,NA);Y1=np.linspace(Y0,YB,NY);AA,YY=np.meshgrid(A1,Y1)
def shape(kind):
    fem=kind in('woman','lady');old=kind in('elder','lady')
    side=tab(YY,[(1.345,.064),(1.40,.056),(1.43,.056),(1.45,.0605),(1.47,.0665),(1.49,.072),(1.51,.0755),(1.53,.0775),(1.565,.079)]);bk=tab(YY,[(1.345,.068),(1.40,.060),(1.43,.062),(1.45,.069),(1.47,.081),(1.49,.092),(1.51,.099),(1.53,.102),(1.565,.102)]);ft=np.full_like(YY,.115)
    ell=lambda b:1/np.sqrt((np.sin(AA)/side)**2+(np.cos(AA)/np.where(AA<np.pi/2,b,bk))**2)
    base=ell(ft);nk=ell(tab(YY,[(1.345,.052),(1.38,.050),(1.42,.056),(1.45,.07),(1.565,.115)]))
    d1,d2=take(DEP,np.minimum(AA,2.3),YY),take(DEP,-np.minimum(AA,2.3),YY);d=np.where((d1>.05)&(d2>.05),(d1+d2)/2,np.maximum(d1,d2));lim=tab(YY,AF)
    ok=((d>.05)&(AA<lim+.06)&(YY>1.449)&(YY<1.556)).astype(float)
    # moustache and lips: leave out, they come back as clean shapes
    ok*=1-((AA<.36)&(YY>1.44)&(YY<1.4785)).astype(float)
    # fill gaps by smooth spreading of the difference to the plain shape
    df=np.where(ok>0,d-base,0);w=GF(ok,[9,9]);far=GF(df*ok,[9,9])/np.maximum(w,1e-3);w2=GF(ok,[26,26]);far2=GF(df*ok,[26,26])/np.maximum(w2,1e-3);k=np.clip(w*2.2,0,1);fill=far*k+far2*(1-k)
    diff=np.where(ok>0,df,fill);near=GF(diff,[1.6,1.6]);wide=GF(diff,[7,7]);brow=ss(1.530,1.541,YY)*ss(.7,.45,AA)*.85;keep=np.maximum(brow,.55*ss(.32,.45,AA));near=near*(1-keep)+wide*keep
    fall=ss(1.0,.62,AA)*ss(1.566,1.536,YY);r=base+near*fall*ss(1.40,1.44,YY)
    top=ss(1.552,1.565,YY);r=r*(1-top)+ell(np.full_like(YY,.1165))*top
    j=int((1.452-Y0)/(YB-Y0)*(NY-1));row=r[j][None,:].repeat(NY,0);yy=YY-(.020 if not fem else .024)*ss(.15,1.15,AA)
    kk=tab(yy,[(1.395,.45),(1.405,.55),(1.411,.68),(1.417,.83),(1.424,.925),(1.432,.965),(1.440,.968),(1.447,.98),(1.452,1.),(1.6,1.)]);kk=GF(kk,[2.5,2])
    chin=row*kk;low=ss(1.456,1.450,YY);m=chin*low+r*(1-low);k=.004;h=np.clip(.5+.5*(m-nk)/k,0,1);r=np.where(YY<1.47,nk*(1-h)+m*h+k*h*(1-h),r)
    # lips
    lipw=ss(.25,.05,AA);sm=.0016*(AA/.22)**2;r+=.0030*lipw*np.exp(-((YY-sm-1.4655)/.0032)**2)+.0040*lipw*np.exp(-((YY-sm-1.4565)/.0036)**2)-.0022*lipw*np.exp(-((YY-sm-1.4610)/.0012)**2)-.0026*ss(.35,.1,AA)*np.exp(-((YY-1.4465)/.004)**2)
    r-=.0012*np.exp(-(AA/.045)**2)*np.exp(-((YY-1.474)/.005)**2)
    r+=(.0032 if fem else .0016 if not old else 0)*np.exp(-((AA-.60)/.24)**2)*np.exp(-((YY-1.472)/.016)**2)
    if fem:r*=1-.055*ss(1.50,1.44,YY)*ss(.25,.8,AA)*ss(1.40,1.42,YY);r-=.0035*np.exp(-(AA/.16)**2)*np.exp(-((YY-1.492)/.012)**2);r+=.0012*np.exp(-((AA-.55)/.2)**2)*np.exp(-((YY-1.49)/.015)**2)
    if old:r-=.0030*np.exp(-((AA-.72)/.17)**2)*np.exp(-((YY-1.468)/.014)**2);f=np.exp(-((AA-(.24+.0*YY+(1.482-YY)*5.2))/.035)**2)*ss(1.448,1.462,YY)*ss(1.488,1.478,YY);r-=.0014*f;r-=.0005*np.maximum(0,np.sin((YY-1.545)*900))*ss(.6,.2,AA)*ss(1.541,1.546,YY)
    g=GF(r,[10,10]);k=ss(.42,.62,AA)*ss(1.40,1.425,YY)*ss(1.485,1.462,YY)*.9;k=np.maximum(k,ss(.45,.65,AA)*ss(1.525,1.54,YY)*.9);r=r*(1-k)+g*k
    return GF(r,[.8,.8])
SH={k:shape(k) for k in('man','elder','woman','lady')}
def radius(kind,az,y):
    a=np.abs(az)/np.pi*(NA-1);v=(np.clip(y,Y0,YB)-Y0)/(YB-Y0)*(NY-1);i=np.clip(a.astype(int),0,NA-2);j=np.clip(v.astype(int),0,NY-2);f=a-i;g=v-j;M=SH[kind]
    return (M[j,i]*(1-f)+M[j,i+1]*f)*(1-g)+(M[j+1,i]*(1-f)+M[j+1,i+1]*f)*g
def surf(kind,u,t,off=0.):
    az=u2az(u);lo=t<TB;y=np.where(lo,Y0+(YB-Y0)*t/TB,0);psi=np.clip((t-TB)/(1-TB),0,1)*np.pi/2;r=radius(kind,az,np.where(lo,y,YB))
    s,c=np.sin(psi),np.cos(psi);r=np.where(lo,r,r*np.maximum(c,0)**.86);y=np.where(lo,y,YB+(YT-YB)*s);n=np.where(lo,1,c);r=r+off*n;y=y+off*np.where(lo,0,s);back=np.where(lo,0,s)*.012
    return np.stack([np.sin(az)*r,y,ZC+np.cos(az)*r-back],-1)
