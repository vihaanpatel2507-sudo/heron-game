# Paints the twelve moments of his run side by side along the bottom of one SVG, each cut to his exact outline.
# The rest of that picture stays empty. runners.py day|dusk|night
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,binary_opening,binary_erosion,median_filter
import plates as P
src=open('trace3.py').read();a=src.index('def loops(');b=src.index('def outline(');exec(src[a:b])
CW,CH,N=252,614,12;W,H=480,675;X0,X1,Y0,Y1=35,395,93,675
def main(w):
    im=np.asarray(Image.open(f'mid/run_{w}.png').convert('RGB'),np.float32)/255;S=np.zeros((CH,CW*N,3),np.float32);M=np.zeros((CH,CW*N),np.float32)
    for i in range(N):
        k=im[Y0:Y1,i*W+X0:i*W+X1];q=im[H+Y0:H+Y1,i*W+X0:i*W+X1];al=np.clip(1-(q-k).mean(2),0,1);c=k/np.maximum(al,.25)[...,None]
        inn=binary_erosion(al>.9,iterations=2);md=median_filter(c,(5,5,1));hot=(P.lum(c)>P.lum(md)+.10)&(np.arange(Y1-Y0)[:,None]>70);c=np.where(hot[...,None],md,c);w0=inn.astype(np.float32);f=gaussian_filter(c*w0[...,None],(3,3,0))/np.maximum(gaussian_filter(w0,3),1e-3)[...,None];c=np.where(inn[...,None],c,f)
        r=lambda z,m='F':np.asarray(Image.fromarray(z,m).resize((CW,CH),Image.LANCZOS))
        S[:,i*CW:(i+1)*CW]=np.stack([r(c[...,e].astype(np.float32)) for e in range(3)],-1);M[:,i*CW:(i+1)*CW]=r(al.astype(np.float32))
    # the same light and colour he has in the still pictures at this hour
    ref=np.asarray(Image.open(f'mid/s_home_{w}.png').convert('RGB'),np.float32)/255;G=1.32 if w=='night' else 1.;ref=P.grade(np.clip(ref*G,0,1))[560:1120,1500:1630].reshape(-1,3);m=M>.8;T=np.clip(S,0,1);v=T[m]
    for e in range(3):
        lo,hi=np.percentile(v[:,e],[8,92]);a,b=np.percentile(ref[:,e],[8,92]);T[...,e]=np.clip((T[...,e]-lo)/(hi-lo+1e-4)*(b-a)*1.25+a,0,1)
    T=np.clip(T+.45*(T-gaussian_filter(T,(1.3,.8,0))),0,1).astype(np.float32);We=(gaussian_filter((M>.5).astype(np.float32),1.2)*1.3+.004).astype(np.float32);base=np.median(T[m],0);T[M<.2]=base
    bg,p,msg=P.run(T,We,[(26,12,1,80,8,300,32),(12,4.8,.96,44,4,1100,48),(6.2,2.1,.95,28,2,3000,64),(3.4,1.0,.94,20,1.2,5200,64),(2.1,.6,.94,15,.8,5500,64)],'run_'+w)
    clips='';fill='';total=0
    for i in range(N):
        mk=M[:,i*CW:(i+1)*CW]>.5;d=''
        for L in loops(binary_opening(mk,iterations=1)|(mk&(gaussian_filter(mk.astype(np.float32),1.5)>.45))):
            if len(L)<26:continue
            q=np.round((simple(L,.55)+[i*CW,0])*1).astype(int)
            if len(q)<4:continue
            r=np.diff(q,axis=0);d+=f'M{q[0][0]} {q[0][1]}l'+P.join(r[(r!=0).any(1)].reshape(-1).tolist())+'z'
        clips+=d
    clips=f'<clipPath id="c"><path clip-rule="evenodd" d="{clips}"></path></clipPath>'
    d,g=P.fill(p,P.CAP-len(clips)-900,'r',f'<path fill="{P.hexc(*bg)}" d="M0 0h{CW*N}v{CH}h-{CW*N}z"></path>')
    vh=round(CH/.28);s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {CW*N} {vh}" preserveAspectRatio="none" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs>{clips}{d}</defs><g transform="translate(0 {vh-CH})"><g clip-path="url(#c)">{g}</g><path fill="#f0f" d="M0 {CH-14}h30v14h-30z"></path></g></svg>'
    open(f'mid/plates/run_{w}.svg','w').write(s);print(w,len(s),len(clips),msg)
main(sys.argv[1])
