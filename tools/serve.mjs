import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const types = {".mjs": "text/javascript", ".svg":"image/svg+xml", ".css":"text/css", ".html":"text/html", ".txt":"text/plain"};
export function serve(port=0,{production=false}={}){
  const root=production?'../dist/site':'../web';
  const server=createServer(async(req,res)=>{
    try {
      if (!["GET","HEAD"].includes(req.method)) { res.writeHead(405); return res.end(); }
      let path=new URL(req.url,"http://127.0.0.1/").pathname.replace(/^\/MANUS-VI\//,"/");
      if (path==="/") path="/index.html";
      const ext=path.slice(path.lastIndexOf("."));
      if(!Object.hasOwn(types,ext)||!/^\/(?:engine\/)?[a-zA-Z0-9_-]+\.[a-z]+$/.test(path)) throw Error();
      const data=await readFile(new URL(root+path,import.meta.url));
      res.writeHead(200,{"Content-Type":types[ext]+"; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
      res.end(data);
    }catch{ res.writeHead(404); res.end("Not found"); }
  });
  server.listen(port,"127.0.0.1");
  return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=serve(Number(process.env.PORT || 4173));
  server.on("listening",()=>console.log(`MANUS-VI  http://127.0.0.1:${server.address().port}/MANUS-VI/`));
}
