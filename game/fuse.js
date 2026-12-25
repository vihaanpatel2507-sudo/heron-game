// Many small things that never move on their own and wear the same surface are drawn in one go: the poles of a camp, the cords and rings
// of a saddle. What is left alone: anything see-through, anything that bends, and anything that carries data of its own.
import * as THREE from 'three'
const PLAIN=new Set(['position','normal','uv'])
export function fuse(root){if(!root)return 0;root.updateMatrixWorld(true);const back=root.matrixWorld.clone().invert(),sets=new Map;let saved=0
 root.traverse(o=>{if(!o.isMesh||o===root||o.isInstancedMesh||o.isSkinnedMesh||o.children.length||!o.visible||Array.isArray(o.material)||o.material.transparent||o.customDepthMaterial||o.morphTargetInfluences||!Object.keys(o.geometry.attributes).every(k=>PLAIN.has(k))||!o.geometry.attributes.normal)return
  const k=[o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,o.frustumCulled].join();sets.has(k)?sets.get(k).push(o):sets.set(k,[o])})
 for(const L of sets.values()){if(L.length<2)continue;let n=0,t=0;for(const o of L){const g=o.geometry;n+=g.attributes.position.count;t+=g.index?g.index.count:g.attributes.position.count}
  const P=new Float32Array(n*3),N=new Float32Array(n*3),T=new Float32Array(n*2),I=n<65536?new Uint16Array(t):new Uint32Array(t),m=new THREE.Matrix4,nm=new THREE.Matrix3,v=new THREE.Vector3;let a=0,e=0
  for(const o of L){const g=o.geometry,p=g.attributes.position,q=g.attributes.normal,u=g.attributes.uv,c=p.count;m.multiplyMatrices(back,o.matrixWorld);nm.getNormalMatrix(m);for(let i=0;i<c;i++){v.fromBufferAttribute(p,i).applyMatrix4(m).toArray(P,(a+i)*3);v.fromBufferAttribute(q,i).applyMatrix3(nm).normalize().toArray(N,(a+i)*3);if(u){T[(a+i)*2]=u.getX(i);T[(a+i)*2+1]=u.getY(i)}}
   // a mirrored piece has its triangles the other way round
   const k=g.index?g.index.count:c,flip=m.determinant()<0;for(let i=0;i<k;i++){const j=flip?i-i%3+(2-i%3):i;I[e+i]=a+(g.index?g.index.getX(j):j)}a+=c;e+=k}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(T,2));g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();const f=L[0],one=new THREE.Mesh(g,f.material);one.castShadow=f.castShadow;one.receiveShadow=f.receiveShadow;one.renderOrder=f.renderOrder;one.layers.mask=f.layers.mask;one.frustumCulled=f.frustumCulled;one.name='fused';for(const o of L){o.removeFromParent();o.geometry.dispose()}root.add(one);saved+=L.length-1}
 return saved}
