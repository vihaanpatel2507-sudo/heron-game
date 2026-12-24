from head import *
# ---------- colour: his skin, without helmet cord, war paint brows or beard
H2=CW//2;uu=(np.arange(H2)+.5)/CW+.5;tt=1-(np.arange(CH)+.5)/CH;UU,TT=np.meshgrid(uu,tt);AZ=u2az(UU);LOW=TT<TB;YP=np.where(LOW,Y0+(YB-Y0)*TT/TB,YB+(YT-YB)*np.sin(np.clip((TT-TB)/(1-TB),0,1)*np.pi/2))
SIDE=-1
def skin():
    c=take(COL,SIDE*np.minimum(AZ,2.3),YP);lim=tab(YP,AF);ok=(AZ<lim)&(YP>1.43)&(YP<1.5535)&LOW
    l=c@np.array([.3,.6,.1]);eye=((AZ-.262)/.135)**2+((YP-1.5275)/.0085)**2<1;nos=((AZ-.09)/.10)**2+((YP-1.4835)/.0055)**2<1
    bad=(l<.36)|(c[...,0]<c[...,2]*1.25);bad=GF(bad.astype(float),[4,4])>.06
    brow=(np.abs(AZ-.30)<.42)&(YP>1.5395)&(YP<1.5565);frown=(AZ<.12)&(YP>1.531)&(YP<1.5565);mou=(AZ<.40)&(YP>1.44)&(YP<1.4785)
    m=(ok&~(bad&~eye&~nos)&~brow&~frown&~mou).astype(float);m[GF(m,[2,2])<.5]=0
    f=pushpull(c,m);g=GF(m,[3,3])[...,None];f=f*g+np.stack([GF(f[...,i],[9,9]) for i in range(3)],-1)*(1-g)
    # even out the light that was painted into it
    big=np.stack([GF(f[...,i],[60,60]) for i in range(3)],-1);mean=np.array([.70,.465,.372]);f=f*(mean/big)**.62
    n=noise(CH,H2,1.1,3)*.012+noise(CH,H2,4,4)*.010+noise(CH,H2,16,5)*.012;return np.clip(f*(1+n[...,None]),0,1),m
if __name__=='__main__':
    f,m=skin();np.savez_compressed('skin.npz',f=f)
    im=np.concatenate([f[:,::-1],f,np.repeat(m[...,None],3,2)],1);Image.fromarray((im*255).astype(np.uint8)).save('../shots/skin.jpg',quality=92)
    # quick shaded look at the shapes
    out=[]
    for k in SH:
        n=420;g=np.zeros((n,n));xs=np.linspace(-.12,.12,n);ys=np.linspace(1.66,1.36,n)
        U,T=np.meshgrid(np.linspace(0,1,500),np.linspace(0,1,400));
        for rot in(0,.6):
            P3=surf(k,U,T);c,s=np.cos(rot),np.sin(rot);x=P3[...,0]*c+(P3[...,2]-ZC)*s;zz=-P3[...,0]*s+(P3[...,2]-ZC)*c;du=np.gradient(P3,axis=1);dt=np.gradient(P3,axis=0);nn=np.cross(du,dt);nn/=np.linalg.norm(nn,axis=-1,keepdims=True)+1e-12;L=np.array([.5,.6,.62]);sh=np.clip((nn@L),0,1)*.85+.12
            ix=((x+.13)/.26*n).astype(int);iy=((1.67-P3[...,1])/.34*n).astype(int);zb=np.full((n,n),-9.);im=np.zeros((n,n));o=np.argsort(zz.ravel());a,b=ix.ravel()[o],iy.ravel()[o];q=(a>=0)&(a<n-1)&(b>=0)&(b<n-1);v=sh.ravel()[o]
            for dx in(0,1):
                for dy in(0,1):im[b[q]+dy,a[q]+dx]=v[q]
            out.append(im)
    Image.fromarray((np.clip(np.concatenate(out,1),0,1)*255).astype(np.uint8)).save('../shots/heads.jpg',quality=90)
