# Full-detail samurai + the skeleton of the rigged copy, helmet removed, colours remade.
import numpy as np,sys; sys.path.insert(0,'.')
from headcut import glb
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFilter
import os; D='../samurai-field/data/tex/'
j,A,I,im=glb('dl/hero/samurai.glb'); jr,R,_,_=glb('dl/hero/samurai-rigged.glb'); m=j['materials'][0]; src=lambda t:im[j['textures'][t['index']]['source']]
base,nor,mrg=src(m['pbrMetallicRoughness']['baseColorTexture']),src(m['normalTexture']),src(m['pbrMetallicRoughness']['metallicRoughnessTexture'])
P,N,UV=A['POSITION'].astype('f4'),A['NORMAL'].astype('f4'),A['TEXCOORD_0'].astype('f4'); d,k=cKDTree(R['POSITION']).query(P,workers=-1); print('skeleton match, metres: median %.4f worst %.4f'%(np.median(d),d.max()))
J=R['JOINTS_0'][k].astype('u1'); W=(R['WEIGHTS_0'][k]*255).round().astype('u1')
x,y,z=P.T; ys=[1.40,1.42,1.46,1.50,1.54,1.57]; a=np.interp(y,ys,[.12,.1,.076,.093,.0985,.094]); zc=np.interp(y,ys,[.05,.05,.05,.05,.042,.04]); b=np.interp(y,ys,[.13,.115,.11,.122,.11,.112])
keep=(y<1.405)|(((x/a)**2+((z-zc)/b)**2<1)&(y<1.566)&~((y>1.515)&((np.abs(x)>.071)|(z<.045)))&~((y>1.5)&(z<-.01))); T=I[keep[I].all(1)]; print('triangles',len(I),'->',len(T))
names=[jr['nodes'][n].get('name','') for n in jr['skins'][0]['joints']]; hand=np.isin(J[np.arange(len(J)),W.argmax(1)],[i for i,n in enumerate(names) if 'Hand' in n]); face=(y>1.40)&(y<1.57)&(z>.02)
S=4096; M=Image.new('L',(S,S)); dr=ImageDraw.Draw(M); F=(hand|face)[I].all(1); q=UV[I[F]]*S
for t in q: dr.polygon([tuple(v) for v in t],fill=255,outline=255)
np.savez('mid/hero.npz',T=T); 
for n,v in (('P',P),('N',N),('U',UV),('J',J),('W',W),('T',T.astype('u4'))): v.tofile(f'mid/{n}.raw')
where=np.asarray(M.filter(ImageFilter.MaxFilter(5)),np.float32)/255
c=np.asarray(base,np.float32)/255; mr=np.asarray(mrg,np.float32)/255; mx=c.max(2); mn=c.min(2); sat=(mx-mn)/np.maximum(mx,1e-3); r,g,bl=c[...,0],c[...,1],c[...,2]
def ss(a0,b0,x): t=np.clip((x-a0)/(b0-a0),0,1); return t*t*(3-2*t)
G=lambda v,k:np.asarray(Image.fromarray((v.clip(0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)),np.float32)/255
hue=np.where(mx==r,(g-bl)/np.maximum(mx-mn,1e-3),3.)
skin=where*ss(.12,.22,sat)*ss(.16,.3,mx)*(np.abs(hue)<1.2); red=ss(.42,.6,sat)*ss(.36,.2,np.abs(hue))*ss(.02,.07,mx)*(1-skin); gold=ss(.2,.36,sat)*ss(.3,.46,hue)*(hue<1.4)*ss(.14,.28,mx)*(1-red)*(1-skin)
shine=(1-skin)*ss(.12,.2,sat)*ss(.4,.25,np.abs(hue))*ss(.45,.6,mx)*(1-red)*(1-gold); red=np.maximum(red,shine); red,gold,skin=[G(v,1.) for v in (red,gold,skin)]
fine=mx-G(mx,14); rng=np.random.default_rng(4); noise=sum(np.asarray(Image.fromarray(rng.random((k,k)).astype(np.float32)).resize((S,S),Image.BICUBIC))*w for k,w in ((80,.35),(260,.35),(900,.3))).clip(0,1)
wear=ss(.06,.2,fine)*ss(.42,.62,noise)*red; L=np.minimum(mx,.75)
iron=np.stack([.085+.15*L,.09+.155*L,.105+.17*L],-1)*(.7+.6*noise)[...,None]; iron+= (np.array([.36,.34,.31])-iron)*wear[...,None]*.8
rust=ss(.56,.72,noise)*.5; iron+=(np.array([.2,.125,.08])*(.5+L[...,None])-iron)*rust[...,None]
cord=ss(.3,.18,mx)*red; ox=np.stack([.30+.3*L,.1+.1*L,.055+.05*L],-1)*(.7+.6*noise)[...,None]; plate=iron+(ox-iron)*cord[...,None]*.75
br=np.stack([.33*L+.035,.25*L+.032,.15*L+.027],-1)*(.5+.8*noise)[...,None]; gr=(c@np.array([.3,.59,.11],np.float32))[...,None]; cloth=gr*np.array([1.5,1.52,1.66])+np.array([.036,.036,.045]); sk=c*np.array([.86,.8,.77])
o=cloth
for v,q in ((red,plate),(gold,br),(skin,sk)): o=o+(q-o)*v[...,None]
to=lambda v:Image.fromarray((v.clip(0,1)*255).astype(np.uint8))
to(o).resize((3072,3072),Image.LANCZOS).save(D+'hero_d.jpg',quality=87,subsampling=0); nor.resize((3072,3072),Image.LANCZOS).save(D+'hero_n.jpg',quality=87,subsampling=0)
ro=mr[...,1]; ro=ro*(1-red)+red*np.clip(.4+.34*noise+cord*.35-wear*.1,0,1); ro=ro*(1-gold)+gold*(.36+.36*noise); ro=np.maximum(ro,(1-red)*(1-gold)*(1-skin)*.84); ro=ro*(1-skin)+skin*np.clip(ro,.5,.8); me=red*(1-cord)*(.2+.75*wear)+gold*.8
to(np.stack([red*(1-cord)+gold*.8+skin*.5,ro,me],-1)).resize((2048,2048),Image.LANCZOS).save(D+'hero_r.jpg',quality=86,subsampling=0)
