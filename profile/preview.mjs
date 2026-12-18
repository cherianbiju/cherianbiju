import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.md':'text/markdown; charset=utf-8','.css':'text/css'};
http.createServer(async(req,res)=>{try{let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(pathname==='/')pathname='/preview.html';const path=resolve(root,'.'+pathname);if(!path.startsWith(root))throw new Error('bad path');const data=await readFile(path);res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}}).listen(4173,'127.0.0.1',()=>console.log('Preview: http://localhost:4173/'));
