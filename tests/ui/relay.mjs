// Session test with no real credentials, clipboard or public server.
import assert from "node:assert/strict";
import {once} from "node:events";
import {readFileSync, mkdirSync} from "node:fs";
import {chromium} from "playwright";
import {createRelay} from "../../tools/relay/server.mjs";
import {readCatalog} from "../../web/catalog.mjs";
import {compile} from "../../web/engine/index.mjs";
import {ttl} from "../../tools/relay/catalog.mjs";

let now=Date.now();
mkdirSync(".local/shots",{recursive:true});
const relay=createRelay({now:()=>now});
relay.server.listen(0,"127.0.0.1");
await once(relay.server,"listening");
const origin=relay.origin();
const sail=readFileSync(new URL("../../examples/Sail.txt",import.meta.url),"ascii").trimEnd();
const gallery=()=>fetch(origin+"/codes.txt").then(r=>r.text());
const initial=await gallery();
const submit=(ticket,body=sail,extra={})=>fetch(origin+"/publish",{
  method:"POST",body,headers:{Origin:origin,Authorization:"Bearer "+ticket,"Content-Type":"text/plain",...extra}
});
let browser;
try {
  const key=relay.catalog.invite();
  for(const [result,status] of [
    [await submit("no"),403],
    [await submit(key,sail,{Origin:"https://example.invalid"}),403],
    [await submit(key,sail,{"Content-Type":"text/html"}),415],
    [await submit(key,sail.slice(0,-1)),422],
    [await submit(key,"D "+"x".repeat(16001)),413],
    [await fetch(origin+"/publish",{method:"OPTIONS"}),405],
    [await fetch(origin+"/.git/config"),404],
    [await fetch(origin+"/guest.mjs?download"),200],
  ]) {
    assert.equal(result.status,status);
    assert.match(result.headers.get("cache-control"),/no-store/);
    assert.equal(result.headers.get("access-control-allow-origin"),null);
  }
  assert.equal(await gallery(),initial);
  const attempts=await Promise.all([submit(key),submit(key)]);
  assert.deepEqual(attempts.map(r=>r.status).sort(),[201,403]);
  const first=await attempts.find(r=>r.ok).json();
  assert.equal(readCatalog(await gallery(),compile).get(first.code).text,sail);
  assert.ok(relay.catalog.remove(first.code));
  assert.equal(await gallery(),initial);

  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(8000);
  const errors=[],posts=[],urls=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("request",req=>{
    urls.push(req.url());
    if(req.method()==="POST")posts.push(req.postData());
  });
  await page.goto(origin);
  await page.waitForSelector("#tiles button",{state:"attached"});
  assert.equal(await page.locator("#event-code").count(),0);
  const invitation=relay.invitation();
  await page.goto(invitation);
  const action=page.locator("#event-code button");
  await page.waitForSelector("#event-code button:enabled");
  assert.ok(!page.url().includes("invite-"));
  await page.click("#t-file");
  const original="D 0 0 0\nM 32 -15 9\nU";
  await page.fill("#inputFile",original.slice(0,-1));
  await page.waitForSelector('#status[data-state="invalid"]');
  assert.ok(await action.isDisabled());
  await page.fill("#inputFile",original);
  await page.waitForSelector("#event-code button:enabled");
  page.once("dialog",d=>d.dismiss());
  await action.click();
  assert.equal(posts.length,0);
  assert.equal(await gallery(),initial);
  page.once("dialog",d=>d.accept());
  await action.click();
  const code=await page.locator("#event-code strong").innerText();
  assert.match(code,/^[4-9]\d{5}$/);
  assert.deepEqual(posts,[original]);
  assert.ok(urls.every(url=>url.startsWith(origin+"/") && !url.includes("invite-")));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  const works=readCatalog(await gallery(),compile);
  assert.equal(works.get(code).text,original);
  assert.equal(works.get(code).mode,"3d");
  await page.screenshot({path:".local/shots/temp-code.png",fullPage:true});
  // A fresh arrival in another tab also gets its ticket before Studio handles the hash.
  const fresh=await browser.newPage();
  await fresh.goto(relay.invitation());
  await fresh.waitForSelector("#event-code button:enabled",{timeout:8000});
  assert.ok(!fresh.url().includes("invite-"));
  await fresh.close();
  assert.deepEqual(errors,[]);
  now+=ttl;
  assert.equal(await gallery(),initial);
  assert.equal((await submit(invitation.split("#invite-")[1])).status,403);
  for(let i=1;i<30;i++)assert.equal((await submit("none")).status,403);
  assert.equal((await submit("none")).status,429);
  console.log("PASS. No silent publication. Guest consent, 3D, one-use race, removal, expiration, request bounds and mobile layout.");
} finally {
  await browser?.close();
  relay.server.close();
  relay.server.closeAllConnections();
}
