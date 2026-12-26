// Sunlight for the open country. Close by, shadows are sharp where a thing touches the ground and soften with distance, as the sun's do.
// Further off a second, coarser shadow picture covers two hundred metres around him, so whole forests and villages throw real shadows.
import * as THREE from 'three'
import {U,shared} from '../js/kit.js'
const C=THREE.ShaderChunk,FN=1024,FS=210,FD=900
export const NEARD=230,SPAN=20/* the sharp shadow picture reaches this many metres to every side: 1024 dots over forty metres are four centimetres each */
const cmp=()=>{const t=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);t.compareFunction=THREE.LessEqualCompare;t.minFilter=t.magFilter=THREE.LinearFilter;return t}
export const FAR={uFarDep:{value:null},uSunDep:{value:null},uFarM:{value:new THREE.Matrix4},uSunM:{value:new THREE.Matrix4},uN2F:{value:new THREE.Matrix4},uFarOn:{value:0},uJit:{value:0},uShQ:{value:1}}
Object.assign(shared,FAR)
export const FARGL=`
#ifndef FARSH
#define FARSH
uniform highp sampler2DShadow uFarDep;uniform mat4 uFarM,uSunM;uniform float uFarOn;
#ifdef LITE
float farQ(vec3 q){vec2 e=abs(q.xy-.5);float s=textureLod(uFarDep,vec3(clamp(q.xy,0.,1.),q.z-.0008),0.);return mix(1.,mix(s,1.,smoothstep(.43,.498,max(e.x,e.y))),step(.5,uFarOn));}
#else
float farQ(vec3 q){vec2 e=abs(q.xy-.5);float m=max(e.x,e.y);if(m>.498||uFarOn<.5)return 1.;q.z-=.00055;const float t=1.15/${FN}.;float s=textureLod(uFarDep,vec3(q.xy+vec2(-t,-.4*t),q.z),0.)+textureLod(uFarDep,vec3(q.xy+vec2(.4*t,-t),q.z),0.)+textureLod(uFarDep,vec3(q.xy+vec2(t,.4*t),q.z),0.)+textureLod(uFarDep,vec3(q.xy+vec2(-.4*t,t),q.z),0.);return mix(s*.25,1.,smoothstep(.43,.498,m));}
#endif
float farAt(vec3 w){return farQ((uFarM*vec4(w,1.)).xyz);}
float farAt1(vec3 w){vec3 q=(uFarM*vec4(w,1.)).xyz;vec2 e=abs(q.xy-.5);if(max(e.x,e.y)>.498||uFarOn<.5)return 1.;return textureLod(uFarDep,vec3(q.xy,q.z-.0003),0.);}
float sunIn(vec3 w){vec2 e=abs((uSunM*vec4(w,1.)).xy-.5);return smoothstep(.5,.45,max(e.x,e.y));}
float farSun(vec3 w){float k=sunIn(w);return k>.999?1.:mix(farAt(w),1.,k);}
#endif
`
// ---- the shadow lookup every lit surface uses
{const s=C.shadowmap_pars_fragment,a=s.indexOf('float getShadow('),b=s.indexOf('vec2 cubeToUV(');C.shadowmap_pars_fragment=s.slice(0,a)+`
${FARGL}
 #if NUM_DIR_LIGHT_SHADOWS > 0
 uniform highp sampler2DShadow uSunDep;uniform mat4 uN2F;uniform float uJit,uShQ;
 #ifdef LITE
 // four looks at the shadow picture, written out one by one: the Windows translator unrolls loops that read pictures, again for every surface
 float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){vec3 c=shadowCoord.xyz/shadowCoord.w;vec2 e=abs(c.xy-.5);float k=smoothstep(.5,.45,max(e.x,e.y))*step(c.z,1.),a=fract(52.9829189*fract(dot(gl_FragCoord.xy+uJit*5.588238,vec2(.06711056,.00583715))))*6.2831853,z=c.z-.045/${NEARD}.;vec2 o=vec2(cos(a),sin(a))*1.25/shadowMapSize.x,r=vec2(-o.y,o.x);
  float s=mix(1.,.25*(textureLod(uSunDep,vec3(c.xy+o,z),0.)+textureLod(uSunDep,vec3(c.xy-o,z),0.)+textureLod(uSunDep,vec3(c.xy+r,z),0.)+textureLod(uSunDep,vec3(c.xy-r,z),0.)),k);
  #ifndef SUNMASK
  s*=mix(farQ((uN2F*vec4(c,1.)).xyz),1.,k);
  #endif
  return s;}
 #else
 float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){vec3 c=shadowCoord.xyz/shadowCoord.w;vec2 e=abs(c.xy-.5);float s=1.,k=smoothstep(.5,.45,max(e.x,e.y));
  if(k>0.&&c.z<1.){float t=1./shadowMapSize.x,j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uJit*5.588238,vec2(.06711056,.00583715))))*6.2831853,zb=0.,nb=0.;float TW=${(SPAN*2).toFixed(1)}/shadowMapSize.x,RM=.40/TW;
   for(int i=0;i<6;i++){if(uShQ<.5)break;float r=(float(i)+.6)/6.*RM,a=j+float(i)*2.39996;float z=unpackRGBAToDepth(textureLod(shadowMap,c.xy+vec2(cos(a),sin(a))*r*t,0.));if(z<c.z-(.03+r*TW*.45)/${NEARD}.){zb+=z;nb+=1.;}}
   if(nb>0.){float r=clamp((c.z-zb/nb)*${NEARD}.*.020/TW,1.25,RM);s=0.;for(int i=0;i<8;i++){float q=sqrt((float(i)+.5)/8.)*r,a=j+float(i)*2.39996;s+=textureLod(uSunDep,vec3(c.xy+vec2(cos(a),sin(a))*q*t,c.z-(.006+q*TW*.42)/${NEARD}.),0.);}s*=.125;}else if(uShQ<.5){s=0.;for(int i=0;i<4;i++){float a=j+float(i)*1.5708;s+=.25*textureLod(uSunDep,vec3(c.xy+vec2(cos(a),sin(a))*1.6*t,c.z-.045/${NEARD}.),0.);}}else s=textureLod(uSunDep,vec3(c.xy,c.z-.006/${NEARD}.),0.);
   s=mix(1.,s,k);}
  #ifndef SUNMASK
  if(k<1.)s*=mix(farQ((uN2F*vec4(c,1.)).xyz),1.,k);
  #endif
  return s;}
 #endif
 #endif
`+s.slice(b)
 if(a<0||b<0)console.error('shadow patch')}
// ---- the mirrored sky every lit surface looks at. The same as three.js does it, but without a jump around the reading of the picture, and with
// the size said outright: a reading that has to work out its size by itself may not stand behind a jump in Direct3D, so everything around it
// is worked out for every dot, in every one of the forty programs. In the light version one size is taken instead of a blend of two
{const s=C.cube_uv_reflection_fragment,a=s.indexOf('float getFace('),b=s.indexOf('#define cubeUV_r0'),c=s.indexOf('vec4 textureCubeUV(');if(a<0||b<0||c<0)console.error('sky patch');else C.cube_uv_reflection_fragment=s.slice(0,a)+`
 vec3 bilinearCubeUV(sampler2D envMap,vec3 d,float mipInt){vec3 a=abs(d);bool X=a.x>a.z&&a.x>a.y,Z=!(a.x>a.z)&&a.z>a.y;float face=X?(d.x>0.?0.:3.):Z?(d.z>0.?2.:5.):(d.y>0.?1.:4.);
  vec2 q=X?vec2(d.x>0.?d.z:-d.z,d.y)/a.x:Z?vec2(d.z>0.?-d.x:d.x,d.y)/a.z:vec2(-d.x,d.y>0.?-d.z:d.z)/a.y;
  float fi=max(cubeUV_minMipLevel-mipInt,0.),size=exp2(max(mipInt,cubeUV_minMipLevel)),low=step(2.5,face);vec2 uv=(.5*(q+1.))*(size-2.)+1.;uv.y+=low*size;uv.x+=(face-3.*low)*size+fi*3.*cubeUV_minTileSize;uv.y+=4.*(exp2(CUBEUV_MAX_MIP)-size);return textureLod(envMap,uv*vec2(CUBEUV_TEXEL_WIDTH,CUBEUV_TEXEL_HEIGHT),0.).rgb;}
 `+s.slice(b,c)+`
 vec4 textureCubeUV(sampler2D envMap,vec3 sampleDir,float roughness){float mip=clamp(roughnessToMip(roughness),cubeUV_m0,CUBEUV_MAX_MIP);
 #ifdef LITE
  return vec4(bilinearCubeUV(envMap,sampleDir,floor(mip+.5)),1.);
 #else
  float f=fract(mip),i=floor(mip);return vec4(mix(bilinearCubeUV(envMap,sampleDir,i),bilinearCubeUV(envMap,sampleDir,i+1.),f),1.);
 #endif
 }
#endif`}
// said once, when it is known what the chip can carry and before the first surface is made
export const lighter=gl=>{const put=gl.shaderSource;gl.shaderSource=function(h,s){return put.call(this,h,s.replace(/^(#version[^\n]*\n)?/,'$1#define LITE\n'))}}
// ---- leaf edges: a dot is either leaf or air, by a throw of the dice that changes with every picture; gathered together that is a soft edge
C.alphatest_fragment=`#ifdef ALPHA_TO_COVERAGE
 {
 #ifdef USE_ALPHATEST
 diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),1e-3)+.5,0.,1.);
 #endif
 #ifdef NEARFADE
 diffuseColor.a*=smoothstep(1.1,4.2,length(vFogV));
 #endif
 if(diffuseColor.a<=.02+.96*fract(52.9829189*fract(dot(gl_FragCoord.xy+uJitA*5.588238,vec2(.06711056,.00583715)))))discard;diffuseColor.a=1.;}
#else
 #ifdef USE_ALPHATEST
 if(diffuseColor.a<alphaTest)discard;
 #endif
#endif`
shared.uJitA=FAR.uJit;C.alphatest_pars_fragment=C.alphatest_pars_fragment+'\n#ifdef ALPHA_TO_COVERAGE\nuniform float uJitA;\n#endif\n'
// ---- photographs a little sharper than one picture alone could bear; gathering several pictures takes the shimmer away again
const BIAS='-.6';C.map_fragment=C.map_fragment.replace('texture2D( map, vMapUv )',`texture2D( map, vMapUv, ${BIAS} )`);C.normal_fragment_maps=C.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )',`texture2D( normalMap, vNormalMapUv, ${BIAS} )`)
export function makeLight(G){
 const {renderer,scene,sky,land,woods,built}=G,sun=sky.light,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter},{A,F,KIND,around}=woods
 {const n=sun.shadow.mapSize.x,d=cmp();sun.shadow.map=new THREE.WebGLRenderTarget(n,n,{...near,depthTexture:d});d.image.width=d.image.height=n;FAR.uSunDep.value=d;FAR.uSunM.value=sun.shadow.matrix}
 // ---- trees between him and the sun throw their shadow even when they stand behind the camera; the lighter model is enough for that
 const CAP=420,hid=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),dep=m=>new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,...(m?{map:m,alphaTest:.45,side:THREE.DoubleSide}:{})}),pool=(g,map)=>{const m=new THREE.InstancedMesh(g,hid,CAP);m.n=0;m.count=1;m.castShadow=true;m.frustumCulled=false;m.customDepthMaterial=dep(map);m.onBeforeShadow=()=>{m.count=m.n};m.onBeforeRender=()=>{m.count=0};m.userData.keep=true;scene.add(m);return m},P=KIND.map(q=>[pool(q.w1),pool(q.l1,q.map)])
 const at=V(1e9),lastD=V(),ax=V(),ay=V(),p=V(),m4=new THREE.Matrix4,qt=new THREE.Quaternion,Y=V(0,1),pos=V(),siz=V(),R=SPAN
 const casters=()=>{const t=sun.target.position,d=U.sunDir.value;if(at.distanceTo(t)<2&&lastD.distanceTo(d)<.004)return;at.copy(t);lastD.copy(d);ax.set(d.z,0,-d.x).normalize();ay.crossVectors(d,ax);for(const k of P)k[0].n=k[1].n=0;const reach=Math.min(150,R*1.5+20/Math.max(d.y,.1)+16);
  around(t.x,t.z,reach,(i,o)=>{if(!(A[o+3]>0))return;const K=KIND[A[o+6]],q=P[A[o+6]],s=A[o+3],r=K.rad*s*A[o+4]+.5,h=K.top*s;p.set(A[o]-t.x,A[o+1]-t.y,A[o+2]-t.z);const a=p.dot(ax),b=p.dot(ay);if(Math.abs(a)>R+r||b-r*Math.abs(d.y)>R||b+h*ay.y+r*Math.abs(d.y)<-R)return;if(q[0].n>=CAP)return;const e=s*A[o+4];m4.compose(pos.set(A[o],A[o+1],A[o+2]),qt.setFromAxisAngle(Y,A[o+5]),siz.set(e,s,e));for(const m of q)m4.toArray(m.instanceMatrix.array,m.n*16);q[0].n=++q[1].n})
  for(const k of P)for(const m of k){m.visible=m.n>0;if(m.n){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.n*16);m.instanceMatrix.needsUpdate=true}}}
 // ---- the wide shadow picture: every tree as its own photograph turned to the sun, every building as a simple copy
 const rt=new THREE.WebGLRenderTarget(FN,FN,{format:THREE.RedFormat,type:THREE.UnsignedByteType,...near,depthTexture:cmp()});FAR.uFarDep.value=rt.depthTexture
 const fs=new THREE.Scene,cam=new THREE.OrthographicCamera(-FS,FS,FS,-FS,1,FD),quad=new THREE.PlaneGeometry(1,1).translate(0,.5,0),g=new THREE.InstancedBufferGeometry,TC=6000,ia=new THREE.InstancedBufferAttribute(new Float32Array(TC*4),4).setUsage(THREE.DynamicDrawUsage),ib=new THREE.InstancedBufferAttribute(new Float32Array(TC*3),3).setUsage(THREE.DynamicDrawUsage);for(const n of['position','uv'])g.setAttribute(n,quad.attributes[n]);g.setIndex(quad.index);g.setAttribute('ia',ia);g.setAttribute('ib',ib)
 const cards=new THREE.Mesh(g,new THREE.ShaderMaterial({colorWrite:false,side:THREE.DoubleSide,uniforms:{map:{value:woods.shots},sun:U.sunDir},vertexShader:`attribute vec4 ia;attribute vec3 ib;uniform vec3 sun;varying vec2 v;void main(){vec2 d=normalize(sun.xz+1e-5);vec3 dm=ib.z<.5?vec3(17.,50.6,0.):ib.z<1.5?vec3(22.,68.2,1.):vec3(43.,63.4,2.);float hw=dm.x*ia.w*ib.x,hh=(dm.y+2.)*ia.w;vec3 R=vec3(d.y,0.,-d.x),up=vec3(-d.x,0.,-d.y)*.42*sun.y+vec3(0.,1.,0.);vec3 p=ia.xyz+R*position.x*2.*hw+up*(position.y*hh-ia.w);float an=(atan(d.x,d.y)-ib.y)/6.2831853*8.;v=vec2((mod(floor(an+.5),8.)+clamp(uv.x,.01,.99))/8.,(clamp(uv.y,.004,.996)+dm.z)/3.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:'uniform sampler2D map;varying vec2 v;void main(){if(texture2D(map,v,-1.).a<.42)discard;gl_FragColor=vec4(1.);}'}));cards.frustumCulled=false;fs.add(cards)
 const plain=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide}),houses=new Map,fc=V(1e9),fd=V();let sign=-1
 const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),inv=new THREE.Matrix4
 const wide=(x,y,z,force)=>{const d=U.sunDir.value,n=built.all.length;if(!force&&n===sign&&Math.hypot(x-fc.x,z-fc.z)<24&&fd.distanceTo(d)<.006)return false;sign=n;fc.set(x,y,z);fd.copy(d);
  let i=0;around(x,z,FS*1.25,(t,o)=>{if(i<TC&&A[o+3]>0){ia.array.set([A[o],A[o+1],A[o+2],A[o+3]],i*4);ib.array.set([A[o+4],A[o+5],A[o+6]],i*3);i++}});g.instanceCount=i;for(const a of[ia,ib]){a.clearUpdateRanges();a.addUpdateRange(0,i*a.itemSize);a.needsUpdate=true}
  for(const k in built.pieces){const L=built.pieces[k].list;let h=houses.get(k);if(!h&&!L.some(b=>b.on&&b.R>.5&&Math.abs(b.x-x)<FS*1.2&&Math.abs(b.z-z)<FS*1.2))continue;if(!h||h.cap<L.length){if(h){fs.remove(h.m);h.m.dispose()}h={cap:Math.ceil(L.length*1.2)+1};h.m=new THREE.InstancedMesh(built.geo(k,2),plain,h.cap);h.m.frustumCulled=false;fs.add(h.m);houses.set(k,h)}let c=0;for(const b of L)if(b.on&&b.R>.5&&Math.abs(b.x-x)<FS*1.2&&Math.abs(b.z-z)<FS*1.2)h.m.setMatrixAt(c++,b.m);h.m.count=c;h.m.visible=c>0;h.m.instanceMatrix.needsUpdate=true}
  cam.position.set(x,y,z).addScaledVector(d,FD*.5);cam.up.set(0,1,0);cam.lookAt(x,y,z);cam.updateMatrixWorld();const old=renderer.getRenderTarget(),au=renderer.shadowMap.autoUpdate,nu=renderer.shadowMap.needsUpdate;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(rt);renderer.render(fs,cam);renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=au;renderer.shadowMap.needsUpdate=nu;FAR.uFarM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);FAR.uFarOn.value=1;return true}
 // ---- while the shadow picture is drawn, detailed things wear a simpler shape
 const swaps=[],draw=renderer.shadowMap.render;renderer.shadowMap.render=(l,s,c)=>{if(!renderer.shadowMap.needsUpdate&&!renderer.shadowMap.autoUpdate||!l.length)return draw.call(renderer.shadowMap,l,s,c);for(const w of swaps)if(w.m.visible){w.g=w.m.geometry;w.m.geometry=w.low}for(const k in built.pieces){const M=built.pieces[k].mesh;if(!M?.length)continue;M[0].geometry=M[1].geometry;M[1].geometry=M[2].geometry}draw.call(renderer.shadowMap,l,s,c);for(const w of swaps)if(w.g){w.m.geometry=w.g;w.g=null}for(const k in built.pieces){const M=built.pieces[k].mesh;if(!M?.length)continue;M[1].geometry=M[0].geometry;M[0].geometry=built.geo(k,0)}}
 // points closer together than a finger's width become one
 const coarse=(g,cell=.016,skin=null/* the places on the picture; given, only points that also lie together there become one, so that the drawing on the surface stays whole */)=>{const P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,ix=g.index.array,rep=new Uint32Array(P.count),seen=new Map,tri=new Set,out=[];for(let i=0;i<P.count;i++){let b=0;if(J){let w=-1;for(let k=0;k<4;k++){const v=W.getComponent(i,k);if(v>w){w=v;b=J.getComponent(i,k)}}}const k=(Math.round(P.getX(i)/cell)+512)+1024*((Math.round(P.getY(i)/cell)+512)+1024*((Math.round(P.getZ(i)/cell)+512)+1024*(b+128*(skin?(skin.getX(i)*64&63)+64*(skin.getY(i)*64&63):0))));let r=seen.get(k);if(r===undefined)seen.set(k,r=i);rep[i]=r}
  for(let i=0;i<ix.length;i+=3){const a=rep[ix[i]],b=rep[ix[i+1]],c=rep[ix[i+2]];if(a===b||b===c||a===c)continue;const m=Math.min(a,b,c),M=Math.max(a,b,c),k=m*4e10+M*2e5+(a+b+c-m-M);if(tri.has(k))continue;tri.add(k);out.push(a,b,c)}const n=new THREE.BufferGeometry;for(const k in g.attributes)n.setAttribute(k,g.attributes[k]);n.setIndex(out);return n}
 const low=(m,g)=>{swaps.push({m,low:g,g:null})}
 let f=0;return{rt,cards,swaps,low,coarse,casters:P,wide,step(x,y,z,force){FAR.uJit.value=f++%64;casters();const w=wide(x,y,z,force);FAR.uN2F.value.copy(FAR.uFarM.value).multiply(inv.copy(sun.shadow.matrix).invert());return w}}}
