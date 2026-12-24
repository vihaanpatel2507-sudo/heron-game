# The distance he runs toward: sky, mountains, lake and forest, without the field. farplates.py day|dusk|night
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import plates as P
w=sys.argv[1];A=np.asarray(Image.open(f'mid/k_{w}_a.png').convert('RGB').resize((1440,900),Image.LANCZOS),np.float32)/255;A=P.grade(np.clip((1.32 if w=='night' else 1)*A+.45*(A-gaussian_filter(A,(1.1,1.1,0))),0,1))
Y,X=np.mgrid[0:900,0:1440].astype(np.float32);low=np.clip((640-Y)/50,0,1);det=np.clip(gaussian_filter(np.abs(P.lum(A)-gaussian_filter(P.lum(A),4)),6)*22,0,1);Wc=((.55+.45*det)*(.1+.9*low)).astype(np.float32);W=((.035+det)*low).astype(np.float32);t='far_'+w
bg,a,_=P.run(A,Wc,[(130,64,1,260,30,500,64),(64,31,1,150,15,1500,96),(30,14,1,90,7,2600,96)],t+'_a');cur=P.paintback(bg,a);out=[]
_,a2,_=P.run(A,Wc*.25*low+W,[(13,5.2,.95,46,3.4,6500,96)],t+'_a2',cur)
d,g=P.fill(a+a2,P.CAP,'a',f'<path fill="{P.hexc(*bg)}" d="M-900-900h3240v2700h-3240z"></path>');out.append((d,g));tag=t+'_a2'
for k,ps in [('b',(6.6,2.3,.94,32,2,14500,80)),('c',(3.6,1.05,.94,24,1.3,15000,80)),('d',(2.1,.6,.92,17,.9,15000,80))]:
    cur=np.fromfile(f'{P.SP}/{tag}.c','<f4').reshape(900,1440,3);tag=f'{t}_{k}';_,p,m=P.run(A,W,[ps],tag,cur);out.append(P.fill(p,P.CAP,k))
for i,(d,g) in enumerate(out):s=P.HEAD+f'<defs>{d}</defs>'+g+'</svg>';open(f'mid/plates/far_{w}_{i+1}.svg','w').write(s);print(w,i+1,len(s),m)
