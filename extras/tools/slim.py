import numpy as np, json, os
from PIL import Image, ImageFilter
import sky
D='../samurai-field/data/'
R={s['name']:s for s in json.load(open(D+'skies.json'))}
# dusk skies: finer JPEG so slow gradients do not break into blocks
for n in ('qwantani_dusk_2','belfast_sunset','wasteland_clouds'):
    a=sky.hdr(f'dl/sky/{n}_puresky.hdr'); H=a.shape[0]; t=a[:int(H*.53)]*R[n]['scale']; t=np.clip(t/(1+t),0,1)**(1/2.2)*255
    t+=np.random.default_rng(1).uniform(-.5,.5,t.shape[:2])[...,None]
    Image.fromarray((np.clip(t,0,255)+.5).astype(np.uint8)).save(D+f'sky/{n}.jpg',quality=95,subsampling=0,optimize=True); print(n,os.path.getsize(D+f'sky/{n}.jpg'))
os.makedirs('mid/full',exist_ok=True)
def keep(f):
    b='mid/full/'+f
    if not os.path.exists(b): open(b,'wb').write(open(D+'tex/'+f,'rb').read())
    return Image.open(b)
for f in ('periwinkle_plant_d.png','fern_02_d.png','pine_d.png','maple_d.png'):
    im=keep(f).convert('RGBA'); q=im.quantize(255,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.FLOYDSTEINBERG); q.save(D+'tex/'+f,optimize=True); print(f,os.path.getsize('mid/full/'+f),os.path.getsize(D+'tex/'+f),im.size)
for f,s,q in (('hero_d.jpg',2560,86),('hero_n.jpg',2560,86),('hero_r.jpg',2048,78)):
    im=keep(f); im.resize((s,s),Image.LANCZOS).save(D+'tex/'+f,quality=q,optimize=True); print(f,os.path.getsize(D+'tex/'+f))
