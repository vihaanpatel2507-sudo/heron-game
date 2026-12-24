import re,subprocess,io,sys,concurrent.futures as cf
from PIL import Image,ImageDraw
get=lambda u:subprocess.run(['curl','-sfL','-m','30','-A','scene-builder/1.0',u],capture_output=True).stdout
def one(p):
    try:
        t=get('https://grab3d.com/models/'+p+'/').decode('utf8','ignore'); m=re.search(r'property="og:image"[^>]*content="([^"]+)"',t) or re.search(r'content="([^"]+)"[^>]*property="og:image"',t)
        im=Image.open(io.BytesIO(get(m[1]))).convert('RGB'); tri=re.search(r'([\d,]+)\s*triangles',t); dl=sorted(set(re.findall(r'/dl/[^"\']+?\.glb',t))); return p,im,(tri[1] if tri else '?')+(' HD' if 'High Detail' in t[:200000] and '4K' in t else ''),dl
    except Exception as e: return p,None,str(e)[:30],[]
L=sys.argv[2:]
with cf.ThreadPoolExecutor(8) as ex: R=list(ex.map(one,L))
sh=Image.new('RGB',(5*330,((len(R)-1)//5+1)*215),'white'); d=ImageDraw.Draw(sh)
for k,(p,im,s,dl) in enumerate(R):
    x,y=k%5*330,k//5*215
    if im: im.thumbnail((325,185)); sh.paste(im,(x,y))
    d.text((x+4,y+190),p+'  '+s,fill='black'); print(p,s,dl)
sh.save(sys.argv[1])
