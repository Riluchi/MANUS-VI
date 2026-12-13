// Build an A4 handout using the station's QR and the actual Owl command file.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {compile} from "../web/engine/index.mjs";

const file=path=>fileURLToPath(new URL("../"+path,import.meta.url));
const load=path=>readFileSync(file(path),"utf8");
const url="https://riluchi.github.io/MANUS-VI/";
const qr=readFileSync(file("unity/Assets/AITrail/Station/Gallery/StudioQR.png")).toString("base64");
const {strokes}=compile(load("examples/Owl.txt"));
assert.equal(strokes.length,231);
const path=strokes.map(s=>"M"+s.map(([x,y])=>x+" "+(999-y)).join("L")).join("");
const logo=load("web/mark.svg").trim();
const labels=load("web/codes.txt");
for(const [id,dim] of [["100001",2],["100002",2],["300001",3]])assert(labels.includes("@"+id+" "+dim+"D\n"));

const html=`<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<title>MANUS-VI | はじめての一枚 · Quick start</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font:400 10.5pt/1.5 "Noto Sans JP","Yu Gothic",sans-serif;color:#133e38}
a{color:inherit;text-decoration:none}
main{width:210mm;height:296.8mm;padding:12mm 15mm 10mm;display:flex;flex-direction:column}
header,footer,.feature,.brand,.code,.row{display:flex;align-items:center}
header,footer,.feature{justify-content:space-between}
header{border-bottom:.45mm solid #173f3b;padding-bottom:4mm}
header aside{font:700 9pt Arial,sans-serif;text-align:right;letter-spacing:.12em}
.brand{font:700 19pt Arial,sans-serif;letter-spacing:.13em;gap:3mm}
.brand svg{height:9.5mm}
.feature{position:relative;padding-top:6mm;gap:3mm}
.intro{width:92mm}
h1,h2,p{margin:0}
h1{font-size:23pt;line-height:1.45;letter-spacing:.01em}
h2{font-size:14pt;margin-bottom:1mm}
.en{font:400 10.8pt/1.32 Arial,sans-serif;color:#425a56}
.intro>.en{font-size:13pt;margin-top:2mm}
.scan{display:flex;align-items:center;gap:3.6mm;margin:5mm 0 1mm}
.scan img{width:35mm;height:35mm;image-rendering:pixelated;margin-left:-2mm}
.scan b{display:block;font-size:11pt}
.scan span{display:block;font-size:10pt}
.address{font:bold 12.7pt Arial,sans-serif;letter-spacing:.02em;border-bottom:.55mm solid #ae4921}
.owl{width:80mm;display:block}
.owl svg{display:block;width:100%}
.caption{text-align:center;font-weight:500;margin:1mm 0}
.caption b,em{color:#a2411c;font-weight:700;font-style:normal}
.section{margin-top:6mm;border-top:.45mm solid #173f3b;padding-top:4.5mm}
.section h2 small{font:700 10pt Arial,sans-serif;margin-left:3mm;letter-spacing:.035em}
.row{gap:4mm;border-bottom:.25mm solid #b5c8be;padding:3.3mm 0}
.number{font:400 21pt Georgia,serif;color:#ad471d;width:10mm;flex:none}
.row p,.box p{font-size:10.6pt}
.row .en,.box .en{font-size:10.4pt;margin-top:.6mm}
.code{gap:5mm;justify-content:space-between;margin:2.6mm 0 0}
.code a{font-weight:600;white-space:nowrap}
.code b{font:bold 12pt Arial,sans-serif;letter-spacing:.07em;margin-right:1.3mm}
.tip{margin-top:3mm}.tip .en{margin-top:.6mm}.box{background:#e7f1eb;padding:4mm 5mm 4.5mm;margin-top:5mm}
.box strong{display:block;font-size:11.5pt;margin-bottom:1mm}
footer{margin-top:auto;border-top:.25mm solid #809b96;padding-top:2.3mm;font:400 8.8pt Arial,sans-serif}
footer a{text-decoration:underline;text-underline-offset:.55mm}
</style></head>
<body><main>
<header>
<a class="brand" href="${url}">${logo}MANUS-VI</a>
<aside>TRAIL PEN &nbsp; / &nbsp; 2D + 3D<br>QUICK START &nbsp; 01</aside>
</header>
<div class="feature">
 <div class="intro">
  <h1>何の絵かな？<br>みんなで当てよう。</h1>
  <p class="en">Guess the picture as it unfolds.</p>
  <a class="scan" href="${url}"><img src="data:image/png;base64,${qr}" alt="スタジオを開く">
  <div><b>スマホで作品を見る</b><span>ログイン不要・無料</span><span class="en">Scan to try the studio.<br>No sign-in needed.</span></div></a>
  <a class="address" href="${url}">riluchi.github.io/MANUS-VI/</a>
 </div>
 <a class="owl" href="${url}#100002">
 <svg viewBox="30 30 939 939" aria-label="月夜のフクロウ" xmlns="http://www.w3.org/2000/svg"><path fill="none" stroke="#154941" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" d="${path}"/></svg>
 <p class="caption">月夜のフクロウ　<b>100002</b>　231 筆</p>
 </a>
</div>
<div class="section">
<h2>ワールドのペンで遊ぶ <small>AT A MANUS-VI STATION</small></h2>
<div class="row"><div class="number">01</div><div>
<p><strong>Take pen</strong> で借り、名前が出るまで待つ。前の絵は作者に聞いてから <strong>Clear</strong>。</p>
<p class="en">Take pen, wait for your name, then ask before clearing a previous drawing.</p>
</div></div>
<div class="row"><div class="number">02</div><div>
<p><strong>Quiz</strong> でお題に挑戦。絵を選ぶならモードを合わせ、6 桁を入力。</p>
<p class="en">Choose Quiz or select a mode and enter a gallery code. In 3D, place and release the origin.</p>
<div class="code">
<a href="${url}#100001"><b>100001</b> 帆船 · 2D</a>
<a href="${url}#100002"><b>100002</b> フクロウ · 2D</a>
<a href="${url}#300001"><b>300001</b> キング · 3D</a>
</div>
</div></div>
<div class="row"><div class="number">03</div><div>
<p>番号を入れたら <em>Load code → Run text</em>。3D は先に始点を動かして離す。</p>
<p class="en">Load code to check the drawing, then Run text to start.</p>
</div></div>
<div class="row"><div class="number">04</div><div>
<p><strong>Stop</strong> は中止、<strong>Clear</strong> は消去。絵を残して交代するときは <strong>Return pen</strong>。</p>
<p class="en">Stop cancels the drawing. Clear erases it. Return pen leaves the picture on display.</p>
</div></div>
</div>
<div class="box">
<strong>自分の AI と描く　<span class="en">Draw with your own AI</span></strong>
<p>スタジオでお題を入力 → 「指示をコピー」で AI に渡す → 返事をスタジオで確認。<br>PC では「VRChat 用にコピー」からペンの入力欄に貼り付け、<b>Run text</b>。</p>
<p class="en">Copy the prompt into your AI, then preview its reply in Studio. On PC, select Copy for VRChat, paste the commands into the station and choose Run text.</p>
</div>
<div class="tip"><p>番号を読み込めないときは、ペンの <b>Owl</b> で同じフクロウを描けます。</p>
<p class="en">If loading a code fails, choose Owl on the station to draw the same picture.</p></div>
<footer><a href="https://github.com/Riluchi/MANUS-VI">github.com/Riluchi/MANUS-VI</a>
<span>Moonlit owl © 2026 Riluchi · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></span></footer>
</main></body></html>`;

mkdirSync(file("output/pdf"),{recursive:true});
const name="output/pdf/MANUS-VI";
if (process.argv.includes("--html")) writeFileSync(file(name+".html"),html);
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  await page.setContent(html);
  await page.emulateMedia({media:"print"});
  await page.evaluate(()=>document.fonts.ready);
  const ok=await page.evaluate(()=>{
    const main=document.querySelector("main");
    const bottom=element=>element.getBoundingClientRect().bottom;
    return document.images[0].naturalWidth>0 && bottom(document.querySelector("footer"))<=bottom(main)-20 &&
        [...document.querySelectorAll("main *")].every(e=>e.getBoundingClientRect().right<=main.getBoundingClientRect().right);
  });
  assert(ok,"Check A4 fit and font support before distribution");
  await page.pdf({path:file(name+".pdf"),format:"A4",preferCSSPageSize:true,printBackground:true,tagged:true});
}finally{await browser.close()}
