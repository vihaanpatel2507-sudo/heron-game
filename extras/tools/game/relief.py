import numpy as np,json
from PIL import Image,ImageDraw
D='/Users/vihaanpatel/Desktop/projects/Heron game/data/';m=json.load(open(D+'land.json'));N=m['size'];b=open(D+'land.bin','rb').read()
H=m['low']+np.frombuffer(b,np.uint16,N*N).reshape(N,N)*(m['high']-m['low'])/65535
gy,gx=np.gradient(H,10.);s=np.hypot(gx,gy);L=(0.6-gx*.7-gy*.7)/np.sqrt(1+gx**2+gy**2)
W=H<m['water'];rgb=np.zeros((N,N,3));t=np.clip((H-10)/600,0,1)[...,None]
rgb=(np.array([90,120,60])*(1-t)+np.array([190,175,140])*t)*np.clip(.35+L[...,None],.2,1.5);st=(s>.55)[...,None];rgb=np.where(st,rgb*[1.15,.75,.7],rgb);rgb[W]=[50,90,140]
c=N//2;R=230;im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)[c-R:c+R,c-R:c+R]).resize((1380,1380),Image.LANCZOS);d=ImageDraw.Draw(im);k=1380/(2*R)
for g in range(-2000,2001,500):
    p=(g/10+R)*k;d.line([(p,0),(p,1380)],fill=(255,255,255) if g==0 else (0,0,0));d.line([(0,p),(1380,p)],fill=(255,255,255) if g==0 else (0,0,0));d.text((p+3,3),f'x{g}',fill=(255,255,0));d.text((3,p+3),f'z{g}',fill=(255,255,0))
lv=[]
for z in range(-2000,2001,250):
    for x in range(-2000,2001,250):
        j=c+z//10;i=c+x//10;d.text(((x/10+R)*k-9,(z/10+R)*k+(12 if x%500==0 else -5)),f'{H[j,i]:.0f}',fill=(255,255,255))
im.save('shots/relief.png')
# flat, dry places: mean slope in a 90 m disc, away from home
from scipy.ndimage import uniform_filter as uf
f=uf(s,11);hv=np.sqrt(np.maximum(uf(H*H,11)-uf(H,11)**2,0));q=[]
for j in range(c-200,c+200,4):
    for i in range(c-200,c+200,4):
        if H[j,i]>14 and np.hypot(j-c,i-c)>25:q.append((hv[j,i],(i-c)*10,(j-c)*10,H[j,i],f[j,i]))
q.sort();out=[]
for a in q:
    if all(np.hypot(a[1]-o[1],a[2]-o[2])>220 for o in out):out.append(a)
    if len(out)>22:break
for o in out:print('flat spread %.1f  x%5d z%5d  high %.0f  slope %.2f'%o)
