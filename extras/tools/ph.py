# Sizes and shapes of Poly Haven assets, and a sheet of their preview pictures.
import json,sys,urllib.request,io,concurrent.futures as cf
from PIL import Image,ImageDraw
H={'User-Agent':'scene-builder/1.0'}
import subprocess
get=lambda u:subprocess.run(['curl','-sfL','-m','40','-H','User-Agent: scene-builder/1.0',u],capture_output=True,check=True).stdout
names=sys.argv[2:]
def one(n):
    f=json.loads(get('https://api.polyhaven.com/files/'+n)); i=json.loads(get('https://api.polyhaven.com/info/'+n)); s=''
    if 'gltf' in f:
        s=' '.join('%s:%.1fMB'%(r,(v['gltf']['size']+sum(x['size'] for x in v['gltf'].get('include',{}).values()))/1e6) for r,v in sorted(f['gltf'].items()) if r in('1k','2k'))
    elif 'hdri' in f: s=' '.join('%s:%.1fMB'%(r,v['hdr']['size']/1e6) for r,v in f['hdri'].items() if r in('2k','4k'))
    im=Image.open(io.BytesIO(get(f'https://cdn.polyhaven.com/asset_img/thumbs/{n}.png?height=200'))).convert('RGB') if True else None
    return n,s,i.get('polycount'),im
with cf.ThreadPoolExecutor(8) as ex: R=list(ex.map(lambda n:one(n),names))
cols=7; sh=Image.new('RGB',(cols*220,((len(R)-1)//cols+1)*235),'white'); d=ImageDraw.Draw(sh)
for k,(n,s,p,im) in enumerate(R):
    im.thumbnail((215,200)); x,y=k%cols*220,k//cols*235; sh.paste(im,(x,y)); d.text((x+3,y+203),n[:34],fill='black'); d.text((x+3,y+217),f'{p} {s}'[:36],fill='black'); print(n,p,s)
sh.save(sys.argv[1])
