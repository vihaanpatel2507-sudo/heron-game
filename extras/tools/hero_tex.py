# Red parade lacquer becomes worn dark iron, gold becomes aged bronze, the lacing oxblood; the painted detail stays.
from PIL import Image,ImageFilter
import numpy as np,json,struct,io,colorsys
b=open('dl/hero/samurai-rigged.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); o=28+n
I=[Image.open(io.BytesIO(b[o+j['bufferViews'][i['bufferView']].get('byteOffset',0):][:j['bufferViews'][i['bufferView']]['byteLength']])).convert('RGB') for i in j['images']]
a=np.asarray(I[1],np.float32)/255; mr=np.asarray(I[2],np.float32)/255; mx=a.max(2); mn=a.min(2); sat=(mx-mn)/np.maximum(mx,1e-3); r,g,bl=a[...,0],a[...,1],a[...,2]
ss=lambda a0,b0,x:(lambda t:t*t*(3-2*t))(np.clip((x-a0)/(b0-a0),0,1)); soft=lambda m,k:np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)),np.float32)/255
hue=np.where(mx==r,(g-bl)/np.maximum(mx-mn,1e-3),3.)   # 0 red, .5 orange, 1 yellow
red=ss(.62,.8,sat)*ss(.28,.12,np.abs(hue))*ss(.03,.1,mx); gold=ss(.25,.42,sat)*ss(.32,.5,hue)*(hue<1.3)*ss(.18,.34,mx)*(1-red)
skin=ss(.1,.2,sat)*ss(.6,.46,sat)*ss(.38,.5,mx)*(hue<.62)*(hue>-.3)*(1-gold)*(1-red); red,gold,skin=[soft(m,.8) for m in (red,gold,skin)]
fine=mx-np.asarray(Image.fromarray((mx*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)),np.float32)/255
rng=np.random.default_rng(4); noise=sum(np.asarray(Image.fromarray(rng.random((k,k)).astype(np.float32)).resize((2048,2048),Image.BICUBIC))*w for k,w in ((64,.4),(200,.35),(700,.25)))
L=mx; wear=ss(.05,.16,fine)*ss(.35,.6,noise)
iron=np.stack([.115+.13*L,.12+.135*L,.135+.15*L],-1)*(.75+.5*noise)[...,None]; iron=iron*(1-wear[...,None])+np.array([.42,.39,.35])*wear[...,None]
rust=ss(.58,.74,noise)*.55; iron=iron*(1-rust[...,None])+np.array([.24,.15,.1])*rust[...,None]*(.6+L[...,None])
cord=ss(.34,.2,mx)*red; ox=np.stack([.30+.35*L,.115+.1*L,.065+.05*L],-1)*(.75+.5*noise)[...,None]; plate=iron*(1-cord[...,None]*.8)+ox*cord[...,None]*.8
br=np.stack([.40*L+.03,.29*L+.03,.16*L+.03],-1)*(.55+.8*noise)[...,None]; gr=(a@np.array([.3,.59,.11],np.float32))[...,None]; cloth=(gr*.9+a*.1)*np.array([1.02,1.02,1.12])*1.25+np.array([.028,.028,.036]); sk=a*np.array([.9,.84,.8])
out=cloth; 
for m,c in ((red,plate),(gold,br),(skin,sk)): out=out*(1-m[...,None])+c*m[...,None]
Image.fromarray((out.clip(0,1)*255).astype(np.uint8)).save('../samurai-field/data/tex/hero_d.jpg',quality=90,subsampling=0)
I[0].save('../samurai-field/data/tex/hero_n.jpg',quality=90,subsampling=0)
rough=mr[...,1]; metal=mr[...,2]; rough=rough*(1-red)+red*np.clip(.42+.35*noise+cord*.3-wear*.1,0,1); rough=rough*(1-gold)+gold*(.38+.35*noise); cl=(1-red)*(1-gold)*(1-skin); rough=np.maximum(rough,cl*.82); metal=red*(1-cord)*(.25+.7*wear)+gold*.85+metal*(1-red)*(1-gold)*.2*(1-skin)
Image.fromarray((np.stack([red*(1-cord)*1.+gold*.8+skin*.5*0,rough,metal],-1).clip(0,1)*255).astype(np.uint8)).save('../samurai-field/data/tex/hero_r.jpg',quality=88,subsampling=0)
Image.fromarray((np.stack([skin,gold,red],-1).clip(0,1)*255).astype(np.uint8)).resize((1024,1024)).save('hero_mask.png')
