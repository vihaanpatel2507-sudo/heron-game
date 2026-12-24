# Turns a photographed HDR sky into a small picture the page can undo, and measures its sun and its light.
import numpy as np,json,sys,concurrent.futures as cf
from PIL import Image
def hdr(p):
    b=open(p,'rb').read(); i=b.index(b'\n\n')+2; e=b.index(b'\n',i); s=b[i:e].split(); H,W=int(s[1]),int(s[3]); a=np.frombuffer(b,np.uint8)[e+1:]; out=np.empty((H,W,4),np.uint8); k=0
    for y in range(H):
        k+=4
        for c in range(4):
            x=0
            while x<W:
                n=int(a[k])
                if n>128: out[y,x:x+n-128,c]=a[k+1]; x+=n-128; k+=2
                else: out[y,x:x+n,c]=a[k+1:k+1+n]; x+=n; k+=n+1
    return out[...,:3].astype(np.float32)*np.exp2(out[...,3:].astype(np.float32)-136)
def one(name):
    a=hdr(f'dl/sky/{name}_puresky.hdr'); H,W,_=a.shape; L=a@np.array([.2126,.7152,.0722],np.float32)
    up=L[:H//2+8]; v,u=np.mgrid[0:up.shape[0],0:W]; b=up.reshape(up.shape[0]//8,8,W//8,8).mean((1,3)); jy,jx=np.unravel_index(b.argmax(),b.shape)
    cy,cx=jy*8+4,jx*8+4; y0,y1=max(cy-24,0),min(cy+24,up.shape[0]); x=(np.arange(cx-24,cx+24))%W; w=up[y0:y1][:,x]; w=np.maximum(w-np.percentile(w,70),0)+1e-9
    sy=(w.sum(1)*np.arange(y0,y1)).sum()/w.sum(); sx=(w.sum(0)*np.arange(cx-24,cx+24)).sum()/w.sum()
    alt=90-(sy+.5)/H*180; az=((sx+.5)/W*360)%360
    el=(np.pi/2-(np.arange(H)+.5)/H*np.pi); dw=np.cos(el)*(np.pi/H)*(2*np.pi/W); sky=slice(0,H//2)
    # The sun's own light is kept apart from the sky's, so the page can cast real shadows with it.
    yy=(np.arange(H//2)-sy)*180/H; xx=((np.arange(W)-sx+W/2)%W-W/2)*360/W; near=(np.hypot(yy[:,None],xx[None]*np.cos(np.radians(max(alt,0))))<4)
    ring=np.median(a[sky][(np.hypot(yy[:,None],xx[None])<7)&~near],0); S=a[sky].copy(); sun=((np.maximum(S-ring,0)*near[...,None])*dw[sky][:,None,None]).sum((0,1)); S[near]=np.minimum(S[near],ring*6)
    amb=(S*(np.sin(el[sky])*dw[sky])[:,None,None]).sum((0,1))/np.pi
    hor=a[H//2-60:H//2-8].mean((0,)); med=float(np.median(L[sky])); s=.55/max(np.percentile(L[sky],60),1e-6)
    t=a[:int(H*.53)]*s; t=t/(1+t); im=Image.fromarray((np.clip(t,0,1)**(1/2.2)*255+.5).astype(np.uint8)); im.save(f'../samurai-field/data/sky/{name}.jpg',quality=88,subsampling=0,optimize=True); im.resize((1024,round(1024*im.height/im.width))).save(f'sky_{name}.jpg')
    return dict(name=name,alt=round(float(alt),2),az=round(float(az),2),scale=round(float(s),5),rows=round(im.height/H,5),sun=[round(float(x),4) for x in sun],ambient=[round(float(x),4) for x in amb])
if __name__=='__main__':
    N='qwantani_dusk_2 belfast_sunset wasteland_clouds table_mountain_1 kloofendal_28d_misty kloofendal_48d_partly_cloudy kloppenheim_02 kloofendal_overcast'.split()
    with cf.ProcessPoolExecutor(8) as ex: R=list(ex.map(one,N))
    for r in R: print(r)
    json.dump(R,open('../samurai-field/data/skies.json','w'),indent=1)
    w=Image.new('RGB',(1024*2,4*560)); 
    for k,r in enumerate(R): w.paste(Image.open(f"sky_{r['name']}.jpg"),(k%2*1024,k//2*560))
    w.save('skysheet.jpg',quality=80)
