# Sizes the scanned pictures for the page and gives the leaves their cut-outs.
from PIL import Image,ImageFilter
import numpy as np,glob,os,concurrent.futures as cf
O='../samurai-field/data/tex/'; os.makedirs(O,exist_ok=True)
def solid(a,al):  # spread leaf colour outward so cut edges carry no dark rim
    im=Image.fromarray(a); m=Image.fromarray((al>140).astype(np.uint8)*255)
    acc=np.zeros(a.shape,np.float32); w=np.zeros(a.shape[:2],np.float32)
    for r in (2,6,20,60):
        b=np.asarray(Image.composite(im,Image.new('RGB',im.size),m).filter(ImageFilter.GaussianBlur(r)),np.float32); c=np.asarray(m.filter(ImageFilter.GaussianBlur(r)),np.float32)/255
        k=(c>.02)&(w==0); acc[k]=(b[k]/c[k][:,None]); w[k]=1
    acc[al>140]=a[al>140]; return acc.clip(0,255).astype(np.uint8)
def go(j):
    k=j[0]
    if k=='model':
        _,n,s=j; t=f'dl/models/{n}/textures/'; g=lambda q:(glob.glob(t+f'{n}_{q}_?k.jpg') or [None])[0]
        im=Image.open(g('diff')).convert('RGB').resize((s,s),Image.LANCZOS); al=glob.glob(f'dl/models/{n}/alpha.*')
        if al:
            a=np.asarray(Image.open(al[0]).convert('L').resize((s,s),Image.LANCZOS)); Image.fromarray(np.dstack([solid(np.asarray(im),a),a])).save(O+n+'_d.png',optimize=True)
        else: im.save(O+n+'_d.jpg',quality=86)
        Image.open(g('nor_gl')).convert('RGB').resize((s,s),Image.LANCZOS).save(O+n+'_n.jpg',quality=86,subsampling=0)
        r=g('arm')
        if r: r=Image.open(r).convert('RGB')
        else: q=Image.open(g('rough')).convert('L'); r=Image.merge('RGB',(Image.new('L',q.size,255),q,Image.new('L',q.size,0)))
        r.resize((s,s),Image.LANCZOS).save(O+n+'_r.jpg',quality=82)
    else:
        _,n,s=j; t=f'dl/tex/{n}/'; Image.open(t+'Diffuse.jpg').convert('RGB').resize((s,s),Image.LANCZOS).save(O+n+'_d.jpg',quality=84); Image.open(t+'nor_gl.jpg').convert('RGB').resize((s,s),Image.LANCZOS).save(O+n+'_n.jpg',quality=84,subsampling=0)
    return n
J=[('model',n,s) for n,s in dict(antique_katana_01=2048,boulder_01=1024,rock_moss_set_01=1024,rock_moss_set_02=1024,dandelion_01=512,fern_02=1024,periwinkle_plant=1024,shrub_sorrel_01=512,dead_tree_trunk=1024,tree_stump_01=1024,wooden_lantern_01=1024,grass_medium_02=1024).items()]+[('tex',n,s) for n,s in dict(forest_ground_04=1024,withered_grass=1024,brown_mud_leaves_01=1024,aerial_rocks_02=1024,rock_face_03=1024,aerial_grass_rock=1024,wool_boucle=1024,rough_linen=1024,fabric_leather_02=1024,snow_field_aerial=512,hessian_230=512,rusty_metal_02=1024).items()]
if __name__=='__main__':
    with cf.ProcessPoolExecutor(8) as ex: print(len(list(ex.map(go,J))))
