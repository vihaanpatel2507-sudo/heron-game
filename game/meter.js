// The small performance display, switched on and off with the ` key or in the settings. While it is off it costs nothing.
// Pictures per second and their time are measured between two pictures; "work" is only what the game's own code needs for one.
export function makeMeter(G,read){const el=document.createElement('pre'),gap=new Float32Array(240);el.id='speed';el.hidden=true;el.setAttribute('aria-hidden','true');document.body.append(el)
 let on=false,n=0,last=0,work=0,calls=0,tris=0,shown=0
 const line=(a,b)=>a.padEnd(12)+b+'\n',draw=now=>{const k=Math.min(n,gap.length);if(!k)return;let sum=0,worst=0;for(let i=0;i<k;i++){sum+=gap[i];if(gap[i]>worst)worst=gap[i]}const ms=sum/k,s=read(),m=G.renderer.info
  el.textContent=line('FPS',(1000/ms).toFixed(0))+line('Frame time',ms.toFixed(1)+' ms, longest '+worst.toFixed(0)+' ms')+line('Game code',(work/k).toFixed(1)+' ms')+line('Draw calls',Math.round(calls/k)+', '+(tris/k/1e6).toFixed(1)+' M triangles')+line('Pixel ratio',s.scale.toFixed(2)+' (this screen has '+devicePixelRatio.toFixed(2)+'), drawn at '+s.inner.toFixed(2))+line('Picture',s.w+' x '+s.h)+line('Quality',(s.auto?'automatic, ':'by hand, ')+'step '+(11-s.level)+' of 11')+line('Chunk',s.chunk)+line('Instances',s.shown)+line('Lone things',s.alone)+line('In memory',m.memory.textures+' pictures, '+m.memory.geometries+' shapes, '+(m.programs?.length||0)+' shaders')+line('Start',s.start)+'Graphics'.padEnd(12)+s.chip
  el.className=ms>20?'slow':ms>17.6?'fair':'good';n=work=calls=tris=0;shown=now}
 return{get on(){return on},show(v){on=v;el.hidden=!v;n=work=calls=tris=0;last=0},
  // after every picture: the time it began, and how long the game's code worked on it
  add(now,ms){if(!on)return;el.hidden=!!G.photo;const d=now-last;last=now;if(d>1000)return;const r=G.renderer.info.render;gap[n%gap.length]=d;n++;work+=ms;calls+=r.calls;tris+=r.triangles;if(now-shown>500)draw(now)}}}
