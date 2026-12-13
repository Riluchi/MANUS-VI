export const byId=id=>document.getElementById(id);

const icons={
  book:"M12 6C8 3 5 4 2 4v14c4 0 6 0 10 2 4-2 6-2 10-2V4c-3 0-6-1-10 2zm0 0v14",
  box:"M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5V14",
  github:"M9 21.5v-3.7c-3 .8-4.1-.3-4.8-1.9-.4-.9-1.3-1.5-1.3-1.5m12.2 7.1v-4.1c0-1-.4-1.6-.9-2 3.5-.4 5.9-1.6 5.9-6.1 0-1.2-.5-2.3-1.2-3.1 0 0 .5-1.4-.2-3.1-1.8 0-3.5 1.3-3.5 1.3a13 13 0 0 0-6.5 0S7 3.1 5.2 3.1c-.7 1.7-.2 3.1-.2 3.1-.7.8-1.2 1.9-1.2 3.1 0 4.5 2.4 5.7 5.9 6.1-.6.5-.9 1.5-.8 2.4",
  zoom:"M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
  shrink:"M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5",
  reset:"M4 9a8 8 0 1 1 .8 8M4 3v6h6",
  play:"M7 4.5 19 12 7 19.5Z", pause:"M7 5h3v14H7zM14 5h3v14h-3z",
  works:"M3 4h18v16H3zm0 12 6-6 6 7 3-4 3 3M16.5 8.5h.1m-.1-1a1 1 0 1 0 .01 0",
  stars:"m10 3 2.4 7.5L20 13l-7.6 2.5L10 23l-2.4-7.5L0 13l7.6-2.5L10 3Zm9-2v6m-3-3h6",
  type:"M4 8V4h16v4M12 4v16m-4 0h8", upload:"M4 14v6h16v-6M12 16V3M6 9l6-6 6 6",
  save:"M4 14v6h16v-6M12 3v13M6 10l6 6 6-6",
  copy:"M8 8h12v13H8zM4 16V3h12", close:"M5 5l14 14M5 19 19 5",
  dice:"M5 2h14q3 0 3 3v14q0 3-3 3H5q-3 0-3-3V5q0-3 3-3Zm2 5h1v1H7zm9 9h1v1h-1zm-4.5-4.5h1v1h-1z",
  link:"M10 13.8a4.8 4.8 0 0 0 6.9 0l3-3a4.8 4.8 0 0 0-6.8-6.9L11.9 5M14 10.2a4.8 4.8 0 0 0-6.9 0l-3 3a4.8 4.8 0 0 0 6.8 6.9l1.2-1.1",
  external:"M10 5H4v15h15v-6M13 3h8v8m0-8L10 14",next:"m9 5 7 7-7 7",prev:"m15 5-7 7 7 7"
};
export function icon(node,id) {
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg");
  for (const [key,v] of Object.entries({viewBox:"0 0 24 24",stroke:"currentColor","stroke-width":"1.75",fill:["pause","play"].includes(id)?"currentColor":"none","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"})) svg.setAttribute(key,v);
  const path=document.createElementNS(ns,"path");
  path.setAttribute("d",icons[id]); svg.append(path);
  node.replaceChildren(svg);
}

const en = {
  guess:"What is taking shape?",guessHint:"Watch the drawing unfold. See who can guess it first!",finishQuiz:"Leave quiz",how:"How to use",kit:"Toolkit",works:"Gallery",ai:"Ask AI",letters:"Text",file:"Import",select:"Choose a drawing",
  quiz:"Play a quiz",link:"Copy artwork link",answer:"Reveal",code:"Work code",aiTitle:"Draw with AI",
  subject:"1   Your subject",subjectHint:"A dragon above a lake",getPrompt:"Copy prompt",forAi:"Send these instructions to the AI of your choice.",
  pasteAi:"2   Paste its response",demo:"Try example",pasteHint:"Paste the command block here",opt:"Simplify points",spec:"Syntax guide",
  typeTitle:"Draw text",msg:"Japanese, Latin letters and numbers",msgHint:"Enter your message",style:"Decoration",plain:"None",framed:"Frame",sparkle:"Starlight",
  align:"Alignment",center:"Center",left:"Left",right:"Right",share:"Share this page as a link",prev:"Previous page",next:"Next page",multi:"Long messages split into pages. Clear the board before pasting the next page.",
  import:"Import strokes",offline:"Convert FBX / STL",choose:"Choose a file or drop it here",pasteFile:"Or paste source",trySVG:"Try SVG",fileHint:"Paste SVG, D/M/U or MANUS commands",private:"Processed on this device",
  copy:"Copy for VRChat",download:"Download TXT",foot:"A trail pen studio for the VRChat world Evening Ink",credit:"Credits & licenses",
  play:"Replay",pause:"Pause",progress:"Stroke number",speed:"Playback speed",reset:"Reset angle",full:"Expand preview",shrink:"Exit full view",close:"Close"
};
const ja = {
  subjectHint:"例　湖の上を飛ぶドラゴン",pasteHint:"AIの回答から命令文を貼り付け",msgHint:"描きたい文字を入力",fileHint:"SVG、D/M/U、MANUS命令文に対応",
  share:"このページの筆跡をリンクで共有",prev:"前のページ",next:"次のページ",download:"TXTを保存",play:"筆順を再生",pause:"一時停止",progress:"筆順",speed:"再生速度",reset:"向きを戻す",full:"プレビューを拡大",shrink:"拡大を終了",close:"閉じる"
};

export function label(button, key,lang) {
  const caption=(lang==="ja"?ja:en)[key];
  button.setAttribute("aria-label",caption);
  button.title=caption;
}
export function translate(lang) {
  const isJa=lang==="ja";
  document.documentElement.lang=lang;
  document.title="MANUS-VI — "+(isJa?"ペンスタジオ":"Trail Pen Studio");
  for(const node of document.querySelectorAll("[data-t]")){
    ja[node.dataset.t]??=node.textContent;
    node.textContent=(isJa?ja:en)[node.dataset.t];
  }
  for(const n of document.querySelectorAll("[data-ph]")) n.placeholder=(isJa?ja:en)[n.dataset.ph];
  for(const n of document.querySelectorAll("[data-label]")) label(n,n.dataset.label,lang);
  byId("language").textContent=isJa?"EN":"日本語";
}
export function create(tag,text,cls) {
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}

export const repo = "https://github.com/Riluchi/MANUS-VI";
export const site = "https://riluchi.github.io/MANUS-VI/";
const releases=repo+"/releases/latest";
export function dialog(type,language,load,manualText=""){
  const t=(a,b)=>language==="ja"?a:b;
  const body=byId("dialog-body"), modal=byId("modal");
  body.replaceChildren();
  const title=s=>byId("modal-title").textContent=s;
  const p=text=>body.appendChild(create("p",text));
  const h=text=>body.appendChild(create("h3",text));
  const link=(text,href)=>{
    const a=create("a",text+" ↗");
    a.href=href;a.rel="noopener noreferrer";a.target="_blank";body.append(a);
  };
  let focus;
  if(type==="guide"){
    title(t("ワールドで描く","Draw in VRChat"));
    h(t("1　作品を用意","1   Prepare the drawing"));
    p(t("作品を選ぶか、AIの命令文・文字・SVGから作ります。再生ボタンで筆順を確認し、「VRChat 用にコピー」を押します。","Choose an artwork, AI instructions, text or an SVG. Preview the strokes with Play and select Copy for VRChat."));
    h(t("2　ワールドでペンを借りる","2   Borrow the pen"));
    p(t("対応ワールドの操作盤でペンを借り、前の絵があれば作者に確認して Clear。2D board または 3D origin を選びます。3Dでは始点をつかんで移動し、離します。","In a compatible world, borrow the pen. Ask the artist before clearing a previous drawing. Select 2D board or 3D origin. For 3D, move and drop the origin marker."));
    h(t("3　貼り付けて再生","3   Paste and play"));
    p(t("PCで入力欄をクリックし Ctrl+A → Backspace → Ctrl+V → Run text。Stop で中止、Clear で消去。使い終わったらペンを返します。","On PC, select the input field. Ctrl+A → Backspace → Ctrl+V → Run text. Stop pauses further strokes. Clear removes this drawing. Return the pen when done."));
    p(t("スマホから作品帖を見ている場合は、作品コード対応版の操作盤で6桁を入力できます。自作データはPCのページでコピーしてください。","On mobile, gallery codes work with a code-enabled station. For personal creations, copy the commands on PC."));
    link(t("詳しい手順と動作状況","Full guide and availability"),repo+"#readme");
  }else if(type==="kits"){
    title(t("制作キット","Creator toolkit"));
    p(t("イラストはこのページだけで作れます。手元のツールに組み込む場合はこちら。","This page runs on its own. For offline creation and custom workflows, use the kits below."));
    h("Codex");
    p(t("次のうち使いたい方をCodexに渡し、導入後にスキル名とお題を入力します。","Send either install request to Codex and then mention the skill with your subject."));
    for(const m of ["2d","3d"])body.append(create("pre","$skill-installer "+repo+"/tree/main/skills/manus-vi-"+m));
    body.append(create("pre",t("$manus-vi-2d 月夜の猫を一枚描いて","$manus-vi-2d Draw a cat under the moon.")));
    link(t("スキルとオフライン版の使い方","Skills & offline instructions"),repo+"/tree/main/docs/portable");
    h(t("単体版とUnity版","Standalone & Unity"));
    p(t("Drawing Studio は SVG・FBX・STL に対応。Unity 版はワールド制作者向けです。","Drawing Studio supports SVG, FBX and STL. The Unity kit is for world creators."));
    link(t("GitHubで配布ファイルを見る","View downloads on GitHub"),releases);
    link(t("描画言語を読む","Explore the language"),repo+"/tree/main/docs/language");
  }else if(type==="credits"){
    title(t("出典とライセンス","Credits & licenses"));
    p(t("作品帖の全作品 © 2026 Riluchi。再利用時には作品名と作者、出典、ライセンスを明記し、変更があれば記載してください。","All gallery works © 2026 Riluchi. Credit the artwork, artist and source, include the license and note your changes."));
    link("MANUS-VI · Riluchi · CC BY 4.0",repo+"/blob/main/examples/LICENSE.md");
    link("Creative Commons Attribution 4.0","https://creativecommons.org/licenses/by/4.0/");
    p(t("日本語の筆画は KanjiVG © 2009–2026 Ulrich Apel を折れ線化して利用しています。共有時はこの帰属表示とライセンスを添えてください。","Japanese glyphs use KanjiVG © 2009–2026 Ulrich Apel, converted to polylines. Include the credit and license when sharing."));
    link("KanjiVG","https://kanjivg.tagaini.net/");
    link("Creative Commons Attribution-ShareAlike 3.0","https://creativecommons.org/licenses/by-sa/3.0/");
    link("MANUS-VI · MIT",repo+"/blob/main/LICENSE");
    p(t("入力した内容はこの端末内で処理します。AIに渡す指示と、ワールドに貼るデータは自分で選んでコピーしてください。","Inputs are processed locally. You choose what to copy to an AI or share in a world."));
  }else if(type==="codes"){
    title(t("作品コード","Work codes"));
    p(t("作品帖の6桁の番号を入力して呼び出します。対応ワールドでは同じ番号で読み込めます。","Enter a six-digit gallery code. The same code works in a compatible world."));
    const line=create("div",null,"row"), input=create("input"), go=create("button",t("開く","Open"),"primary");
    input.inputMode="numeric"; input.autocomplete="off"; input.placeholder="100002"; input.maxLength=12;
    input.setAttribute("aria-label",t("6桁の作品コード","Six-digit work code"));
    const result=create("p",null,"warn");
    result.setAttribute("role","alert");
    const submit=()=>{
      if(load(input.value.trim()))modal.close();
      else result.textContent=t("作品帖にない番号です。6桁の数字を確認してください。","Code not found. Check the six digits.");
    };
    go.onclick=submit;
    input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();submit();}};
    line.append(input,go);body.append(line,result);
    p(t("新しい作品の番号は管理者が登録します。このページから作品が自動で公開されることはありません。","New gallery codes are assigned by the curator. Your drawings are never published automatically."));
    focus=input;
  }else if(type==="share"){
    title(t("この1枚を共有","Share this drawing"));
    p(t("いまの筆跡をリンクに含めます。送信先を確認してください。リンクを知る人は全員、絵や描いた文字を見られます。","The link contains these strokes. Anyone with the link can read the drawing, including any lettering."));
    p(t("元の指示文やSVGファイルは含みません。長いリンクを送れない場合はTXTをお使いください。","Prompts and SVG files stay on your device. Use TXT if the link is too long."));
    p(t("掲載時は作品の出典、使用した文字の権利表示を別途添えてください。","Include art and glyph credits when sharing."));
    const b=create("button",t("リンクをコピー","Copy link"),"primary");
    b.onclick=()=>{modal.close();load()};
    body.append(b);
  }else{
    title(t("手動でコピー","Copy manually"));
    p(t("下の内容をすべて選択してコピーしてください。","Select all the text below and copy it."));
    focus=create("textarea");focus.id="manual";focus.readOnly=true;focus.rows=9;focus.value=manualText;
    focus.setAttribute("aria-label",t("コピーする内容","Text to copy"));
    body.append(focus);
  }
  modal.showModal();
  modal.scrollTop=0;
  if(focus){focus.focus();focus.select()}
}
