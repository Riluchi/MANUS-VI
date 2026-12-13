import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createCatalog,ttl} from "../../tools/relay/catalog.mjs";
import {originFor} from "../../tools/relay/server.mjs";
import {readCatalog} from "../../web/catalog.mjs";
import {compile} from "../../web/engine/index.mjs";

const base=readFileSync(new URL("../../web/codes.txt",import.meta.url),"ascii");
const small="D 0 0\nM 6 5\nU", volume="D 0 0 0\nM 6 -5 20\nU";
const owl=readFileSync(new URL("../../examples/Owl.txt",import.meta.url),"ascii").trimEnd();

test("Only a dedicated HTTPS origin is configurable",()=>{
  assert.equal(originFor("https://event.example:8443"),"https://event.example:8443");
  for (const value of ["http://event.example","https://user:pass@event.example","https://event.example/abc",
    "https://event.example/","https://event.example#id","https://event.example?q=1"])assert.throws(()=>originFor(value));
});

test("Single-use tickets and drawings expire independently and are absent from the feed",()=>{
  let time=0;
  const c=createCatalog(base,{now:()=>time});
  const first=c.invite(), second=c.invite();
  assert.match(first,/^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(first,second);
  time=ttl-1;
  const {code,mode,expires}=c.publish(first,volume);
  assert.match(code,/^[4-9]\d{5}$/);
  assert.equal(mode,"3D");
  assert.equal(expires,time+ttl);
  assert.throws(()=>c.publish(first,small),{status:403});
  time++;
  assert.throws(()=>c.publish(second,small),{status:403});
  const feed=c.read();
  assert.equal(feed,base+"@"+code+" 3D\n"+volume+"\n");
  const parsed=readCatalog(feed,compile);
  assert.equal(parsed.get(code).text,volume);
  assert.equal(parsed.size,7);
  time=expires;
  assert.equal(c.read(),base);
  assert.deepEqual(c.list(),[]);
});

test("No arbitrary text, SVG, markup, catalog injection or noncanonical streams",()=>{
  const c=createCatalog(base), key=c.invite();
  for (const value of [null,"","<svg/>","CIRCLE 1 2 3",small+"\n",small+"\n@123456 2D\n"+small,
    small.replace("0 0","1 1 1"),small.replaceAll("\n","\r\n"),small.replace("M","X"),
    "D 0 0\nM 0 0\nU","D 1 1 1\nM 5 5 5\nU","D 0 0\nM 1000 1\nU","D 0 0\nM 1 2\nU\nU",
    "D 0 0\nM 1 2\nΜ 5 6\nU","D "+"x".repeat(16001),small.slice(0,-2)]) {
    assert.throws(()=>c.publish(key,value),{status:422});
  }
  assert.ok(c.valid(key));
  assert.equal(c.read(),base);
  assert.equal(c.publish(key,small).mode,"2D");
});

test("No eviction on overflow, host removal and invitation cancellation",()=>{
  const c=createCatalog(base);
  const codes=Array.from({length:16},()=>c.publish(c.invite(),small).code);
  assert.equal(new Set(codes).size,16);
  const key=c.invite(), snapshot=c.read();
  assert.throws(()=>c.publish(key,small),{status:409});
  assert.equal(snapshot,c.read());
  assert.ok(c.remove(codes[0]));
  assert.ok(!c.remove("100002"));
  assert.notEqual(codes[0],c.publish(key,small).code);
  const keys=Array.from({length:32},()=>c.invite());
  assert.throws(()=>c.invite(),{status:429});
  c.cancel();
  assert.ok(keys.every(k=>!c.valid(k)));
  assert.equal(c.list().length,16);
});

test("The fixed URL stays valid at the station's 131072 byte ceiling",()=>{
  const c=createCatalog(base);
  const copies=Math.floor((131072-base.length)/(owl.length+12));
  for(let n=0;n<copies;n++) c.publish(c.invite(),owl);
  assert.throws(()=>c.publish(c.invite(),owl),{status:409});
  const feed=c.read();
  assert.equal(Buffer.byteLength(feed),base.length+copies*(owl.length+12));
  assert.ok(Buffer.byteLength(feed)<=131072);
  assert.equal(readCatalog(feed,compile).size,6+copies);
});
