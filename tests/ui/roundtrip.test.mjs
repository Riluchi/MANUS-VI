import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { titles,readCatalog } from "../../web/catalog.mjs";
import {compile,compileSVG} from "../../web/engine/index.mjs";
import {lettering} from "../../web/letters.mjs";
import {pack,unpack} from "../../web/share.mjs";
import {promptFor,sampleSVG,samples} from "../../web/prompt.mjs";

const raw=readFileSync(new URL("../../web/codes.txt",import.meta.url),"utf8");
function valid(item) {
  assert.equal(item.text.replaceAll("\n","\r\n").length,item.crlf);
  assert.equal(item.text.at(-1),"U");
  assert.ok(item.crlf<=16000);
  assert.deepEqual(compile(item.text).strokes,item.strokes);
}
test("all 6 gallery codes and coordinate-only links round trip",()=>{
  const collection=readCatalog(raw,compile);
  assert.equal(collection.size,titles.length);
  assert.ok(titles.length>=6);
  for(const {code} of titles){
    const item=collection.get(code);
    valid(item);
    const link=pack(item);
    assert.deepEqual(unpack(link),item);
    assert.throws(()=>unpack(link.slice(0,-1)));
    assert.throws(()=>unpack(link.substring(0,11)+"$"+link.substring(12)));
    assert.throws(()=>unpack(link.slice(0,15)+(link[15]==="a"?"b":"a")+link.slice(16)));
    assert.throws(()=>unpack(link+"=".repeat(18000)));
  }
});
test("reject cut, non-canonical, wrong-mode and duplicate catalogs",()=>{
  for(const input of ["","foo",raw.slice(0,-1),raw+raw,raw.replace("2D","3D"),raw.replace("D ","D  "),"@234567 2D\nLINE 0 0 1 1\nU\n",raw.replace("@","@%")])
    assert.throws(()=>readCatalog(input,compile));
});
test("publisher-supplied prompt examples are valid commands in both languages",()=>{
  for(const lang of ["ja","en"])for (const mode of ["2d","3d"]){
    const prompt=promptFor("海辺の灯台",mode,lang);
    assert.ok(prompt.includes("海辺の灯台"));
    assert.ok(prompt.endsWith(samples[mode]));
    valid(compile(samples[mode],{lang,mode}));
    assert.throws(()=>compile(samples[mode],{mode:mode==="2d"?"3d":"2d"}));
  }
  assert.throws(()=>promptFor(" ","2d"));
  valid(compileSVG(sampleSVG));
});
test("wrapping, paging, Japanese glyph credit and unshareable inputs",()=>{
  for(const frame of ["plain","sparkle","framed"])for (const align of ["left","center","right"]){
    const result=lettering("夕凪の線\nMANUS-VI\nﾊﾟﾝﾀﾞ",{align,frame});
    assert.equal(result.length,1);
    valid(result[0]);
    assert.match(unpack(pack(result[0])).warnings[0],/KanjiVG/);
  }
  for(const text of ["あいうえお夕凪の線".repeat(20),"旅客機".repeat(40),"曇".repeat(75),"光\n".repeat(24)]){
    const pages=lettering(text,{frame:"sparkle"});
    assert.ok(pages.length>1);
    for(const drawing of pages)valid(drawing);
  }
  assert.throws(()=>lettering("🥠"));
  assert.throws(()=>lettering("a".repeat(1001)));
  assert.deepEqual(lettering("   \n"),[]);
});
