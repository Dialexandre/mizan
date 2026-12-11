import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.json':'application/json' };
createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost'),path=resolve(docs,'.'+decodeURIComponent(url.pathname==='/'?'/mobile/index.html':url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
    const rel=relative(docs,path);if(rel.startsWith('..')||rel.includes(':')){res.writeHead(403).end();return;}
    const data=await readFile(path);res.writeHead(200,{'Content-Type':(types[extname(path)]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-store'}).end(data);
  }catch{res.writeHead(404).end('Not found');}
}).listen(5182,'127.0.0.1',()=>console.log('Android visual preview: http://localhost:5182/mobile/ (no native store searches in browser preview)'));
