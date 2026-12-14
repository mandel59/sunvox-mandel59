import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Two loopback ports let a normal, non-isolated site embed the player.
// No directory listing or access to the rest of the workspace.
export async function preview(dir){
  const files=new Map([
    ['index.html','text/html; charset=utf-8'],['scene.wasm','application/wasm'],
    ['sunvox.wasm','application/wasm'],['sound-worker.js','text/javascript; charset=utf-8'],
    ['portal.sunvox','application/octet-stream']
  ]);
  const local=async serve=>{
    const server=createServer((req,res)=>{
      serve(req,res).catch(()=>{res.writeHead(404);res.end()});
    });
    server.listen(0,'127.0.0.1');await once(server,'listening');
    return {server,url:'http://127.0.0.1:'+server.address().port};
  };
  const hostPage=await readFile(join(dir,'embed.html'),'utf8');
  const parent=await local(async(req,res)=>{
    if(req.url!=='/'){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end(hostPage.replace('./player/index.html',child.url+'/player/index.html'));
  });
  const child=await local(async(req,res)=>{
    const name=new URL(req.url,'http://127.0.0.1').pathname;
    const key=name.slice('/player/'.length);
    if(!name.startsWith('/player/')||!files.has(key)){res.writeHead(404);return res.end()}
    const data=await readFile(join(dir,'player',key));
    res.writeHead(200,{'Content-Type':files.get(key),'Content-Length':data.length,
      'Content-Security-Policy':"frame-ancestors 'self' "+parent.url,
      'X-Content-Type-Options':'nosniff'});
    res.end(data);
  });
  return {parent:parent.url,player:child.url+'/player/index.html',
    close:()=>{parent.server.close();child.server.close()}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const s=await preview(resolve(process.argv[2]||'.'));
  console.log('iframe',s.parent,'\nplayer',s.player);
}
