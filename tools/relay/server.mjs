// Small, invitation-only gallery for an event. Keep the listening socket local.
// Use a dedicated HTTPS reverse proxy for participants on other devices.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {createInterface} from "node:readline";
import {createCatalog,PublishError} from "./catalog.mjs";

const security={
  "Cache-Control":"private, no-store, max-age=0",
  "Referrer-Policy":"no-referrer",
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY",
  "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};

export function originFor(value) {
  const parsed=new URL(value);
  if (parsed.protocol!=="https:" || parsed.origin!==value || parsed.username || parsed.password)
    throw Error("Set PUBLIC_ORIGIN to the exact HTTPS origin, without a trailing slash or path.");
  return parsed.origin;
}

function assets() {
  const load=name=>readFileSync(new URL("../../dist/site/"+name,import.meta.url),"utf8");
  const main='<script type="module" src="./app.mjs?';
  const html=load("index.html");
  if (!html.includes(main) || !load("app.mjs").includes("manus:ink"))
    throw Error("Build the current Studio first with npm run offline.");
  // The additional module is never referenced by the ordinary Pages build.
  return new Map([
    ["/",["text/html",html.replace(main,'<script type="module" src="./guest.mjs"></script>\n  '+main)]],
    ["/app.mjs",["text/javascript",load("app.mjs")]],
    ["/mark.svg",["image/svg+xml",load("mark.svg")]],
    ["/studio.css",["text/css",load("studio.css")]],
    ["/guest.mjs",["text/javascript",readFileSync(new URL("guest.mjs",import.meta.url),"utf8")]],
  ]);
}

export function createRelay({publicOrigin, now=Date.now}={}) {
  const configured=publicOrigin && originFor(publicOrigin);
  const catalog = createCatalog(readFileSync(new URL("../../web/codes.txt",import.meta.url),"ascii"),{now});
  const site=assets();
  let start=now(), attempts=0;
  const origin=()=>configured || "http://127.0.0.1:"+server.address().port;
  const server=createServer({maxHeaderSize:8192,headersTimeout:8000,requestTimeout:10000},async (req,res)=>{
    const response=(code,data="",mime="text/plain")=>{
      if(res.writableEnded || res.destroyed)return;
      res.writeHead(code,{...security,"Content-Type":mime+"; charset=utf-8",
                          "Content-Length":Buffer.byteLength(data),
                          ...(code>=400?{"Connection":"close"}:{})});
      res.end(data);
    };
    try {
      if(req.headers.host!==new URL(origin()).host) return response(421);
      const path=req.url.split("?")[0];
      if (req.method==="GET" || req.method==="HEAD") {
        if (path==="/codes.txt") return response(200,catalog.read());
        const file=site.get(path);
        return file ? response(200,file[1],file[0]):response(404);
      }
      if (req.method!=="POST" || req.url!=="/publish") return response(405);
      if (req.headers.origin!==origin() ||
          (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"]!=="same-origin"))return response(403);
      if(now()-start >= 10000){start=now();attempts=0;}
      if (++attempts>30) return response(429);
      const ticket=/^Bearer ([A-Za-z0-9_-]{32})$/.exec(req.headers.authorization??"")?.[1];
      if(!ticket || !catalog.valid(ticket))return response(403);
      if(!/^text\/plain(?:;\s*charset=utf-8)?$/i.test(req.headers["content-type"]??"") ||
         req.headers["content-encoding"])return response(415);
      const length=Number(req.headers["content-length"]);
      if(!Number.isSafeInteger(length)||length<1 || length>16000) return response(413);
      let source="";
      for await (const chunk of req){
        if(source.length+chunk.length>length)return response(413);
        source+=chunk.toString("latin1");
      }
      if(source.length!==length)return response(400);
      // Revalidate the single-use ticket after the request body completes.
      const result=catalog.publish(ticket,source);
      response(201,JSON.stringify(result),"application/json");
    } catch (e) {
      response(e instanceof PublishError?e.status:400);
    }
  });
  server.maxConnections=32;
  server.setTimeout(12000,socket=>socket.destroy());
  const timer=setInterval(catalog.prune,10000);
  timer.unref();
  server.once("close",()=>clearInterval(timer));
  return {server,catalog,origin, invitation:()=>origin()+"/#invite-"+catalog.invite()};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT || 4225);
  if(!Number.isInteger(port) || port<1 || port>65535) throw Error("Invalid PORT");
  const relay=createRelay({publicOrigin:process.env.PUBLIC_ORIGIN});
  relay.server.listen(port,"127.0.0.1",()=>{
    console.log("MANUS-VI · public catalog",relay.origin()+"/codes.txt");
    console.log("Commands: invite | list | remove 123456 | cancel | quit");
    console.log("Each private invite lasts ten minutes. Its drawing is PUBLIC for ten minutes.");
    const terminal=createInterface({input:process.stdin});
    terminal.on("line",line=>{
      const cmd=line.trim();
      if(cmd==="invite"){
        try { console.log(relay.invitation()); }
        catch { console.log("Invite limit. Wait or cancel outstanding invites."); }
      }
      else if(cmd==="list") console.table(relay.catalog.list().map(w=>({...w,expires:new Date(w.expires).toISOString()})));
      else if(/^remove [0-9]{6}$/.test(cmd)) console.log(relay.catalog.remove(cmd.slice(-6))?"Removed":"Not found");
      else if(cmd==="cancel"){relay.catalog.cancel();console.log("Unused invites cancelled");}
      else if(cmd==="quit")terminal.close();
      else console.log("invite | list | remove 123456 | cancel | quit");
    });
    terminal.once("close",()=>{relay.server.close();relay.server.closeAllConnections();});
  });
}
