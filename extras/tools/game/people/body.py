from head import *
from paint import KINDS,SHAPE,hairmask
import paint as PT,struct,sys
R=rng(5);PARTS={}
SL=dict(atlas=0,hand=1,foot=2,main=3,under=4,obi=5,legs=6,over=7,head=8,straw=9,wood=10)
def norm(v):return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def grid(nu,nv):return np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1))
def tris(nu,nv):
    i=np.arange(nu)[None,:]+np.arange(nv)[:,None]*(nu+1);a,b,c,d=i,i+1,i+nu+1,i+nu+2;return np.stack([a,b,c,b,d,c],-1).reshape(-1,3)
class Part:
    def __init__(s):s.L=[]
    def add(s,P,I,uv,slot,W,shade=1.,out=None,keep=1.,wrap=None,N=None):
        sh=P.shape[:-1];p=P.reshape(-1,3);n=len(p)
        if N is None:
            f=np.cross(p[I[:,1]]-p[I[:,0]],p[I[:,2]]-p[I[:,0]])
            if out is not None:
                c=p[I].mean(1);o=out(c) if callable(out) else c-np.array(out)
                if (f*o).sum()<0:I=I[:,::-1];f=-f
            N=np.zeros_like(p)
            for k in range(3):np.add.at(N,I[:,k],f)
            if wrap:
                M=N.reshape(*sh,3);t=M[:,0]+M[:,-1];M[:,0]=M[:,-1]=t;N=M.reshape(-1,3)
            N=norm(N)
        wm=np.zeros((n,len(names)))
        for k,v in W.items():wm[:,names.index(k)]+=np.broadcast_to(v,sh).ravel()
        s.L.append(dict(P=p,N=N,I=I,U=np.broadcast_to(uv,sh+(2,)).reshape(-1,2),S=np.full(n,SL[slot] if isinstance(slot,str) else slot),W=wm,C=np.broadcast_to(shade,sh).ravel(),K=keep));return s
    def sheet(s,nu,nv,fn,slot,wf,uv=None,shade=None,out=None,wrap=False,keep=1.):
        U,V=grid(nu,nv);P=fn(U,V);
        if uv is None:uv=lambda U,V,P:np.stack([U,V],-1)
        return s.add(P,tris(nu,nv),uv(U,V,P),slot,wf(P,U,V),1. if shade is None else shade(U,V,P),out,keep,wrap)
def lerpw(x,K):
    # weights handed on from joint to joint along x
    out={};X0=[k[0] for k in K]
    for i,(x0,n) in enumerate(K):
        w=np.zeros_like(x)
        if i>0:w=np.where((x>=X0[i-1])&(x<x0),ss(X0[i-1],x0,x),w)
        if i<len(K)-1:w=np.where((x>=x0)&(x<X0[i+1]),1-ss(x0,X0[i+1],x),w)
        if i==0:w=np.where(x<x0,1.,w)
        if i==len(K)-1:w=np.where(x>=x0,1.,w)
        out[n]=out.get(n,0)+w
    return out
def bodyw(P,U=None,V=None,skirt=True):
    x,y=P[...,0],P[...,1];W=lerpw(y,[(.93,'Hips'),(1.06,'Spine02'),(1.18,'Spine01'),(1.30,'Spine')]);
    for sd,sg in(('Left',1),('Right',-1)):
        sh=ss(.055,.15,sg*x)*ss(1.24,1.33,y);ar=ss(.13,.20,sg*x)*ss(1.16,1.26,y)*.45
        for k in list(W):W[k]=W[k]*(1-sh*.6-ar*(1-sh*.6))
        W[sd+'Shoulder']=sh*.6;W[sd+'Arm']=ar*(1-sh*.6)
    if skirt:
        k=ss(.90,.66,y);kn=ss(.53,.38,y);hw=tab(y,[(.1,.24),(.45,.21),(.7,.17),(.9,.15)]);l=ss(-.62,.62,x/hw)
        for q in list(W):W[q]=W[q]*(1-k)
        for sd,f in(('Left',l),('Right',1-l)):W[sd+'UpLeg']=W.get(sd+'UpLeg',0)+k*f*(1-kn);W[sd+'Leg']=W.get(sd+'Leg',0)+k*f*kn
    return W
# the outline of a dressed body
TA=[(.08,.262),(.30,.262),(.45,.250),(.60,.228),(.75,.200),(.85,.178),(.93,.160),(1.00,.146),(1.08,.148),(1.18,.160),(1.27,.164),(1.315,.156),(1.345,.134),(1.367,.106),(1.385,.083),(1.405,.070)]
TBf=[(.08,.150),(.45,.140),(.75,.138),(.88,.128),(1.00,.112),(1.10,.116),(1.20,.122),(1.28,.112),(1.33,.094),(1.367,.078),(1.385,.071),(1.405,.066)]
TBb=[(.08,.150),(.45,.142),(.75,.142),(.88,.138),(1.00,.112),(1.10,.112),(1.20,.120),(1.29,.116),(1.34,.094),(1.367,.080),(1.385,.073),(1.405,.068)]
def zc(y):return tab(y,[(.1,.022),(.45,.036),(.8,.026),(1.0,.034),(1.2,.036),(1.33,.040),(1.40,.052)])
def torso(az,y,off=0.,fem=False,k=1.):
    a=tab(y,TA);bf=tab(y,TBf);bb=tab(y,TBb)
    if fem:a=a*tab(y,[(.1,.86),(.6,.90),(.86,.99),(1.0,.93),(1.2,.93),(1.33,.93),(1.40,.95)]);bf=bf*tab(y,[(.1,.92),(.95,1.0),(1.05,1.02),(1.17,1.10),(1.27,1.02),(1.4,.96)]);bb=bb*tab(y,[(.1,.92),(.85,1.02),(1.0,.96),(1.4,.97)])
    b=np.where(np.cos(az)>0,bf,bb);n=2.35;r=1/((np.abs(np.sin(az))/a)**n+(np.abs(np.cos(az))/b)**n)**(1/n);r=r*k+off;return np.stack([np.sin(az)*r,y+0*az,zc(y)+np.cos(az)*r],-1)
def fold(az,y,seed=0,hem=.1,waist=1.0,deep=1.):
    q=seed*1.7;A=(.0025+.0085*ss(waist,hem,y))*deep;f=.5*np.sin(5*az+1.3+q+1.8*np.sin(2.3*y+q))+.36*np.sin(9*az+.7+q+3*y)+.26*np.sin(14*az-2.1+q+5*y)+.13*np.sin(23*az+q*2+7*y)
    g=np.exp(-((y-waist)/.06)**2)*np.abs(np.sin(13*az+q))*.006;return A*f-g*.6,f
NECK=[(0,1.200),(.22,1.252),(.55,1.322),(.95,1.372),(1.5,1.392),(2.4,1.402),(3.1416,1.404)]
def ytop(az,d=0.):return np.interp(np.abs(az),[a for a,_ in NECK],[b for _,b in NECK])+d
CL=.27
def cuv(U,V,P):
    r=np.hypot(P[...,0],P[...,2]);a=np.unwrap(np.arctan2(P[...,0],P[...,2]-.03),axis=1);return np.stack([a*.17/CL,P[...,1]/CL],-1)
def kosode(name,hem,slot='main',fem=False,seed=0,nv=56,waist=.98,deep=1.):
    def fn(U,V):
        az=(U*2-1)*np.pi;yt=ytop(az);y=hem+(yt-hem)*V**.94;f,_=fold(az,y,seed,hem,waist,deep);k=ss(1.36,1.25,y);step=.010*ss(-.42,-.36,az)*ss(-.36+1.2,-.36,az)*ss(waist+.02,waist-.05,y);return torso(az,y,.012+f*k+step,fem)
    def sh(U,V,P):
        az=(U*2-1)*np.pi;y=P[...,1];_,f=fold(az,y,seed,hem,waist,deep);return np.clip(.84+.22*f*ss(1.3,.9,y),.45,1)*(1-.35*np.exp(-((y-waist)/.05)**2))*(1-.25*np.exp(-((np.abs(np.abs(az)-1.57))/.35)**2)*ss(1.10,1.22,y))
    PARTS[name]=Part().sheet(88,nv,fn,slot,bodyw,cuv,sh,(0,1,.03),True)
def strip(pts,nrm,w,th,slot,wf,n=3,uvs=1.,shade=1.,nv=None,taper=None):
    # a folded band laid along pts with outward direction nrm
    m=len(pts);t=norm(np.gradient(pts,axis=0));s=norm(np.cross(nrm,t));prof=[(-.5,-.4),(-.5,.45),(-.36,1.),(0,1.12),(.36,1.),(.5,.45),(.5,-.4)];P=np.zeros((m,len(prof),3))
    ww=w if taper is None else w*taper
    for i,(a,b) in enumerate(prof):P[:,i]=pts+s*(a*np.broadcast_to(ww,(m,)))[:,None]+nrm*(b*th)
    L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]);uv=np.stack([np.broadcast_to(np.array([p[0] for p in prof])*w/CL,(m,len(prof))),np.broadcast_to((L/CL)[:,None],(m,len(prof)))],-1)*uvs
    return P,tris(len(prof)-1,m-1),uv
def band(part,path,off,w,th,slot,fem=False,n=60,wf=bodyw,shade=1.):
    q=np.linspace(0,1,n);a=np.interp(q,[p[0] for p in path],[p[1] for p in path]);y=np.interp(q,[p[0] for p in path],[p[2] for p in path]);a,y=GF(a,1.5,mode='nearest') if n<8 else (a,y);P=torso(a,y,off,fem);e=1e-3;d1=torso(a+e,y,off,fem)-P;d2=torso(a,y+e,off,fem)-P;nn=norm(np.cross(d2,d1));c=P-np.stack([0*y,y,zc(y)],-1);nn*=np.sign((nn*c).sum(-1,keepdims=True))
    G,I,uv=strip(P,nn,w,th,slot,wf);part.add(G,I,uv,slot,wf(G),shade,out=lambda c:c-np.stack([0*c[:,0],c[:,1],0*c[:,0]+.03],-1));return part
def collar(name,slot='main',fem=False,off=.012,w=.042,dy=0.,low=1.02,th=.007,short=False):
    p=Part();N=NECK[::-1];
    under=[(-a,b+dy) for a,b in N]+[(.10,1.165+dy),(.20,1.10+dy)];top=[(a,b+dy) for a,b in N]+[(-.12,1.160+dy),(-.30,1.095+dy),(-.46,low)]
    if short:under=under[:-2]+[(.0,1.205+dy)];top=top[:-3]+[(.0,1.200+dy)]
    for path,o in((under,off+.001),(top,off+.007)):
        d=np.array(path);L=np.concatenate([[0],np.cumsum(np.hypot(np.diff(d[:,0])*.12,np.diff(d[:,1])))]);q=np.linspace(0,L[-1],70);A=GF(np.interp(q,L,d[:,0]),1.2,mode='nearest');Yy=GF(np.interp(q,L,d[:,1]),1.2,mode='nearest');band(p,[(i/69,A[i],Yy[i]) for i in range(70)],o,w,th,slot,fem,70)
    PARTS[name]=p
# ---- arms and sleeves, built on the left and mirrored
JS={'S':np.array([.105,1.335,.045]),'A':np.array([.180,1.322,.046]),'E':np.array([.317,1.091,.005]),'H':np.array([.4555,.8725,.082])}
def armline(t):
    K=np.array([0,.17,.60,1.0]);pts=np.array([JS['S'],JS['A'],JS['E'],JS['H']]);P=np.stack([np.interp(t,K,pts[:,i]) for i in range(3)],-1);return P
def armframe(t):
    e=.03;d=norm(armline(np.clip(t+e,0,1))-armline(np.clip(t-e,0,1)));dn=np.array([0,-1.,-.12]);dn=norm(dn-(d@dn)[...,None]*d);sd=np.cross(d,dn);return armline(t),d,dn,sd
def armw(t):return lerpw(t,[(.02,'LeftShoulder'),(.19,'LeftArm'),(.50,'LeftArm'),(.66,'LeftForeArm')])
def mirror(l):
    r=dict(l);r['P']=l['P']*[-1,1,1];r['N']=l['N']*[-1,1,1];r['I']=l['I'][:,::-1];W=np.zeros_like(l['W'])
    for i,n in enumerate(names):W[:,names.index(n.replace('Left','#').replace('Right','Left').replace('#','Right'))]=l['W'][:,i]
    r['W']=W;return r
def both(name):p=PARTS[name];p.L+= [mirror(l) for l in list(p.L)]
def sleeve(name,t1,bag,slot='main',r0=.074,off=0.,seed=0,nv=30,cuff=.0):
    def fn(U,V):
        a=U*2*np.pi;t=V*t1;c,d,dn,sd=armframe(t);b=bag*ss(.22,.62,t/t1*.95);ru=tab(t,[(0,r0*.60),(.08,r0*.70),(.17,r0*.80),(.30,r0*.86),(.45,r0*.84),(1,r0*.76)])+off;co,si=np.cos(a),np.sin(a);ru=ru*(1+.16*ss(.02,.16,t)*ss(.5,.25,t)*np.clip(co,0,1));down=np.where(co>0,ru+b,ru);w=ru*(1-.25*np.clip(co,0,1)*np.minimum(1,b/.08));f=(.0045*np.sin(a*3+t*26+seed)+.0035*np.sin(a*5-t*41+seed*2))*ss(.08,.3,t);sq=np.where(co>0,np.abs(co)**.75,-np.abs(co));return c+dn*(sq*down+f)[...,None]+sd*(si*(w+f))[...,None]
    def uv(U,V,P):return np.stack([U*.44/CL,V*t1*.62/CL],-1)
    def sh(U,V,P):a=U*2*np.pi;t=V*t1;return np.clip(.86+.10*np.sin(a*3+t*26+seed)+.06*np.sin(a*5-t*41+seed*2)-.22*np.clip(np.cos(a),0,1)*ss(.3,.05,t),.5,1)
    p=Part().sheet(26,nv,fn,slot,lambda P,U,V:armw(V*t1),uv,sh,lambda c:c-armline(np.clip((JS['A'][1]-c[:,1])/(JS['A'][1]-JS['H'][1])*.83+.17,0,1)),True);PARTS[name]=p;both(name)
def skinuv(U,V,P,cell=5,u0=.02,v0=.55,s=.10):return np.stack([(cell%2+u0+U*s)/2,(cell//2+1-(v0+V*s))/3],-1)
def arms():
    def fn(U,V):a=U*2*np.pi;t=.42+V*.585;c,d,dn,sd=armframe(t);r=tab(t,[(.42,.046),(.58,.042),(.72,.0415),(.90,.029),(1.005,.0265)]);return c+dn*(np.cos(a)*r)[...,None]+sd*(np.sin(a)*r)[...,None]
    PARTS['arms']=Part().sheet(14,12,fn,'atlas',lambda P,U,V:lerpw(.42+V*.585,[(.50,'LeftArm'),(.66,'LeftForeArm'),(.97,'LeftForeArm'),(1.03,'LeftHand')]),skinuv,None,lambda c:c-armline(np.clip((JS['A'][1]-c[:,1])/(JS['A'][1]-JS['H'][1])*.83+.17,0,1)),True);both('arms')
# ---- legs
LJ=np.array([[.105,.90,.03],[.121,.805,.029],[.170,.452,.044],[.201,.117,-.015]])
def legline(y):return np.stack([np.interp(-y,-LJ[:,1],LJ[:,i]) for i in range(3)],-1)
def legw(P,U,V):
    y=P[...,1];h=ss(.80,.92,y)*.8;k=lerpw(-y,[(-.54,'LeftUpLeg'),(-.38,'LeftLeg'),(-.15,'LeftLeg'),(-.09,'LeftFoot')]);W={q:v*(1-h) for q,v in k.items()};W['Hips']=h;return W
def leg(name,prof,slot,y0=.88,y1=.10,seed=0,wr=.0035,nv=40,shade=.9,keep=1.):
    def fn(U,V):a=U*2*np.pi;y=y0+(y1-y0)*V;c=legline(y);r=tab(y,prof)+wr*(np.sin(y*95+2.2*np.sin(a+seed))*.6+np.sin(y*47+a*2+seed)*.7)*ss(y0,y0-.1,y);back=.10*np.clip(-np.cos(a),0,1)*np.exp(-((y-.33)/.10)**2);return c+np.stack([np.sin(a)*r,0*r,np.cos(a)*r*(1+back)],-1)
    def sh(U,V,P):a=U*2*np.pi;y=P[...,1];return np.clip(shade+.12*np.sin(y*95+2.2*np.sin(a+seed))-.35*ss(.66,.80,y),.4,1)
    PARTS[name]=Part().sheet(24,nv,fn,slot,legw,lambda U,V,P:np.stack([U*.40/CL,P[...,1]/CL],-1),sh,lambda c:c-legline(c[:,1]),True,keep);both(name)
def hakama():
    p=Part()
    # one shell from the waistband to the middle of the thigh, over both legs, then a wide leg on each side
    def pl7(U):return np.abs(np.sin((U*2-1)*np.pi*7))**.6
    def wst(U,V):
        az=(U*2-1)*np.pi;y=.54+(1.045-.54)*V;pl=pl7(U);T=torso(az,y,.012+.010*(pl-.4)*ss(1.05,.95,y));lx=legline(y)[...,0];r=tab(y,[(.92,.062),(.80,.082),(.66,.112),(.54,.128)]);a=lx+.012+r+.008+.012*(pl-.5);b=r*1.06+.008+.012*(pl-.5);si,co=np.sin(az),np.cos(az)
        E=np.stack([a*np.sign(si)*np.abs(si)**.86,y,.037+b*np.sign(co)*np.abs(co)**.62],-1);k=ss(1.0,.76,y)[...,None];return T*(1-k)+E*k
    def ww(P,U,V):
        y=P[...,1];k=ss(.93,.64,y);s=ss(-.09,.09,P[...,0]);W={q:v*(1-k) for q,v in bodyw(P,U,V).items()};W['LeftUpLeg']=W.get('LeftUpLeg',0)+k*s;W['RightUpLeg']=W.get('RightUpLeg',0)+k*(1-s);return W
    p.sheet(112,22,wst,'legs',ww,cuv,lambda U,V,P:np.clip((.62+.38*pl7(U))*(1-.35*np.exp(-(P[...,0]/.05)**2)*ss(.72,.56,P[...,1])),.3,1),(0,.9,.03),True)
    def fn(U,V):a=U*2*np.pi;y=.66+(.115-.66)*V;c=legline(y);c=c+np.stack([.012+0*y,0*y,0*y],-1);r=tab(y,[(.66,.085),(.56,.124),(.35,.142),(.11,.155)]);pl=np.abs(np.sin(a*5+.3))**.6;r=r+.014*(pl-.5)*ss(.62,.45,y)+.006*np.sin(a*3+y*9)*ss(.60,.45,y);return c+np.stack([np.sin(a)*r,0*r,np.cos(a)*r*1.06],-1)
    q=Part().sheet(64,28,fn,'legs',legw,lambda U,V,P:np.stack([U*.9/CL,P[...,1]/CL],-1),lambda U,V,P:np.clip((.55+.45*np.abs(np.sin(U*2*np.pi*5+.3))**.6)*(1-.25*ss(.50,.60,P[...,1])),.3,1),lambda c:c-legline(c[:,1]),True);p.L+=q.L+[mirror(l) for l in q.L]
    PARTS['hakama']=p;band2(p,1.035,.022,.052,.006,'legs')
def band2(p,y,off,w,th,slot,fem=False,tilt=0.,n=72,shade=1.):
    q=np.linspace(-np.pi,np.pi,n+1);band(p,[(i/n,q[i],y+tilt*np.cos(q[i])) for i in range(n+1)],off,w,th,slot,fem,n+1,shade=shade);return p
def blob(p,c,r,slot,bone,nu=20,nv=12,uv=None,fn=None,shade=1.,rot=None):
    U,V=grid(nu,nv);a=U*2*np.pi;b=(V-.5)*np.pi;D=np.stack([np.cos(b)*np.sin(a),np.sin(b),np.cos(b)*np.cos(a)],-1);k=1. if fn is None else fn(a,b)[...,None];P=D*np.array(r)*k
    if rot is not None:P=P@np.array(rot).T
    P=P+np.array(c);p.add(P,tris(nu,nv),uv(U,V,P) if uv else np.stack([U*.3/CL,V*.15/CL],-1),slot,{bone:np.ones(U.shape)} if isinstance(bone,str) else bone(P),shade,tuple(c),wrap=True);return p
def rot(ax,an):
    c,s=np.cos(an),np.sin(an);return {'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax]
def tube(p,pts,r,slot,wf,nu=8,shade=1.,uvs=1.):
    pts=np.array(pts,float);m=len(pts);t=norm(np.gradient(pts,axis=0));up=np.array([0,1.,.01]);n=norm(np.cross(t,up));b=np.cross(t,n);U,V=grid(nu,m-1);a=U*2*np.pi;r=np.broadcast_to(np.asarray(r,float).reshape(-1,1),(m,nu+1));P=pts[:,None]+n[:,None]*(np.cos(a)*r)[...,None]+b[:,None]*(np.sin(a)*r)[...,None];L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))])
    p.add(P,tris(nu,m-1),np.stack([U*.12/CL*uvs,np.broadcast_to(L[:,None]/CL,U.shape)*uvs],-1),slot,wf(P),shade,lambda c:c-pts[np.argmin(np.linalg.norm(c[:,None]-pts[None],axis=2),1)],wrap=True);return p
hw=lambda P,U=None,V=None:{'Head':np.ones(P.shape[:-1])}
def smooth_path(k,n):
    k=np.array(k,float);t=np.linspace(0,1,len(k));q=np.linspace(0,1,n)
    from scipy.interpolate import CubicSpline
    return CubicSpline(t,k)(q)
# ---- heads
def headpart(kind):
    cell=KINDS.index(kind);sk=SHAPE[kind];fem=kind in('woman','lady');m=hairmask(kind);M=np.concatenate([m[:,::-1],m],1);M=GF(M,[7,7])
    def fn(U,V):
        x=np.clip((U*CW-.5).astype(int),0,CW-1);y=np.clip(((1-V)*CH-.5).astype(int),0,CH-1);h=M[y,x];az=u2az(U);vol=.0075+(.010*ss(.6,1.2,np.abs(az))*ss(.45,.60,V)+.006*ss(.6,.9,V) if fem else 0)+(.0015*np.sin(az*31)+.001*np.sin(az*17+V*8))*1.
        if kind=='elder':vol=vol*.8
        return surf(sk,U,V,h*vol)
    def wf(P,U,V):y=P[...,1];return lerpw(y+.0*V,[(1.345,'Spine'),(1.385,'neck'),(1.435,'Head')])
    def uv(U,V,P):return np.stack([(cell%2+.002+U*.996)/2,(cell//2+1-V)/3],-1)
    def sh(U,V,P):return np.clip(1-.35*ss(1.43,1.40,P[...,1])*ss(1.355,1.38,P[...,1])-.45*ss(1.385,1.35,P[...,1]),.4,1)
    p=Part().sheet(84,76,fn,'atlas',wf,uv,sh,(0,1.52,.02),True)
    huv=lambda s:(lambda U,V,P:np.stack([(cell%2+.03+U*.10)/2,(cell//2+1-(.66+V*.10*s))/3],-1))
    # ears
    for sg in(1,-1):
        if kind=='woman' or kind=='lady':pass
        U,V=grid(18,7);th=U*2*np.pi;prof=.0035+.0135*V*(.62-.38*np.cos(th))+.0035*np.exp(-((V-.86)/.12)**2)-.0065*np.exp(-((V-.42)/.22)**2);ey=.0305*np.where(np.sin(th)<0,.82,1.)*np.sin(th)*V;ez=-.0175*(np.cos(th))*V*(1-.18*np.sin(th))
        c=np.array([.0755,1.5125,.0125]);P=np.stack([c[0]+prof-.0*ez,c[1]+ey+.25*-ez*0,c[2]+ez+.18*ey*-1],-1);Q=P.copy();back=P.copy();back[...,0]=np.minimum(back[...,0]-.004,c[0]+.004+.35*(P[...,0]-c[0]));
        E=np.concatenate([P,back[::-1]],0);E[...,0]*=sg;cav=np.clip(1-.55*np.exp(-((V-.40)/.25)**2),.4,1);cav=np.concatenate([cav,np.full_like(cav,.7)],0);uv0=np.stack([(1+.02+np.concatenate([U,U])*.06)/2,(3-(.55+np.concatenate([V,V])*.06))/3],-1);p.add(E,tris(18,15),uv0,'atlas',hw(E),cav,lambda c0,sg=sg:np.stack([0*c0[:,0]+sg,0*c0[:,0],0*c0[:,0]],-1)*1.,wrap=True)
    if kind in('man','man2'):
        k=smooth_path([(0,1.640,-.060),(0,1.668,-.062),(0,1.684,-.040),(0,1.682,-.012),(0,1.674,.012)],16);tube(p,k,np.interp(np.linspace(0,1,16),[0,.18,.3,.85,1],[.017,.0125,.0135,.0145,.004]),'atlas',hw,12);p.L[-1]['U']=huv(1)(*grid(12,15),None).reshape(-1,2);tube(p,[(np.cos(a)*.0145,1.664+.006*np.sin(a)*0+q*.004,-.063+np.sin(a)*.0145) for q,a in zip(np.linspace(0,1,40),np.linspace(0,18.8,40))],.0021,'under',hw,6)
    if fem:
        q=p;p=Part();blob(p,(0,1.612,-.112),(.050,.044,.036),'atlas','Head',26,16,uv=huv(1.4),fn=lambda a,b:1+.05*np.sin(a*2+b*7)+.03*np.sin(a*9),shade=.95);tube(p,[(-.082,1.632,-.112),(0,1.622,-.118),(.084,1.610,-.112)],[.0024,.0024,.0016],'wood',hw,6);blob(p,(.090,1.609,-.112),(.008,.008,.008),'obi','Head',10,6);PARTS['bun_'+kind]=p;p=q
    if kind=='elder':
        def bd(U,V):a=(U-.5)*2.7;w=.036*(1-V**1.6*.88);d=.024*(1-V*.75);y=1.437-V*.105+.012*np.abs(U-.5)*2;return np.stack([np.sin(a)*w*(1+.05*np.sin(U*40+V*3)),y,ZC+.089-.014*V**2+np.cos(a)*d+.002*np.sin(U*55)],-1)
        p.sheet(26,14,bd,'atlas',hw,huv(1.),lambda U,V,P:np.clip(.82+.14*np.sin(U*55+V*4),.5,1),(0,1.39,.05));p.sheet(26,14,lambda U,V:bd(U,V)*[1,1,1]-np.array([0,0,.006]),'atlas',hw,huv(1.),lambda U,V,P:.6+0*U,lambda c:np.stack([0*c[:,0],0*c[:,0],0*c[:,0]-1],-1))
    PARTS['head_'+kind]=p
def scarf():
    p=Part()
    def fn(U,V):
        az=u2az(U);b=np.abs(az);lo=np.interp(b,[0,.7,1.0,1.3,2.0,3.2],[.672,.650,.585,.50,.33,.30]);t=lo+(1-lo)*V;f=.0025*np.sin(az*7+V*6)+.002*np.sin(az*13-V*9);edge=.004*np.exp(-(V/.05)**2);return surf('woman',U,t,.0195+f+edge+.008*ss(1.6,2.8,b)*ss(.95,.5,t))
    p.sheet(64,30,fn,'head',hw,lambda U,V,P:np.stack([u2az(U)*.10/CL,V*.28/CL],-1),lambda U,V,P:np.clip(.88+.12*np.sin(u2az(U)*7+V*6),.6,1),(0,1.53,.02),True)
    blob(p,(0,1.462,-.092),(.022,.016,.014),'head','Head',12,8)
    for sg in(1,-1):
        k=smooth_path([(sg*.006,1.462,-.096),(sg*.022,1.440,-.106),(sg*.030,1.405,-.112),(sg*.036,1.370,-.114)],10);G,I,uv=strip(k,np.tile([0,.1,-1.],(10,1)),.040,.003,'head',hw);p.add(G,I,uv,'head',{'Head':np.full(G.shape[:2],.6),'neck':np.full(G.shape[:2],.4)},.9,lambda c:np.stack([0*c[:,0],0*c[:,0],0*c[:,0]-1.],-1))
    PARTS['scarf']=p
def headband():
    p=Part()
    def fn(U,V):az=(U*2-1)*np.pi;a=V*2*np.pi;y=1.588-.018*(1-np.cos(az))/2;tw=.0022*np.sin(a*2+az*26);r=radius('man',az,np.minimum(y,YB))+.0135-.018*ss(1.565,1.60,y);return np.stack([np.sin(az)*(r+np.cos(a)*(.006+tw)),y+np.sin(a)*(.0115+tw),ZC+np.cos(az)*(r+np.cos(a)*(.006+tw))],-1)
    p.sheet(96,10,fn,'head',hw,lambda U,V,P:np.stack([U*.6/CL,V*.08/CL],-1),lambda U,V,P:np.clip(.85+.15*np.sin(V*4*np.pi+(U*2-1)*np.pi*26),.6,1),lambda c:c-np.stack([c[:,0]*.93,0*c[:,0]+1.58,(c[:,2]-ZC)*.93+ZC],-1));blob(p,(.066,1.588,.078),(.013,.013,.011),'head','Head',10,8)
    for sg in(1,-1):tube(p,smooth_path([(.068,1.588,.082),(.076+.006*sg,1.592+sg*.012,.092),(.082+.008*sg,1.590+sg*.026,.098)],7),np.linspace(.006,.003,7),'head',hw,6)
    PARTS['headband']=p
def kasa():
    p=Part();top=lambda U,V:np.stack([np.sin(U*2*np.pi)*(.004+V*.262),1.715-.118*V**1.12+.0015*np.sin(U*2*np.pi*24)*V,.012+np.cos(U*2*np.pi)*(.004+V*.262)],-1)
    ruv=lambda U,V,P:np.stack([U*24,V*13],-1)
    p.sheet(56,12,top,'straw',hw,ruv,lambda U,V,P:np.clip(.90+.10*np.cos(V*13*2*np.pi),.6,1),(0,1.4,0),True);p.sheet(40,5,lambda U,V:top(U,V)-np.array([0,.007,0]),'straw',hw,ruv,lambda U,V,P:.42+.2*V,(0,3,0),True)
    for sg in(1,-1):tube(p,smooth_path([(sg*.085,1.612,.015),(sg*.0875,1.54,.034),(sg*.074,1.455,.060),(sg*.028,1.412,.098),(0,1.404,.106)],18),.0024,'obi',hw,6)
    PARTS['kasa']=p
def build():
    for k in KINDS:headpart(k)
    kosode('short',.60,seed=1,nv=40,waist=.96);kosode('top',1.015,seed=1,nv=20,waist=.96,deep=.1);kosode('long',.105,seed=2,nv=64,waist=.96);kosode('kimono',.085,fem=True,seed=3,nv=64,waist=1.06,deep=.8);kosode('robe',.10,seed=4,nv=64,waist=.98,deep=1.35)
    collar('collar');collar('fcollar',fem=True);collar('inner','under',off=.007,w=.050,dy=.013,low=1.09,th=.005,short=True);collar('finner','under',fem=True,off=.007,w=.050,dy=.013,low=1.12,th=.005,short=True)
    PARTS['chest']=Part().sheet(20,12,lambda U,V:torso((U-.5)*1.9,1.13+V*.262,-.004),'atlas',bodyw,lambda U,V,P:skinuv(U,V,P,5,.02,.55,.09),lambda U,V,P:.78+0*U,(0,1.2,0))
    sleeve('sl_short',.72,.030,seed=1);sleeve('sl_long',.90,.105,seed=2);sleeve('sl_wide',.93,.185,r0=.076,seed=3,nv=34);sleeve('sl_in',.95,.010,'under',r0=.060,seed=4);arms()
    leg('trousers',[(.88,.10),(.75,.092),(.6,.080),(.47,.066),(.33,.064),(.2,.052),(.1,.046)],'legs',y1=.355,nv=28);leg('wraps',[(.405,.0700),(.33,.0705),(.2,.0585),(.13,.0545),(.1,.053)],'under',.405,.115,3,.002,16)
    leg('bare',[(.88,.09),(.6,.072),(.47,.057),(.33,.057),(.2,.041),(.10,.036)],'atlas',wr=0.,shade=.95)
    for l in PARTS['bare'].L:
        n=l['P'];l['U']=np.stack([(1+.02+(np.arctan2(n[:,0],n[:,2])/6.3+.5)*.08)/2,(3-(.52+n[:,1]*.10))/3],-1)
    hakama()
    p=Part();band2(p,.955,.021,.062,.007,'obi',tilt=-.012);blob(p,(0,.965,-.140),(.030,.026,.018),'obi','Hips',14,10)
    for sg in(1,-1):
        k=smooth_path([(sg*.01,.962,-.150),(sg*.045,.985,-.158),(sg*.080,.972,-.150),(sg*.055,.952,-.156),(sg*.01,.960,-.152)],16);G,I,uv=strip(k,np.tile([0,.05,-1.],(16,1)),.040,.006,'obi',None);p.add(G,I,uv,'obi',{'Hips':np.ones(G.shape[:2])},.85,lambda c:np.stack([0*c[:,0],0*c[:,0],0*c[:,0]-1.],-1))
        k=smooth_path([(sg*.008,.955,-.156),(sg*.020,.915,-.168),(sg*.028,.860,-.172),(sg*.032,.820,-.174)],10);G,I,uv=strip(k,np.tile([0,.05,-1.],(10,1)),.040,.004,'obi',None);p.add(G,I,uv,'obi',{'Hips':np.ones(G.shape[:2])},.9,lambda c:np.stack([0*c[:,0],0*c[:,0],0*c[:,0]-1.],-1))
    PARTS['obi']=p;PARTS['belt']=band2(Part(),.955,.020,.060,.006,'obi',tilt=-.012)
    p=Part();band2(p,1.072,.027,.128,.008,'obi',fem=True);band2(p,1.072,.037,.012,.006,'under',fem=True);fw=lambda P:{'Spine02':np.full(P.shape[:-1],.8),'Spine01':np.full(P.shape[:-1],.2)}
    blob(p,(0,1.090,-.150),(.098,.074,.044),'obi',fw,28,16,fn=lambda a,b:(np.abs(np.cos(b))**.25*.10+.90)*(1-.10*np.exp(-(np.sin(a)/.18)**2)),shade=.92);blob(p,(0,1.088,-.185),(.020,.050,.014),'obi',fw,12,8,shade=.8);PARTS['fobi']=p
    def ap(U,V):az=(U-.5)*1.9;y=.40+(.965-.40)*V;f,_=fold(az,y,7,.4,.97,.9);return torso(az,y,.030+f*.8+.004*np.abs(np.sin(az*9))*ss(.8,.97,y),True)
    p=Part().sheet(44,30,ap,'under',bodyw,cuv,lambda U,V,P:np.clip(.9+.2*fold((U-.5)*1.9,P[...,1],7,.4,.97,.9)[1],.5,1),(0,.8,0));band2(p,.975,.030,.030,.005,'under',fem=True);PARTS['apron']=p
    # an open coat over everything
    def co(U,V):az=.30+U*(2*np.pi-.60);y=.52+(ytop(np.minimum(az,2*np.pi-az),.004)-.52)*V;yt=1.392;y=.52+(np.where(np.minimum(az,2*np.pi-az)<1.2,np.interp(np.minimum(az,2*np.pi-az),[.3,.62,1.2],[1.352,1.368,1.386]),1.402)-.52)*V;f,_=fold(az,y,9,.5,1.5,1.0);return torso(az,y,.034+.016*ss(1.22,1.02,y)+f*ss(1.34,1.2,y)*.8+.014*ss(1.0,.55,y))
    p=Part().sheet(80,40,co,'over',bodyw,cuv,lambda U,V,P:np.clip(.88+.2*fold(.30+U*(2*np.pi-.60),P[...,1],9,.5,1.5,1.)[1],.5,1),(0,1,.03))
    for sg in(1,-1):
        n=60;q=np.linspace(0,1,n);y=np.interp(q,[0,.86,1],[.52,1.352,1.40]);a=np.interp(q,[0,.80,.86,.92,1],[.30,.30,.34,1.1,3.1416]);a=GF(a,2,mode='nearest');P0=torso(sg*a,y,.0)+0;o=.040+.016*ss(1.22,1.02,y)+.014*ss(1.0,.55,y);pts=torso(sg*a,y,o);nn=norm(pts-np.stack([0*y,y,zc(y)],-1));G,I,uv=strip(pts,nn,.048,.008,'over',None);p.add(G,I,uv,'over',bodyw(G),1.,lambda c:c-np.stack([0*c[:,0],c[:,1],0*c[:,0]+.03],-1))
    PARTS['coat']=p;sleeve('sl_coat',.86,.150,'over',r0=.090,seed=6)
    # a monk's sash over one shoulder
    p=Part();n=80;q=np.linspace(-np.pi,np.pi,n+1);
    def hang(P):return bodyw(P)
    yy=1.185+.175*np.sin(q)*np.where(np.cos(q)<0,1.0,1.0);yy=np.minimum(yy,1.352);G0=torso(q,yy,.030);nn=norm(G0-np.stack([0*yy,yy,zc(yy)],-1));G,I,uv=strip(G0,nn,.150,.007,'over',None);p.add(G,I,uv,'over',bodyw(G),.95,lambda c:c-np.stack([0*c[:,0],c[:,1],0*c[:,0]+.03],-1));PARTS['kesa']=p
    scarf();headband();kasa()
    # hands and feet come from the samurai himself
    for nm,slot,test,cut in(('hands','hand',lambda q:'Hand' in q,None),('feet','foot',lambda q:'Foot' in q or 'Toe' in q or q in('LeftLeg','RightLeg'),.150)):
        J0=[i for i,q in enumerate(names) if test(q)];ok=np.isin(BM,J0)
        if cut:ok&=P[:,1]<cut
        T=I0[ok[I0].all(1)];use,inv=np.unique(T,return_inverse=True);inv=inv.reshape(-1,3);W0=np.zeros((len(use),len(names)))
        for c in range(4):np.add.at(W0,(np.arange(len(use)),J[use,c]),W[use,c])
        p=Part();p.L.append(dict(P=P[use].copy(),N=N[use].copy(),I=inv,U=UV[use].copy(),S=np.full(len(use),SL[slot]),W=W0,C=np.ones(len(use)),K=1.));p.thin=(2600,500) if nm=='hands' else (3000,500);PARTS[nm]=p
from src import I as I0,main as BM
def save():
    meta={'joints':names,'parts':{}};out=bytearray()
    def put(a):
        o=len(out);out.extend(a.tobytes());out.extend(b'\0'*(-len(out)%4));return o
    for k,p in PARTS.items():
        n0=0;c={q:[] for q in'PNUSWC'};I=[]
        for l in p.L:
            for q in c:c[q].append(l[q])
            I.append(l['I']+n0);n0+=len(l['P'])
        c={q:np.concatenate(v) for q,v in c.items()};I=np.concatenate(I);w=c['W'];o=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,o,1);ww/=ww.sum(1,keepdims=True);assert np.isfinite(c['P']).all() and np.isfinite(ww).all(),k
        a,b,d=(c['P'][I[:,i]] for i in range(3));area=np.linalg.norm(np.cross(b-a,d-a),axis=1);I=I[area>1e-10]
        meta['parts'][k]=dict(n=n0,t=len(I),P=put(c['P'].astype('f4')),N=put(np.nan_to_num(c['N']).astype('f4')),U=put(c['U'].astype('f4')),S=put(c['S'].astype('u1')),C=put(c['C'].astype('f4')),J=put(o.astype('u1')),W=put(ww.astype('f4')),I=put(I.astype('u4')),thin=getattr(p,'thin',None))
    open('parts.bin','wb').write(out);json.dump(meta,open('parts.json','w'));print({k:v['t'] for k,v in meta['parts'].items()})
if __name__=='__main__':build();save()
