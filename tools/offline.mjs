// Bundle the identical studio, including the validated gallery, for file:// use.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compile } from "../web/engine/index.mjs";
import { readCatalog } from "../web/catalog.mjs";

const root=fileURLToPath(new URL("../",import.meta.url));
const load=name=>readFileSync(root+name,"utf8");
const bundle=await build({
  absWorkingDir:root,entryPoints:["web/app.mjs"],format:"iife",platform:"browser",
  target:"es2022",bundle:true,minify:true,write:false,charset:"utf8",legalComments:"inline"
});
const script=bundle.outputFiles[0].text.trimEnd();
if(/<\/script/i.test(script))throw Error("Unsafe script end");
const hash=createHash("sha256").update(script).digest("base64");
const catalog=load("web/codes.txt");
readCatalog(catalog,compile);
const svg="data:image/svg+xml;base64,"+Buffer.from(load("web/mark.svg")).toString("base64");
const source=load("web/index.html");
const doc=source.replaceAll("./mark.svg",svg)
  .replace("script-src 'self'",`script-src 'sha256-${hash}'`)
  .replace("connect-src 'self'","connect-src 'none'")
  .replace('<link rel="stylesheet" href="./studio.css">',()=>"<style>"+load("web/studio.css")+"</style>")
  .replace('<script type="module" src="./app.mjs"></script>',()=>`<div id="offline-catalog" hidden>${catalog}</div><script>${script}</script>`)
  .replace('<a href="./" class="logo"','<a href="MANUS-VI.html" class="logo"')
  .replace("<head>",()=>"<head>\n<!--\n"+load("LICENSE")+"\nGallery © 2026 Riluchi. https://creativecommons.org/licenses/by/4.0/\nKanjiVG © 2009–2026 Ulrich Apel. https://kanjivg.tagaini.net/\nPolyline and quantized glyph data licensed under https://creativecommons.org/licenses/by-sa/3.0/\n-->");
if(doc.includes("./app.mjs")||doc.includes("./studio.css")||!doc.includes("offline-catalog"))throw Error("Unexpected template");
mkdirSync(root+"dist/",{recursive:true});
writeFileSync(root+"dist/MANUS-VI.html",doc);
console.log("dist/MANUS-VI.html",Buffer.byteLength(doc),"bytes");

// On Pages, ship the tested browser program as one request. Keep the published
// catalog URL stable for the VRChat station's authoring-time VRCUrl.
const site=root+"dist/site/";
mkdirSync(site,{recursive:true});
const css=load("web/studio.css");
const version=createHash("sha256").update(script).update(css).digest("hex").slice(0,12);
const markup=source.replace("./app.mjs","./app.mjs?v="+version)
                   .replace("./studio.css","./studio.css?v="+version);
for (const [name,body] of Object.entries({
  "index.html":markup,"mark.svg":load("web/mark.svg"),
  "app.mjs":script,"studio.css":css,"codes.txt":catalog,
  "guide.pdf":readFileSync(root+"output/pdf/MANUS-VI.pdf")
}))writeFileSync(site+name,body);
console.log("dist/site/",version);
