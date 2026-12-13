// End-to-end with an isolated headless browser. No real clipboard is touched.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync, mkdirSync } from "node:fs";
import { serve } from "../../tools/serve.mjs";
import {compile} from "../../web/engine/index.mjs";
import {pack,unpack} from "../../web/share.mjs";

const server=serve(0,{production:process.argv.includes("--site")});
await once(server,"listening");
const live=process.argv.includes("--live");
const local="http://127.0.0.1:"+server.address().port+"/MANUS-VI/";
const start=live?"https://riluchi.github.io/MANUS-VI/":local;
const offline=new URL("../../dist/MANUS-VI.html",import.meta.url).href;
const browser=await chromium.launch({headless:true});
const errors=[],requests=[];
mkdirSync(".local/shots",{recursive:true});
let checks=0;
async function open(url,w=1440,h=908,allowed=true) {
  const p=await browser.newPage({viewport:{width:w,height:h},acceptDownloads:true});
  p.setDefaultTimeout(live?45000:8000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,220))});
  p.on("request",req=>requests.push(req.url()));
  await p.addInitScript(canCopy=>{
    Object.defineProperty(navigator,"clipboard",{value:{async writeText(str){
      if(!canCopy)throw Error("denied");
      window.copied=str;
    }}});
  },allowed);
  await p.goto(url,{waitUntil:"load"});
  await p.waitForSelector("#tiles button",{state:"attached"});
  return p;
}
const bytes=p=>p.evaluate(()=>window.copied);
const fill=async(p,id,s,ok=true)=>{
  await p.fill(id,s);
  await p.waitForSelector('#status[data-state="'+(ok?"ok":"invalid")+'"]');
  await p.waitForTimeout(170);
  assert.equal(await p.locator("#copy").isEnabled(),ok);
  assert.equal(await p.locator("#save").isEnabled(),ok);
  checks++;
};
async function checkLayout(p){
  const overflow=await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-window.innerWidth));
  assert.ok(overflow<=1,"page overflow "+overflow);
  const overlaps=await p.evaluate(()=>[...document.querySelectorAll("button:not([hidden]),.stats,.tile b")].filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+3).map(n=>[n.id,n.innerText.slice(0,20),n.scrollWidth,n.clientWidth]));
  assert.deepEqual(overlaps,[]);
  checks++;
}
try {
  const p=await open(start);
  const shot=async name=>{await p.waitForTimeout(110);await p.screenshot({path:".local/shots/"+name+".png",fullPage:true})};
  assert.equal(await p.locator("#tiles button").count(),6);
  await checkLayout(p);
  await shot("studio");
  for(const [n,code] of [["Owl","100002"],["Sail","100001"],["DemonCore","100003"],["Orbit","300002"],["King","300001"],["Snow","100004"]]){
    await p.click('[data-code="'+code+'"]');
    await p.click("#copy");
    assert.equal(await bytes(p),readFileSync("examples/"+n+".txt","utf8").trimEnd());
    assert.equal((await p.locator("#currentCode").innerText()),code);
    checks++;
  }
  await p.click("#workLink");
  assert.ok((await bytes(p)).endsWith("/#100004"));
  await p.click("#useCode");
  await p.fill("#modal input","777777");
  await p.keyboard.press("Enter");
  assert.ok((await p.innerText("#modal .warn")).length>0);
  await p.fill("#modal input","300002");await p.keyboard.press("Enter");
  assert.equal(await p.innerText("#mode"),"3D ORIGIN");
  const image=()=>p.evaluate(()=>document.querySelector("#canvas").toDataURL());
  const before=await image();
  const rect=await p.locator("#canvas").boundingBox();
  await p.mouse.move(rect.x+200,rect.y+220);await p.mouse.down();
  await p.mouse.move(rect.x+120,rect.y+128,{steps:4});await p.mouse.up();
  assert.notEqual(await image(),before);
  await p.click("#resetView");
  assert.equal(await image(),before);
  await p.click("#zoom");assert.ok(await p.locator(".expanded").isVisible());await p.keyboard.press("Escape");
  assert.ok(!await p.locator(".expanded").isVisible());
  await p.click("#play");await p.waitForTimeout(240);await p.click("#play");
  const position=+(await p.inputValue("#progress"));
  assert.ok(position>0 && position<59);
  await p.click("#quiz");
  assert.equal(await p.innerText("#caption"),"お題");
  assert.equal(await p.locator("#tiles").isVisible(),false);
  assert.equal(new URL(p.url()).hash,"");
  await p.click("#reveal");assert.notEqual(await p.innerText("#caption"),"お題");
  await p.click("#t-ai");
  await p.fill("#subject","星の気球");
  await p.click("#prompt");
  assert.match(await bytes(p),/星の気球/);
  await p.click("#demo");await p.click("#copy");
  const air=await bytes(p); assert.equal(compile(air).points,204);
  await p.click('[data-mode="3d"]');await p.click("#demo");await p.click("#copy");
  assert.equal(compile(await bytes(p)).mode,"3d");
  await p.click('[data-mode="2d"]');await p.click("#copy");
  assert.equal(await bytes(p),air);
  const old=await p.inputValue("#source");
  await fill(p,"#source","D 1 3\nM 1 2",false);
  assert.ok((await p.innerText("#issues")).includes("U"));
  await fill(p,"#source","```text\n"+old+"\n```");
  await p.click("#share");
  await p.click("#modal .primary");
  const share=new URL(await bytes(p));
  assert.ok(share.hash.startsWith("#ink1-"));
  assert.equal(unpack(share.hash).text,air);
  assert.ok(!share.href.includes("星"));
  const shared=await open(start+share.hash);
  await shared.click("#copy");
  assert.equal(await bytes(shared),air);
  await shared.close();
  await p.click("#t-letters");
  await fill(p,"#message","ﾊﾟﾝﾀﾞがいる夕凪の線".repeat(14));
  await p.click("#copy");const first=await bytes(p);
  await p.click("#next");await p.click("#copy");
  assert.notEqual(first,await bytes(p));assert.ok(await p.locator("#prev").isEnabled());
  await fill(p,"#message","☃🥠",false);
  await fill(p,"#message","夕凪の線\nMANUS-VI");
  await p.selectOption("#frame","framed");
  await p.selectOption("#align","left");
  await p.click("#t-file");await p.click("#sampleSvg");
  await p.click("#copy");const svg=await bytes(p);
  assert.ok(compile(svg).points>60);
  await fill(p,"#inputFile",'<svg viewBox="0 0 3 3"><image href="https://example.invalid/never.png"/></svg>',false);
  const upload=async(name,data)=>p.locator("#pick").setInputFiles({name,mimeType:"text/plain",buffer:Buffer.from(data)});
  await upload("Moon.txt",readFileSync("examples/Owl.txt"));
  await p.waitForSelector("#copy:enabled");
  await p.click("#copy");
  const owl=await bytes(p);
  assert.equal(owl,readFileSync("examples/Owl.txt","utf8").trimEnd());
  const downloading=p.waitForEvent("download");await p.click("#save");const d=await downloading;
  assert.equal(readFileSync(await d.path(),"utf8"),owl);
  await upload("large.txt","z".repeat(65537));
  await p.waitForSelector("#copy:disabled");assert.ok(await p.isVisible("#issues"));
  await upload("wrong.bin","test");
  assert.ok(await p.isDisabled("#copy"));
  await p.click("[data-open=guide]");await p.keyboard.press("Escape");
  await p.click("[data-open=kits]");await p.click("#close");
  await p.click("#t-works");
  for(const size of [[390,844],[320,640],[768,1024],[917,760],[1280,720]]){
    await p.setViewportSize({width:size[0],height:size[1]});
    for(const lang of ["ja","en"]){
      if(await p.getAttribute("html","lang")!==lang)await p.click("#language");
      for(const tab of ["works","ai","letters","file"]){
        await p.click("#t-"+tab);
        await checkLayout(p);
        if(size[0]===390 && tab==="works" && lang==="ja")await shot("mobile");
      }
    }
  }
  await p.close();
  const fallback=await open(start+"?lang=en#100001",390,780,false);
  await fallback.click("#copy");
  assert.equal(await fallback.inputValue("#manual"),readFileSync("examples/Sail.txt","utf8").trimEnd());
  await fallback.close();
  if(!live){
    const offlinePage=await open(offline,1200,780);
    await offlinePage.click("#copy");assert.equal(await bytes(offlinePage),owl);
    await offlinePage.click("#t-letters");await fill(offlinePage,"#message","夕凪の線");
    await offlinePage.close();
  }
  assert.deepEqual(requests.filter(url=>!url.startsWith(start) && !url.startsWith("file:") && !url.startsWith("data:")),[]);
  assert.deepEqual(errors,[]);
  console.log("PASS browser. Gallery, slider, 3D drag, fullscreen, quiz, AI, share, text pages, SVG/TXT, invalid input, downloads, manual copy.");
  console.log({checks,live,offline:!live,requests:requests.length});
}finally{
  await browser.close();server.close();
}
