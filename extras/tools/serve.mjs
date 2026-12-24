import http from 'node:http';import fs from 'node:fs';import path from 'node:path'
const R=path.resolve(process.argv[2]),SHOTS=path.resolve(import.meta.dirname,'mid'),T={svg:'image/svg+xml',html:'text/html',js:'text/javascript',mjs:'text/javascript',json:'application/json',jpg:'image/jpeg',png:'image/png',css:'text/css'}
http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0])
 // My own test page saves its frames here: a plain file name, into tools/mid only.
 if(q.method==='PUT'){const n=/^\/shot\/([a-z0-9_]+\.png)$/.exec(u);if(!n||q.headers.origin!=='http://localhost:8137'){r.writeHead(403);return r.end()}return q.pipe(fs.createWriteStream(path.join(SHOTS,n[1]))).on('finish',()=>{r.writeHead(200);r.end('ok')})}
 const f=path.join(R,u.endsWith('/')?u+'index.html':u);if(!f.startsWith(R)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(8137,'127.0.0.1',()=>console.log('ready'))
