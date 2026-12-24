import sys,json,struct
for f in sys.argv[1:]:
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);A=j['accessors']
    print('##',f.split('/')[-1],len(b),'ext',j.get('extensionsUsed'))
    for m in j.get('meshes',[]):
        for p in m['primitives']:
            a=A[p['attributes']['POSITION']];print('  mesh',m.get('name'),'tri',A[p['indices']]['count']//3,'v',a['count'],[round(x,2) for x in a['min']],[round(x,2) for x in a['max']],'mat',p.get('material'),list(p['attributes']))
    print('  mats',[(m.get('name'),m.get('alphaMode'),list(m.get('pbrMetallicRoughness',{}).items())[:3]) for m in j.get('materials',[])][:10]);print('  img',[(i.get('mimeType'),j['bufferViews'][i['bufferView']]['byteLength']) for i in j.get('images',[])])
    print('  skins',[len(s['joints']) for s in j.get('skins',[])])
    for a in j.get('animations',[]):print('   anim',a.get('name'),round(max(A[s['input']]['max'][0] for s in a['samplers']),2),len(a['channels']))
    if j.get('skins'):print('  joints',[j['nodes'][k].get('name') for k in j['skins'][0]['joints']])
