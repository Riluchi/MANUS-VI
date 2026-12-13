// Loaded exclusively by the optional local host. Never included in Pages.
function activate(){
  const match=/^#invite-([a-zA-Z0-9_-]{32})$/.exec(location.hash);
  if(!match)return;
  history.replaceState(null,"",location.pathname+location.search);
  document.getElementById("event-code")?.remove();
  invite(match[1]);
  window.dispatchEvent(new Event("manus:ready"));
}
window.addEventListener("hashchange",activate);
activate();

function invite(ticket) {
  const panel=document.createElement("div");
  panel.id="event-code";
  panel.style.cssText="margin-top:14px;padding:14px;border-radius:12px;background:#edf2e9;display:grid;gap:9px";
  const text=document.createElement("p"), action=document.createElement("button");
  text.className="small";text.setAttribute("aria-live","polite");
  action.className="secondary";action.disabled=true;
  const tr=(ja,en)=>document.documentElement.lang==="ja"?ja:en;
  panel.append(text,action);
  document.getElementById("after").after(panel);
  let active=null, sending=false, last="";
  const words=()=>{
    text.textContent=last||tr(
      "イベント招待が届いています。送信すると、この1枚の全筆跡が10分間公開されます。",
      "Event invitation. Sending makes all strokes of this page public for ten minutes.");
    action.textContent=sending?tr("送信中…","Publishing…"):tr("6桁の作品コードを発行…","Get a six-digit code…");
    action.disabled=!active||sending;
  };
  words();
  panel.addEventListener("manus:ink",event=>{
    active=event.detail;
    if(!sending){last="";words();}
  });
  action.onclick=async()=>{
    if (!active || sending) return;
    const selected=active;
    const target=location.host+"  ·  "+selected.mode.toUpperCase()+"  ·  "+selected.strokes.length+
      tr(" 筆"," strokes");
    if (!confirm(target+"\n\n"+tr(
      "この1枚の線を公開しますか？\n一覧はコードを知らない人も読めます。個人情報や他人の作品は送らないでください。10分後に一覧から消えても、取得済みの絵は残る場合があります。",
      "Publish this drawing? Anyone can read the catalog without knowing the code. Keep private information and other artists’ work out. Copies may outlive the ten-minute listing."))) return;
    sending=true;
    words();
    try{
      const response=await fetch("/publish",{
        method:"POST",credentials:"omit",mode:"same-origin",cache:"no-store",redirect:"error",
        referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000),
        headers:{"Content-Type":"text/plain;charset=UTF-8","Authorization":"Bearer "+ticket},
        body:selected.text
      });
      if(!response.ok){
        last=({
          403:tr("招待は使用済みか期限切れです。","Invite expired or already used."),
          409:tr("一覧が満杯です。少し待ってください。","Catalog full. Please wait."),
          422:tr("末尾改行を含め16,000字以内の筆跡が必要です。","Use at most 16,000 characters including the final line break."),
          429:tr("少し待ってから再試行してください。","Wait a moment and try again.")
        })[response.status]||tr("送信できませんでした。","Could not publish.");
        return;
      }
      const {code,mode,expires}=await response.json();
      if(!/^[4-9][0-9]{5}$/.test(code)||mode!==selected.mode.toUpperCase()||!Number.isFinite(expires))throw Error();
      ticket=null;
      const number=document.createElement("strong");
      number.style.cssText="font:600 28px var(--mono);letter-spacing:0.1em;color:var(--jade)";
      number.textContent=code;
      const deadline=new Date(expires).toLocaleTimeString();
      text.textContent=tr("公開中　"+deadline+" まで。","Public until "+deadline+". ")+mode+" → Load code → Run text";
      action.replaceWith(number);
      const expiresAfter=Math.min(600000,Math.max(0,expires-Date.now()));
      setTimeout(()=>{
        number.hidden=true;
        text.textContent=tr("掲載期間が終了しました。","This code has expired.");
      },expiresAfter);
      return;
    } catch {
      last=tr("結果を確認できません。主催者に一覧の確認を依頼してください。","No confirmation. Ask the host to check the list.");
    } finally {
      if(ticket){sending=false;words();}
    }
  };
}
