import {titles,readCatalog} from "./catalog.mjs";
import {compile,compileSVG,LIMITS} from "./engine/index.mjs";
import {lettering} from "./letters.mjs";
import {pack,unpack} from "./share.mjs";
import {initialPose,render} from "./ink.mjs";
import {samples,sampleSVG,promptFor} from "./prompt.mjs";
import {byId as $,translate,label,icon,create,dialog,site,repo} from "./ui.mjs";

let lang=new URLSearchParams(location.search).get("lang")==="en" ? "en" : "ja";
const tr=(ja,en)=>lang==="ja"?ja:en;
const flow = ["works","ai","letters","file"];
const state = {tab:"works",item:titles[0],blind:false,aiMode:"2d",drafts:{"2d":"","3d":""},pages:[],page:0};
const canvas=$("canvas"), scrub=$("progress");
let drawing=null, pose=initialPose(), frame=0, loaded=new Map(), selectedFile="", readId=0, linked=null;
let noteTimer,loading=true,typedTimeout;
const thumbCanvases=new Map();

function notify(message){
  clearTimeout(noteTimer);
  $("notice").textContent=message; $("notice").hidden=false;
  noteTimer=setTimeout(()=>$("notice").hidden=true,3500);
}
function paint(){
  const count=Number(scrub.value), n=drawing?.strokes.length??0;
  scrub.style.setProperty("--pct",(n?count*100/n:0)+"%");
  $("strokeCount").value=`${count} / ${n}`;
  render(canvas,drawing,count,pose);
}
function playLabel(){
  const id=frame?"pause":"play";
  icon($("play").firstElementChild,id); label($("play"),id,lang);
}
function pause(){
  cancelAnimationFrame(frame); frame=0; playLabel();
}
function play(restart=false){
  if(!drawing)return;
  if(frame && !restart){pause();return}
  pause();
  const max=drawing.strokes.length;
  if(restart || Number(scrub.value)===max)scrub.value=0;
  let pos=Number(scrub.value),t0=performance.now();
  paint();
  function tick(t){
    pos+=Math.min(200,t-t0)/180*Number($("speed").value);
    t0=t;
    const step=Math.min(max,Math.floor(pos));
    if (step!==Number(scrub.value)) {scrub.value=step; paint()}
    if(step>=max)pause();
    else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);playLabel();
}
// An optional event host can add an invitation panel to its own local copy.
function syncInvitation(result) {
  $("event-code")?.dispatchEvent(new CustomEvent("manus:ink",{detail:result}));
}
window.addEventListener("manus:ready",()=>syncInvitation(drawing));
function setDrawing(result,caption,empty="",failed=false){
  syncInvitation(result);
  pause();
  drawing=result;
  pose=initialPose();
  const spatial=result?.mode==="3d";
  const mode=spatial?"3D origin":"2D board";
  $("mode").textContent=result?mode.toUpperCase():(state.tab==="ai"?state.aiMode.toUpperCase():"MANUS-VI");
  $("caption").textContent=caption;
  canvas.setAttribute("aria-label",caption||empty);
  canvas.classList.toggle("drag",spatial);
  canvas.tabIndex=spatial?0:-1;
  $("tip").hidden=$("resetView").hidden=!spatial;
  $("tip").textContent=tr("ドラッグで回転","Drag to rotate");
  $("empty").textContent=empty;
  $("empty").hidden=!!result;
  scrub.max=String(result?.strokes.length??1);scrub.value=result?scrub.max:0;
  $("share").hidden=state.tab==="works";
  for(const id of ["play","progress","speed","copy","save","share"])$(id).disabled=!result;
  $("status").dataset.state=failed?"invalid":result?"ok":"standby";
  $("status").textContent=failed?tr("要修正","Check input"):result?tr("貼付OK","Ready"):tr("入力待ち","Ready for input");
  $("points").textContent=result?result.points.toLocaleString("en")+tr(" 点"," pts"):"";
  $("budget").textContent=result?result.crlf.toLocaleString("en")+" / 16,000"+tr(" 字"," chars"):"";
  $("budget").title=tr("改行はCRLF換算","Newlines counted as CRLF");
  $("fill").style.width=(result?result.crlf/160:0)+"%";
  $("issues").textContent=failed?empty:(result?.warnings.join("\n")??"");
  $("issues").classList.toggle("error",failed);
  $("issues").hidden=!$("issues").textContent;
  $("after").textContent=result?
    "Take pen → "+mode+(spatial?tr(" → 始点を置く"," → Drop origin"):"")+tr(" → 貼り付け → Run text"," → Paste → Run text"):
    tr("生成した筆跡はこの端末で確認できます。","Preview your strokes here.");
  paint();
}
function invalid(e){
  setDrawing(null,"",e.message||String(e),true);
}
function drawTiles(){
  for(const [code,node] of thumbCanvases){
    const item=loaded.get(code);
    if(item)render(node,item,item.strokes.length,initialPose(),true);
  }
}
function renderTiles(){
  $("tiles").replaceChildren();
  thumbCanvases.clear();
  for(const item of titles){
    const art=loaded.get(item.code);
    if(!art)continue;
    const btn=create("button",null,"tile");
    btn.setAttribute("aria-pressed",String(item===state.item));
    btn.dataset.code=item.code;
    const c=create("canvas");
    c.width=c.height=100;c.setAttribute("aria-hidden","true");
    thumbCanvases.set(item.code,c);
    btn.append(c,create("b",item[lang]),create("span",art.mode.toUpperCase(),"tag"));
    btn.onclick=()=>choose(item);
    $("tiles").append(btn);
  }
  drawTiles();
}
function updateUrl(){
  if(location.protocol==="file:")return;
  const url=new URL(location.href);
  if(lang==="en")url.searchParams.set("lang","en");
  else url.searchParams.delete("lang");
  url.hash=state.tab==="works"&&!state.blind?state.item.code:"";
  history.replaceState(null,"",url);
}
function displayWork(){
  $("quiz").disabled=loaded.size<2;
  $("tiles").hidden=$("workLink").hidden=$("useCode").hidden=state.blind;
  $("challenge").hidden=$("reveal").hidden=!state.blind;
  $("currentCode").textContent=state.blind?"":state.item.code;
  for(const node of $("tiles").children)node.setAttribute("aria-pressed",String(!state.blind && node.dataset.code===state.item.code));
  if(!loaded.size){
    $("workLink").disabled=$("useCode").disabled=true;
    setDrawing(null,"",loading?tr("読み込み中…","Loading…"):tr("作品帖を開けません。ページを再読み込みしてください。","Unable to load the gallery. Reload this page."),!loading);
    return;
  }
  $("workLink").disabled=$("useCode").disabled=false;
  setDrawing(loaded.get(state.item.code),state.blind?tr("お題","Mystery"):state.item[lang]);
  drawTiles();
  if(state.blind)play(true);
}
function choose(item,blind=false){
  if(!item || !loaded.has(item.code))return false;
  state.item=item;state.blind=blind;
  switchTab("works");
  return true;
}
function enterCode(code){return choose(titles.find(t=>t.code===code))}
function showPage(){
  const n=state.pages.length;
  $("pages").hidden=n<2;
  $("prev").disabled=state.page<=0;
  $("next").disabled=state.page>=n-1;
  $("page").textContent=`${state.page+1} / ${n}`;
  setDrawing(state.pages[state.page]??null,tr("文字","Text")+(n>1?" · "+$("page").textContent:""),tr("文字を入力してください","Enter your text"));
}
function refresh(){
  clearTimeout(typedTimeout);
  try{
    if(state.tab==="works"){displayWork();return}
    if(state.tab==="letters"){
      $("pages").hidden=true;
      state.pages=lettering($("message").value,{lang,frame:$("frame").value,align:$("align").value});
      state.page=Math.min(state.page,Math.max(0,state.pages.length-1));showPage();return;
    }
    const ai=state.tab==="ai", source=$(ai?"source":"inputFile").value;
    if(!source.trim()){
      setDrawing(null,"",ai?tr("指示をAIに送り、返ってきた命令を貼り付けてください。\n「作例を試す」でも描けます。","Send your prompt to an AI and paste the commands here.\nOr try the built-in example."):tr("SVG やペンの命令文を読み込んでください。","Open an SVG or a pen command file."));return;
    }
    const svg=!ai && (source.trimStart().startsWith("<") || /^\s*```svg/i.test(source));
    const options={lang,optimize:$(ai?"reduce":"fitFile").checked};
    if(ai)options.mode=state.aiMode;
    const data=svg?compileSVG(source,options):compile(source,options);
    if(!ai && linked && source===linked.text)data.warnings.push(...linked.warnings);
    setDrawing(data, ai?tr("AI の筆跡","AI drawing"):(selectedFile|| (svg?"SVG":"MANUS-VI")));
  }catch(e){invalid(e)}
}
function switchTab(id){
  state.tab=id;
  flow.forEach(tab=>{
    $(tab).hidden=tab!==id;
    $("t-"+tab).tabIndex=tab===id?0:-1;
    $("t-"+tab).setAttribute("aria-selected",String(tab===id));
  });
  if(id!=="works")state.blind=false;
  updateUrl();
  refresh();
}

function onEdit(){
  // Never allow a copy of stale data while conversion is pending.
  clearTimeout(typedTimeout);
  pause();drawing=null;syncInvitation(null);
  $("copy").disabled=$("share").disabled=$("save").disabled=true;
  state.page=0;
  state.pages=[];
  $("pages").hidden=true;
  $("prev").disabled=$("next").disabled=true;
  typedTimeout=setTimeout(refresh,100);
}

async function copyText(value,ok){
  if(!value)return;
  try{
    if(!navigator.clipboard?.writeText)throw Error();
    await navigator.clipboard.writeText(value);
    notify(ok);
  }catch{dialog("manual",lang,enterCode,value)}
}
async function readDrawing(file){
  if(!file)return;
  const id=++readId;
  selectedFile=file.name;$("filename").textContent=selectedFile;
  $("inputFile").value="";
  clearTimeout(typedTimeout);
  setDrawing(null,"",tr("読み込み中…","Reading…"));
  try{
    const svg=/\.svg$/i.test(file.name);
    if(!/\.(svg|txt|manus)$/i.test(file.name))throw Error(tr("SVG、TXT、MANUSを選んでください。FBX・STL は制作キットで変換できます。","Choose SVG, TXT or MANUS. Use the toolkit for FBX and STL."));
    if(file.size>(svg?LIMITS.svg:LIMITS.program)*4)throw Error(tr("ファイルが大きすぎます。","File too large."));
    const str=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    if(id!==readId || state.tab!=="file")return;
    if(str.length>(svg?LIMITS.svg:LIMITS.program))throw Error(tr("ファイルが大きすぎます。","File too large."));
    if(svg && !str.trimStart().startsWith("<"))throw Error(tr("SVGソースを確認してください。","Check your SVG source."));
    $("inputFile").value=str;
    refresh();
  }catch(e){if(id===readId&&state.tab==="file")invalid(e)}
}
function localize(){
  translate(lang);
  $("syntax").href=repo+(lang==="ja"?"/tree/main/docs/language":"/blob/main/docs/language/en.md");
  if(selectedFile)$("filename").textContent=selectedFile;
  renderTiles();refresh();playLabel();
  label($("zoom"),document.body.classList.contains("big")?"shrink":"full",lang);
}
function changeMode(mode){
  state.drafts[state.aiMode]=$("source").value;
  state.aiMode=mode;$("source").value=state.drafts[mode];
  for(const node of $("dimensions").children)node.setAttribute("aria-pressed",String(node.dataset.mode===mode));
  refresh();
}
function toggleZoom(){
  const open=document.body.classList.toggle("big");
  document.querySelector(".board").classList.toggle("expanded",open);
  for(const selector of ["header",".panel","footer"])document.querySelector(selector).inert=open;
  icon($("zoom").firstElementChild,open?"shrink":"zoom");
  label($("zoom"),open?"shrink":"full",lang);
  paint();
}

for(const node of document.querySelectorAll("[data-icon]"))icon(node,node.dataset.icon);
for(const button of document.querySelectorAll("[data-open]"))button.onclick=()=>dialog(button.dataset.open,lang,enterCode);
$("close").onclick=()=>$("modal").close();
$("modal").onclick=e=>{
  const r=$("modal").getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$("modal").close();
};
$("language").onclick=()=>{lang=lang==="ja"?"en":"ja";localize();updateUrl()};
flow.forEach((tab,i)=>{
  const node=$("t-"+tab);node.onclick=()=>switchTab(tab);
  node.onkeydown=e=>{
    const next={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key];
    if(next===undefined)return;
    e.preventDefault();switchTab(flow[next]);$("t-"+flow[next]).focus();
  };
});
$("quiz").onclick=()=>{
  const options=titles.filter(t=>t!==state.item && loaded.has(t.code));
  choose(options[Math.floor(Math.random()*options.length)],true);
};
$("reveal").onclick=()=>{
  state.blind=false;updateUrl();displayWork();
};
$("endQuiz").onclick=()=>choose(titles[0]);
$("workLink").onclick=()=>copyText(site+(lang==="en"?"?lang=en":"")+"#"+state.item.code,tr("作品のリンクをコピーしました。","Artwork link copied."));
$("play").onclick=()=>frame?pause():play();
scrub.oninput=()=>{pause();paint()};
$("zoom").onclick=toggleZoom;
document.addEventListener("keydown",e=>{if(e.key==="Escape" && document.body.classList.contains("big"))toggleZoom()});
$("resetView").onclick=()=>{pose=initialPose();paint()};
let pressed=null;
function rotate(x,y){
  pose.yaw+=x;pose.pitch=Math.max(-1.54,Math.min(1.54,pose.pitch+y));
  paint();
}
canvas.onpointerdown=e=>{
  if(drawing?.mode!=="3d")return;
  canvas.setPointerCapture(e.pointerId);pressed=e;
};
canvas.onpointermove=e=>{
  if(pressed?.pointerId!==e.pointerId)return;
  rotate((e.clientX-pressed.clientX)*.011,(e.clientY-pressed.clientY)*.011); pressed=e;
};
canvas.onlostpointercapture=()=>pressed=null;
canvas.onkeydown=e=>{
  if(drawing?.mode!=="3d")return;
  const step={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowDown:[0,.12],ArrowUp:[0,-.12]}[e.key];
  if(step){e.preventDefault();rotate(...step)}
};
for(const b of $("dimensions").children)b.onclick=()=>changeMode(b.dataset.mode);
$("prompt").onclick=()=>{
  try{copyText(promptFor($("subject").value,state.aiMode,lang),tr("指示をコピーしました。お使いのAIに貼り付けてください。","Prompt copied. Paste it into your AI chat."))}
  catch(e){notify(e.message);$("subject").focus()}
};
const example=(field,value)=>{
  if(field.value.trim() && field.value!==value && !confirm(tr("いまの入力を作例で置き換えますか？","Replace the current input with an example?")))return;
  field.value=value;field.dispatchEvent(new Event("input"));refresh();
};
$("demo").onclick=()=>example($("source"),samples[state.aiMode]);
$("sampleSvg").onclick=()=>example($("inputFile"),sampleSVG);
for (const id of ["source","message","inputFile"]) {
  $(id).oninput=()=>{
    if(id==="inputFile"){
      readId++;selectedFile="";linked=null;
      $("filename").textContent=tr("またはデータを貼り付け","Or paste source");
    }
    onEdit();
  };
}
for(const id of ["reduce","frame","align","fitFile"])$(id).onchange=refresh;
$("prev").onclick=()=>{state.page--;showPage()};
$("next").onclick=()=>{state.page++;showPage()};
$("pick").onchange=e=>{readDrawing(e.target.files[0]);e.target.value=""};
$("drop").ondragover=e=>{e.preventDefault();$("drop").classList.add("over")};
$("drop").ondragleave=()=>$("drop").classList.remove("over");
$("drop").ondrop=e=>{e.preventDefault();$("drop").classList.remove("over");readDrawing(e.dataTransfer.files[0])};
$("copy").onclick=()=>copyText(drawing?.text,tr("コピーしました。入力欄を空にして貼り付け、Run text。","Copied. Clear the input field, paste and select Run text."));
$("share").onclick=()=>{
  if(!drawing)return;
  const link=site+(lang==="en"?"?lang=en":"")+pack(drawing);
  dialog("share",lang,()=>copyText(link,tr("共有リンクをコピーしました。","Drawing link copied.")));
};
$("save").onclick=()=>{
  if(!drawing)return;
  const a=create("a");
  const filename=state.tab==="works"&&!state.blind?state.item.file:state.tab==="letters"?"Page-"+(state.page+1):"Drawing";
  a.href=URL.createObjectURL(new Blob([drawing.text],{type:"text/plain;charset=utf-8"}));
  a.download="MANUS-VI-"+filename+"-"+drawing.mode.toUpperCase()+".txt";
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
new ResizeObserver(()=>paint()).observe($("surface"));
new ResizeObserver(drawTiles).observe($("tiles"));
function readHash(){
  const frag=location.hash;
  if(!frag)return;
  if(!frag.startsWith("#ink1-")){
    if(!enterCode(frag.slice(1)))notify(tr("この作品コードは見つかりません。","Artwork code not found."));
    return;
  }
  try{
    const result=unpack(frag,lang);
    if($("inputFile").value && !confirm(tr("現在の読込欄を共有作品に置き換えますか？","Replace the current import with a shared drawing?")))return;
    readId++;
    linked=result;
    selectedFile=tr("共有された筆跡","Shared drawing");
    $("filename").textContent=selectedFile;
    $("fitFile").checked=false;
    $("inputFile").value=result.text;
    switchTab("file");
  }catch(e){notify(e.message)}
}
window.addEventListener("hashchange",readHash);
localize();
async function start(){
  try{
    // The offline build embeds the exact same vetted catalog.
    const inline=document.getElementById("offline-catalog");
    const text=inline?inline.textContent:await (async()=>{
      const res=await fetch("./codes.txt",{credentials:"omit",cache:"no-cache"});
      if(!res.ok)throw Error("Catalog unavailable");
      return res.text();
    })();
    const items=readCatalog(text,compile);
    if(!titles.every(t=>items.has(t.code)))throw Error("Gallery mismatch");
    loaded=items;renderTiles();
  }catch(e){console.warn(e.message)}
  finally{loading=false;if(state.tab==="works")displayWork();readHash()}
}
start();
