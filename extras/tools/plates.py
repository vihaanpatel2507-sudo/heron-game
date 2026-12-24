# Turns a Heron Field frame into stacked SVG pictures: three for the whole view, one finer one around the samurai.
# plates.py <frame> <out-prefix>      reads mid/<frame>.png (1920x1200), writes <out-prefix>_{1,2,3,h}.svg
import sys,os,subprocess,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SP='/private/tmp/claude-501/s/530164220738/scratchpad/paint';BIN=SP+'/paint';CAP=int(os.environ.get('CAP',108000))
def lum(a):return a@np.array([.3,.6,.1],np.float32)
def run(T,W,passes,tag,start=None):
    h,w=W.shape;f=f'{SP}/{tag}';T.astype('<f4').tofile(f+'.t');W.astype('<f4').tofile(f+'.w');open(f+'.p','w').write('\n'.join(' '.join(map(str,p)) for p in passes))
    a=[BIN,str(w),str(h),f+'.t',f+'.w',f+'.p',f+'.o']
    if start is not None:start.astype('<f4').tofile(f+'.s');a+=[f+'.s']
    else:a+=['']
    if start is None:a=a[:-1]
    # REUSE=1 keeps the strokes already found and only writes the pictures out again
    if os.environ.get('REUSE') and os.path.exists(f+'.o') and os.path.exists(f+'.c')|(start is None):msg='kept'
    else:
        r=subprocess.run(a+([f+'.c'] if start is not None else []),capture_output=True,text=True)
        if r.returncode:raise SystemExit(r.stderr)
        msg=r.stderr.strip().split('\n')[-1]
    out=[];bg=None
    for l in open(f+'.o'):
        q=l.split()
        if q[0]=='B':bg=tuple(int(float(x)*255+.5) for x in q[1:])
        elif q[0]=='P':out.append((float(q[1]),float(q[2]),float(q[3]),[]))
        else:out[-1][3].append((int(q[0]),int(q[1]),int(q[2]),*map(float,q[3:])))
    return bg,out,msg
num=lambda a:str(int(a))
def join(p):
    s=''
    for x in p:
        t=num(x);s+=t if (not s or t[0]=='-') else ' '+t
    return s
def path(S,u):
    # strokes of one colour as one path: hop to the nearest next stroke, starting from whichever end is closer
    P=np.array([[a/u,b/u,c/u,d/u] for a,b,c,d in S]);P=np.round(P).astype(int);n=len(P);left=np.ones(n,bool);cur=np.array([0,0]);out=[]
    for _ in range(n):
        d0=np.abs(P[:,0]-cur[0])+np.abs(P[:,1]-cur[1]);d1=np.abs(P[:,2]-cur[0])+np.abs(P[:,3]-cur[1]);d=np.minimum(d0,d1).astype(float);d[~left]=1e9;i=int(d.argmin());left[i]=False
        a,b=(P[i,:2],P[i,2:]) if d0[i]<=d1[i] else (P[i,2:],P[i,:2]);v=b-a
        out.append('m'+join([a[0]-cur[0],a[1]-cur[1]])+('h0' if not v.any() else (' ' if v[0]>=0 else '')+join(v)));cur=b
    return ''.join(out)
hexc=lambda r,g,b:'#%02x%02x%02x'%(r,g,b)
def group(p,fid):
    w,soft,op,S=p
    if not S:return '',''
    u=max(.4,round(w*.2,2));by={}
    for s in S:by.setdefault(s[:3],[]).append(s[3:])
    f=''
    if soft>.7:sd=round(soft*.447/u,2);f=f'<filter id="{fid}" x="-9%" y="-9%" width="118%" height="118%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="{sd}"></feGaussianBlur></filter>'
    g=f'<g transform="scale({u})" stroke-width="{round(w/u,2)}" stroke-opacity="{op}"'+(f' filter="url(#{fid})"' if f else '')+'>'
    return f,g+''.join(f'<path stroke="{hexc(*c)}" d="{path(v,u)}"></path>' for c,v in by.items())+'</g>'
HEAD='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" stroke-linejoin="round">'
def fill(passes,cap,prefix,body=''):
    # as many strokes as fit: passes come best-first, so the tail is what goes
    defs='';out=body
    for i,p in enumerate(passes):
        f,g=group(p,f'{prefix}{i}')
        if len(defs)+len(out)+len(f)+len(g)+400>cap:
            lo,hi=0,len(p[3]);best=None
            while hi-lo>60:
                m=(lo+hi)//2;keep=p[3][:m];f2,g2=group((p[0],p[1],p[2],keep),f'{prefix}{i}')
                if len(defs)+len(out)+len(f2)+len(g2)+400>cap:hi=m
                else:lo=m;best=(f2,g2)
            if best:defs+=best[0];out+=best[1]
            break
        defs+=f;out+=g
    return defs,out
def grade(A):
    # keep the depth of the picture but hold the brightest parts back, so words stay readable on it
    L=lum(A);K=np.where(L<.40,L,.40+(L-.40)*.64);return np.clip(A*(K/np.maximum(L,1e-3))[...,None],0,1)
def main(name,out,hx=.815,hy=.62,hw=.135,hh=.46,bx=.075,by=.66,bh=.33):
    im=Image.open(f'mid/{name}.png').convert('RGB');A=np.asarray(im.resize((1440,900),Image.LANCZOS),np.float32)/255
    G=1.32 if 'night' in name else 1.;A=grade(np.clip(G*A+.45*(A-gaussian_filter(A,(1.1,1.1,0))),0,1))
    Y,X=np.mgrid[0:900,0:1440].astype(np.float32);x=X/1440;y=Y/900
    hero=np.clip(1.25-np.sqrt(((x-hx)/hw)**2+((y-hy)/hh)**2),0,1);side=.72+.5*np.clip((x-.55)/.2,0,1)+.35*np.clip((.26-x)/.1,0,1);det=np.clip(gaussian_filter(np.abs(lum(A)-gaussian_filter(lum(A),4)),6)*22,0,1);Wc=(side*(.55+.45*det)).astype(np.float32);W=(side*(.035+det)).astype(np.float32)
    soft=(1-.95*np.clip(hero*2.4,0,1))
    bg,a,m1=run(A,Wc,[(130,64,1,260,30,500,64),(64,31,1,150,15,1500,96),(30,14,1,90,7,3000,96)],out+'_a')
    cur=paintback(bg,a);_,a2,_=run(A,(Wc*.25+W),[(13,5.2,.95,46,3.4,7600,96)],out+'_a2',cur);cur=np.fromfile(f'{SP}/{out}_a2.c','<f4').reshape(900,1440,3)
    r=[];d,g=fill(a+a2,CAP,'a',f'<path fill="{hexc(*bg)}" d="M-900-900h3240v2700h-3240z"></path>');r.append(HEAD+f'<defs>{d}</defs>'+g+'</svg>');ms=[]
    for k,ps in [('b',[(6.6,2.3,.94,32,2,14500,80)]),('c',[(3.9,1.15,.94,24,1.4,14500,80)]),('d',[(2.6,.7,.92,18,1,15000,80)]),('e',[(1.8,.5,.9,14,.8,15500,80)])]:
        _,p,m=run(A,W*soft,ps,f'{out}_{k}',cur);cur=np.fromfile(f'{SP}/{out}_{k}.c','<f4').reshape(900,1440,3);ms.append(m.split('psnr')[-1]);d,g=fill(p,CAP,k);r.append(HEAD+f'<defs>{d}</defs>'+g+'</svg>')
    # him: finer still, opaque inside a soft oval, so the moving layer can bend it like cloth in the wind
    x0,x1,y0,y1=int((hx-hw*1.05)*1920),min(1920,int((hx+hw*1.05)*1920)),max(0,int((hy-hh*1.04)*1200)),1200;B=np.asarray(im.crop((x0,y0,x1,y1)),np.float32)/255;B=grade(np.clip(G*B+.4*(B-gaussian_filter(B,(.9,.9,0))),0,1));h,w=B.shape[:2];Yb,Xb=np.mgrid[0:h,0:w].astype(np.float32);u=(Xb+x0)/1920;v=(Yb+y0)/1200;q=np.clip(1.10-np.sqrt(((u-hx)/hw)**2+((v-hy)/hh)**2),0,1);body=np.clip(1.5-np.sqrt(((u-hx)/bx)**2+((v-by)/bh)**2),0,1);Wb=(np.clip(q*5,0,1)*(.16+1.5*np.clip(body*2.2,0,1)*(1+.9*(lum(B)<.3)))).astype(np.float32)
    bg2,e,m4=run(B,Wb,[(60,30,1,110,12,160,32),(24,11,1,60,6,560,40),(11,4.4,.96,36,3,1300,56),(5.6,1.9,.94,26,1.6,2900,64),(3.1,.95,.94,20,1.1,4400,72),(1.9,.55,.94,15,.8,6600,72)],out+'_h')
    d,g=fill(e,CAP,'h',f'<path fill="{hexc(*bg2)}" d="M0 0h{w}v{h+60}h-{w}z"></path>')
    mask=f'<filter id="hm" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"></feGaussianBlur></filter><mask id="k" maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="960"><ellipse cx="{round(hx*1440)}" cy="{round(hy*900)}" rx="{round(hw*1440*.90)}" ry="{round(hh*900*.93)}" fill="#fff" filter="url(#hm)"></ellipse></mask>'
    r.append(HEAD+f'<defs>{mask}{d}</defs><g mask="url(#k)"><g transform="translate({x0*.75} {y0*.75})scale(.75)">'+g+'</g></g></svg>')
    os.makedirs('mid/plates',exist_ok=True)
    for k,t in zip('12345h',r):open(f'mid/plates/{out}_{k}.svg','w').write(t)
    print(out,[len(t) for t in r],*ms,'|',m4,flush=True)
def paintback(bg,ps):
    # what the canvas looks like after the first passes, drawn the same way the painter counts it
    import ctypes;C=np.empty((900,1440,3),np.float32);C[:]=np.array(bg,np.float32)/255
    for w,soft,op,S in ps:
        for r,g,b,xa,ya,xb,yb in S:
            m=w/2+soft;a0,a1=max(0,int(min(xa,xb)-m)),min(1439,int(max(xa,xb)+m));b0,b1=max(0,int(min(ya,yb)-m)),min(899,int(max(ya,yb)+m))
            if a1<a0 or b1<b0:continue
            px=np.arange(a0,a1+1)+.5;py=(np.arange(b0,b1+1)+.5)[:,None];dx,dy=xb-xa,yb-ya;q=dx*dx+dy*dy;t=np.clip(((px-xa)*dx+(py-ya)*dy)/q,0,1) if q else 0;d=np.sqrt((px-xa-dx*t)**2+(py-ya-dy*t)**2);f=np.clip((m-d)/(2*soft),0,1);k=(f*f*(3-2*f)*op)[...,None];C[b0:b1+1,a0:a1+1]+=(np.array([r,g,b],np.float32)/255-C[b0:b1+1,a0:a1+1])*k
    return C
if __name__=='__main__':
    n,o=sys.argv[1:3];kw=dict(a.split('=') for a in sys.argv[3:] if '=' in a);main(n,o,**{k:float(v) for k,v in kw.items()})
