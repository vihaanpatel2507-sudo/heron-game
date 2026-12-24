from face import *
S0,_=skin();X=AZ;Y=YP
mean=S0[60:200,300:].mean((0,1))
def mixc(c,to,k):return c*(1-k[...,None])+np.array(to)*k[...,None]
ST=noise(CH,H2,.9,11,14);ST2=noise(CH,H2,2.6,12,12);FN=noise(CH,H2,.8,13);MN=noise(CH,H2,6,14)
def eyes(c,h,lash,white=1.,tilt=.0010):
    ex=(X-.268)/.138;e2=np.clip(1-ex**2,0,1);yc=1.5262+tilt*ex;up=yc+h*e2**.62*(1-.10*ex);dn=yc-h*.50*e2**.8;ins=ss(-.0004,.0004,up-Y)*ss(-.0004,.0004,Y-dn)*(np.abs(ex)<1)
    zone=np.exp(-(np.abs(ex)/1.25)**4)*np.exp(-((Y-yc)/(h*1.9))**4);base=np.stack([GF(c[...,i],[7,14]) for i in range(3)],-1);base=base*.5+mean*.5*np.array([.93,.88,.86]);c=c*(1-zone[...,None])+base*zone[...,None]
    c=c*(1-.20*np.exp(-((Y-(up+.0032))/.0010)**2)*ss(1.05,.6,np.abs(ex)))[...,None]
    c=c*(1-.13*np.exp(-((Y-(dn-.0042))/.0022)**2)*ss(1.1,.3,np.abs(ex)))[...,None]
    w=np.ones_like(c)*np.array([.86,.81,.76])*white;w*=(1-.42*ss(.0030,.0,up-Y))[...,None]*(1-.25*np.abs(ex)**3)[...,None]
    dx=(X-.262)*.112;dy=Y-(yc+h*.13);d=np.hypot(dx,dy);w=mixc(w,[.085,.047,.030],ss(.0060,.0054,d));w=mixc(w,[.16,.09,.05],ss(.0048,.0034,d)*ss(.0020,.0029,d)*ss(.001,-.004,dy)*.6);w=mixc(w,[.012,.009,.008],ss(.0026,.0021,d));w=mixc(w,[.95,.95,.95],ss(.0009,.0005,np.hypot(dx+.0012,dy-.0016))*.9)
    c=c*(1-ins[...,None])+w*ins[...,None]
    c=mixc(c,[.035,.022,.018],np.exp(-((Y-up-.0002)/(lash))**2)*ss(1.06,.98,np.abs(ex))*.95);c=mixc(c,[.20,.10,.075],np.exp(-((Y-dn)/.0006)**2)*ss(1.05,.9,np.abs(ex))*.55)
    return mixc(c,[.66,.33,.27],ss(.0018,.0008,np.hypot((X-.150)*.115,Y-yc+.0004))*.6)
def brows(c,col,th,arch,a=.92,x0=.135,x1=.515):
    t=np.clip((X-x0)/(x1-x0),0,1);yc=1.5418+arch*np.sin(t*2.3)-.0010*t+.0006*ST2*0;w=th*(1-.68*t**1.6)*ss(0,.12,t)+1e-6;k=np.exp(-np.abs((Y-yc)/w)**2.6)*(X>x0-.01)*(X<x1+.03)*ss(x1+.03,x1-.05,X);k=np.clip(k*(.86+.16*noise(CH,H2,1.0,21,2.4)+.12*noise(CH,H2,2.0,22,2)),0,1)
    return mixc(c,col,k*a)
def lips(c,col,k):
    sm=.0016*(X/.22)**2;w=ss(.235,.17,X);up=1.4612+sm+(.0052-.0012*np.exp(-(X/.035)**2)+.0010*np.exp(-((X-.07)/.03)**2))*np.sqrt(np.clip(1-(X/.235)**2,0,1));dn=1.4604+sm-.0068*np.clip(1-(X/.21)**2,0,1)**.7;m=ss(-.0008,.0008,up-Y)*ss(-.0012,.0010,Y-dn)*w;c=mixc(c,col,m*k)
    c=c*(1+.10*np.exp(-((Y-1.4562)/.0014)**2)*ss(.10,.0,X)*k)[...,None];c=mixc(c,[.23,.10,.08],np.exp(-((Y-1.4609-sm)/.00075)**2)*ss(.255,.20,X)*.85)
    return c*(1-.16*np.exp(-((Y-1.4490)/.0024)**2)*ss(.17,.03,X))[...,None]
def hairline(kind):
    if kind=='woman' or kind=='lady':T=[(0,1.610),(.35,1.607),(.65,1.592),(.85,1.566),(.98,1.543),(1.10,1.512),(1.22,1.497),(1.34,1.510),(1.52,1.500),(1.75,1.476),(2.2,1.452),(3.2,1.447)]
    else:T=[(0,1.612),(.30,1.614),(.55,1.607),(.72,1.590),(.84,1.566),(.98,1.545),(1.08,1.518),(1.20,1.510),(1.34,1.528),(1.52,1.500),(1.72,1.474),(2.2,1.452),(3.2,1.450)]
    return np.interp(X,[a for a,_ in T],[b for _,b in T])
def hairmask(kind):
    if kind=='monk':return np.zeros_like(X)
    hl=hairline(kind);m=ss(-.0035,.0045,Y-hl+.0028*ST*.6+.0010*MN)
    if kind=='elder':m*=ss(.80,1.02,X+.05*MN*.3)*ss(1.628,1.600,Y+.004*MN)
    return m
HAIR={'man':[.030,.023,.020],'man2':[.036,.026,.020],'elder':[.60,.58,.55],'woman':[.026,.019,.018],'lady':[.30,.285,.27],'monk':[.1,.1,.1]}
def paint(kind):
    c=S0.copy();fem=kind in('woman','lady');old=kind in('elder','lady')
    if fem:g=np.stack([GF(c[...,i],[4,4]) for i in range(3)],-1);k=(1-np.exp(-((X-.09)/.12)**2)*np.exp(-((Y-1.4835)/.006)**2))[...,None]*.7;c=c*(1-k)+g*k;c=c*.72+mean*.28;c*=np.array([1.10,1.13,1.15])
    c=eyes(c,{'man':.0062,'man2':.0058,'elder':.0049,'woman':.0074,'lady':.0056,'monk':.0046}[kind],.0011 if fem else .0008,1.05 if fem else .97)
    red=np.exp(-((X-.50)/.20)**2)*np.exp(-((Y-1.492)/.014)**2);c=mixc(c,[.80,.40,.32],red*(.26 if fem else .13));c=mixc(c,[.74,.40,.31],np.exp(-(X/.09)**2)*np.exp(-((Y-1.490)/.008)**2)*.16);ear=np.exp(-((X-1.45)/.25)**2)*np.exp(-((Y-1.51)/.03)**2);c=mixc(c,[.72,.38,.29],ear*.25)
    c=lips(c,[.66,.315,.27] if kind=='woman' else [.62,.34,.285] if kind=='lady' else [.60,.335,.275],.70 if fem else .60)
    hc=np.array(HAIR[kind])
    if kind=='monk':c=brows(c,[.06,.045,.04],.0026,.0032)
    elif kind=='elder':c=brows(c,[.74,.72,.68],.0040,.0036,.95)
    elif fem:c=brows(c,hc*1.6,.0019,.0044,.85)
    else:c=brows(c,hc*1.3,.0031 if kind=='man' else .0037,.0030)
    if old:
        f=np.exp(-((X-(.235+(1.482-Y)*5.2))/.018)**2)*ss(1.447,1.460,Y)*ss(1.489,1.480,Y);w=f*.17
        for k,yy in enumerate((1.557,1.567,1.577)):w=w+.24*np.exp(-((Y-yy-.0012*np.sin(X*9+k))/.0009)**2)*ss(.62,.25,X+.04*MN)
        for k in(-1,0,1):w=w+.24*np.exp(-((Y-1.5262-k*(X-.40)*.030)/.0009)**2)*ss(.40,.44,X)*ss(.60,.50,X)
        w=w+.20*np.exp(-((Y-(1.5165-.004*((X-.26)/.12)**2*-1))/.0014)**2)*ss(.17,.05,np.abs(X-.27));c=c*(1-np.clip(w,0,.6))[...,None];c=c*(1-.030*(MN+.7*noise(CH,H2,13,77))[...,None]*np.array([.7,1,1]))
    if kind in('man','man2','monk'):
        z=ss(1.485,1.470,Y+.004*MN)*ss(1.395,1.42,Y)*ss(1.02,.80,X-(1.47-Y)*2.0)*(1-ss(.20,.10,X)*ss(1.455,1.458,Y)*ss(1.4675,1.4655,Y));c=mixc(c,[.24,.19,.175],z*np.clip(.10+.10*FN+.05*MN,0,.4)*(1.5 if kind=='man2' else .8))
    if kind in('man2','elder'):
        col=np.array([.045,.034,.03]) if kind=='man2' else np.array([.72,.70,.66]);mo=ss(1.4665,1.4695,Y+.010*X*0+.018*np.clip(X-.10,0,1))*ss(1.4800,1.4755,Y)*ss(.33,.24,X)*ss(.004,.03,X);go=ss(1.4475,1.4440,Y+.0012*ST)*ss(1.395,1.41,Y)*ss(.27,.13,X+(Y-1.43)*4);k=np.clip((mo+go)*(.85+.35*ST*.6),0,1);c=mixc(c,col,k*.92)
        if kind=='elder':jaw=ss(1.462,1.450,Y-.030*np.clip(X-.3,0,1))*ss(1.40,1.42,Y)*ss(1.15,.95,X)*ss(.2,.3,X);c=mixc(c,col,np.clip(jaw*(.55+.4*ST*.6),0,1)*.85)
    m=hairmask(kind);q=.42 if old else 1.;h=np.clip(1+q*(.30*ST+.28*ST2)+.10*MN,.35,2.2)[...,None]*hc;sh=.5+.5*np.sin(TT*31+X*1.5);h=h*(1+(.35 if not old else .12)*(sh**3)[...,None]);edge=GF(m,[5,5])*(1-m);c=c*(1-.35*edge)[...,None];c=c*(1-m[...,None])+h*m[...,None]
    if kind=='monk':z=ss(-.004,.010,Y-hairline('man'));c=mixc(c,[.42,.35,.32],z*np.clip(.22+.06*FN,0,1))
    # the ear's own picture: a plain warm patch is kept free at the back of the neck
    return np.clip(c,0,1),m
KINDS=['man','man2','elder','woman','lady','monk'];SHAPE={'man':'man','man2':'man','elder':'elder','woman':'woman','lady':'lady','monk':'man'}
def relief(kind,m):
    # fine bumps the mesh is too coarse for, as a normal picture
    r=radius(SHAPE[kind],AZ,np.where(LOW,YP,YB));d=np.where(LOW,r-GF(r,[7,7]),0)*.9+FN*.000028*(1-m)+noise(CH,H2,2.2,31)*.00005*(1-m)+(ST*.00034+ST2*.0005)*m
    full=np.concatenate([d[:,::-1],d],1);uf=(np.arange(CW)+.5)/CW;az=u2az(uf);mx=np.abs(np.gradient(az))*.108;gy=np.gradient(full,axis=0)/(.36/CH);gx=np.gradient(full,axis=1)/mx[None,:]
    n=np.stack([-gx,gy,np.ones_like(gx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
if __name__=='__main__':
    D=np.zeros((CH*3,CW*2,3));NN=np.zeros_like(D)
    for i,k in enumerate(KINDS):
        c,m=paint(k);x,y=(i%2)*CW,(i//2)*CH;full=np.concatenate([c[:,::-1],c],1)
        # nobody's face is quite even
        full=np.clip(full*(1+.018*noise(CH,CW,40,50+i)[...,None]),0,1);D[y:y+CH,x:x+CW]=full;NN[y:y+CH,x:x+CW]=relief(k,m)
    Image.fromarray((D*255+.5).astype(np.uint8)).save('people_d.jpg',quality=88,subsampling=0);Image.fromarray((NN*255+.5).astype(np.uint8)).resize((1024,1152),Image.LANCZOS).save('people_n.jpg',quality=86,subsampling=0)
    Image.fromarray((D[:, :]*255).astype(np.uint8)).resize((1536,1728),Image.LANCZOS).save('../shots/faces.jpg',quality=88);import os;print(os.path.getsize('people_d.jpg')//1024,os.path.getsize('people_n.jpg')//1024,'KB')
