# Susuki plume: a thin stem, a dozen drooping branches, each feathered with fine hairs.
from PIL import Image, ImageDraw, ImageFilter
import math, random
random.seed(4); W,H,S=256,704,4
im=Image.new('RGBA',(W*S,H*S),(214,196,160,0)); d=ImageDraw.Draw(im)
X=lambda x:(W/2-16+x*.86)*S; Y=lambda y:(H-y*.93)*S
def stem(t): return (10*math.sin(t*1.1)+34*max(0,t-.55)**1.5*2.0, t*660)
p=[stem(i/60) for i in range(61)]
for a,b in zip(p,p[1:]):
    f=a[1]/660; d.line([X(a[0]),Y(a[1]),X(b[0]),Y(b[1])],fill=(int(120+60*f),int(118+44*f),int(70+50*f),255),width=int(S*(3.6-2.2*f)))
br=[]
for i in range(30):
    t=.60+.40*(i/29)**.9; side=1 if i%2 else -1
    if random.random()<.3: side=1
    x0,y0=stem(t); L=random.uniform(110,170)*(1.05-.55*(t-.6)/.4); lean=random.uniform(.18,.42)*side+.12
    pts=[]
    for k in range(25):
        f=k/24; a=lean*(1+1.9*f*f); pts.append((x0+math.sin(a)*L*f, y0+L*f*(.92-.95*f*f*abs(a))))
    br.append(pts)
for pts in br:
    base=random.uniform(.82,1.05); c=lambda k,a:(min(255,int(226*base*k)),min(255,int(208*base*k)),min(255,int(174*base*k)),a)
    d.line([(X(x),Y(y)) for x,y in pts],fill=c(.8,210),width=int(1.7*S))
    for k in range(2,25):
        x,y=pts[k]; px,py=pts[k-1]; an=math.atan2(y-py,x-px)
        for _ in range(13):
            q=random.random(); xx=px+(x-px)*q; yy=py+(y-py)*q; b=an+random.choice([-1,1])*random.uniform(.25,.75); l=random.uniform(7,17)*(1-.35*k/24)
            d.line([X(xx),Y(yy),X(xx+math.cos(b)*l),Y(yy+math.sin(b)*l-l*.12)],fill=c(random.uniform(.86,1.12),random.randint(130,235)),width=max(1,int(S*.62)))
im=im.resize((W,H),Image.LANCZOS)
# carry colour under the clear parts so edges do not darken
rgb=Image.new('RGB',(W,H),(205,186,150)); rgb.paste(im.convert('RGB'),mask=im.split()[3].point(lambda v:255 if v>24 else 0)); r,g,b=rgb.split(); im=Image.merge('RGBA',(r,g,b,im.split()[3]))
im.save('../samurai-field/data/tex/plume_d.png',optimize=True)
bg=Image.new('RGB',(W*2,H),(60,72,60)); bg.paste(im,(0,0),im); bg.paste(Image.open('../samurai-field/data/tex/plume_d.png').split()[3],(W,0)); bg.save('mid/plume_view.png')
