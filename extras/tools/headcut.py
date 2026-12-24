import json,struct,numpy as np,io
from PIL import Image,ImageDraw
def glb(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); o=28+n
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4',5122:'<i2',5120:'i1'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; st=v.get('byteStride') or np.dtype(t).itemsize*c
        base=np.frombuffer(b,np.uint8,v['byteLength'],o+v.get('byteOffset',0)); x=np.lib.stride_tricks.as_strided(base[a.get('byteOffset',0):],(a['count'],np.dtype(t).itemsize*c),(st,1)).copy().view(t).reshape(-1,c); return x/{'u1':255,'<u2':65535,'<i2':32767,'i1':127}[t] if a.get('normalized') else x
    im=[Image.open(io.BytesIO(b[o+j['bufferViews'][i['bufferView']].get('byteOffset',0):][:j['bufferViews'][i['bufferView']]['byteLength']])).convert('RGB') for i in j['images']]
    p=j['meshes'][0]['primitives'][0]; return j,{k:acc(v) for k,v in p['attributes'].items()},acc(p['indices']).reshape(-1,3),im
if __name__=='__main__':
    j,A,I,im=glb('dl/hero/samurai.glb'); P=A['POSITION']; uv=A['TEXCOORD_0']; base=im[0]; print([i.size for i in im],uv.min(0),uv.max(0),P.min(0),P.max(0)); T=np.asarray(base); S=T.shape[0]; c=T[(uv[:,1]*S).astype(int).clip(0,S-1),(uv[:,0]*S).astype(int).clip(0,S-1)]
    sh=Image.new('RGB',(4*480,2*480),'white'); d=ImageDraw.Draw(sh); k=0
    for y in (1.34,1.38,1.42,1.46,1.50,1.54,1.58):
        m=np.abs(P[:,1]-y)<.004; ox,oy=(k%4)*480+240,(k//4)*480+240
        for p,q in zip(P[m],c[m]): d.point((ox+p[0]*1100,oy+p[2]*1100),tuple(int(v) for v in q))
        d.text((ox-230,oy-230),f'y={y}  1 grid=.05m',fill='black')
        for g in range(-4,5): d.line((ox+g*55,oy+225,ox+g*55,oy+235),fill='grey'); d.line((ox-235,oy+g*55,ox-225,oy+g*55),fill='grey')
        k+=1
    m=np.abs(P[:,0])<.004; ox,oy=(k%4)*480+240,(k//4)*480
    for p,q in zip(P[m],c[m]): d.point((ox+p[2]*1100,oy+(1.76-p[1])*1100),tuple(int(v) for v in q))
    d.text((ox-230,oy+10),'side x=0, z right, top 1.76',fill='black')
    for g in range(9): d.line((ox-235,oy+g*55,ox-225,oy+g*55),fill='grey')
    sh.save('slices.png')
