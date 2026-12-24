// one line to load the helpers and wait for the game
window.BOOT=async()=>{for(const f of ['t.js','stage.js'])await new Promise((r,j)=>{const s=document.createElement('script');s.src='/_s/'+f+'?'+Date.now();s.onload=r;s.onerror=j;document.head.append(s)});return T.load()}
