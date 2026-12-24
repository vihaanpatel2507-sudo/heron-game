import json,struct,sys,io
from PIL import Image
for f in sys.argv[1:]:
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bin0=20+n+8
    print('==',f,j.get('extensionsUsed'),j['asset'])
    for m in j['meshes']:
        for p in m['primitives']: print(' mesh',m.get('name'),{k:j['accessors'][v]['count'] for k,v in p['attributes'].items()},'tri',j['accessors'][p['indices']]['count']//3 if 'indices' in p else None,'min',j['accessors'][p['attributes']['POSITION']].get('min'),'max',j['accessors'][p['attributes']['POSITION']].get('max'))
    print(' materials',json.dumps(j.get('materials'))[:700])
    for i,im in enumerate(j.get('images',[])):
        v=j['bufferViews'][im['bufferView']]; d=b[bin0+v.get('byteOffset',0):][:v['byteLength']]; I=Image.open(io.BytesIO(d)); print(' image',i,im.get('name'),im.get('mimeType'),I.size,len(d)); I.convert('RGB').resize((700,700)).save(f.replace('/','_')+f'_{i}.jpg')
    if j.get('skins'): print(' joints',[ (j['nodes'][k].get('name'),[round(x,3) for x in j['nodes'][k].get('translation',[0,0,0])]) for k in j['skins'][0]['joints']])
    print(' anims',[(a.get('name'),len(a['channels'])) for a in j.get('animations',[])])
