import json,subprocess,os,concurrent.futures as cf
UA='scene-builder/1.0'
def get(u): return subprocess.run(['curl','-sfL','-m','60','-A',UA,u],capture_output=True,check=True).stdout
def save(u,p):
    os.makedirs(os.path.dirname(p),exist_ok=True); r=subprocess.run(['curl','-sfL','--retry','2','-m','170','-A',UA,u,'-o',p]); return p,os.path.getsize(p) if r.returncode==0 else 'FAILED '+u
jobs=[('https://grab3d.com/dl/samurai-rigged/samurai-rigged.glb','dl/hero/samurai-rigged.glb'),('https://grab3d.com/dl/samurai/samurai.glb','dl/hero/samurai.glb')]
def model(n,r):
    f=json.loads(get('https://api.polyhaven.com/files/'+n))['gltf'][r]['gltf']; b=f'dl/models/{n}/'; return [(f['url'],b+n+'.gltf')]+[(v['url'],b+k) for k,v in f['include'].items()]
def tex(n,r):
    f=json.loads(get('https://api.polyhaven.com/files/'+n)); out=[]
    for k in ('Diffuse','nor_gl','Rough','arm','Displacement'):
        if k in f and r in f[k] and 'jpg' in f[k][r]: out.append((f[k][r]['jpg']['url'],f'dl/tex/{n}/{k}.jpg'))
    return out
def sky(n): return [(json.loads(get('https://api.polyhaven.com/files/'+n))['hdri']['4k']['hdr']['url'],f'dl/sky/{n}.hdr')]
M=[(n,'2k') for n in 'antique_katana_01 rock_moss_set_01 rock_moss_set_02 boulder_01'.split()]+[(n,'1k') for n in 'fern_02 dandelion_01 shrub_sorrel_01 periwinkle_plant dead_tree_trunk wooden_lantern_01 tree_stump_01 grass_medium_02'.split()]
T=[(n,'2k') for n in 'forest_ground_04 withered_grass brown_mud_leaves_01 aerial_rocks_02 rock_face_03 aerial_grass_rock'.split()]+[(n,'1k') for n in 'wool_boucle rough_linen fabric_leather_02 snow_field_aerial hessian_230 rusty_metal_02'.split()]
S='qwantani_dusk_2_puresky belfast_sunset_puresky wasteland_clouds_puresky table_mountain_1_puresky kloofendal_28d_misty_puresky kloofendal_48d_partly_cloudy_puresky kloppenheim_02_puresky kloofendal_overcast_puresky'.split()
with cf.ThreadPoolExecutor(10) as ex:
    for r in list(ex.map(lambda a:model(*a),M))+list(ex.map(lambda a:tex(*a),T))+list(ex.map(sky,S)): jobs+=r
    R=list(ex.map(lambda j:save(*j),jobs))
bad=[r for r in R if isinstance(r[1],str)]; print(len(R),'files',round(sum(r[1] for r in R if not isinstance(r[1],str))/1e6),'MB; failed:',bad)
