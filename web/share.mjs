// A view link contains only bounded pen geometry, never the prompt or raw SVG.
// The checksum catches truncation. It does not authenticate the author.
import {compile} from "./engine/index.mjs";

const checksum = bytes => {
  let hash=2166136261;
  for(const byte of bytes)hash=Math.imul(hash^byte,16777619);
  return hash>>>0;
};
export function pack(drawing) {
  const bytes=[drawing.mode==="2d"?2:3, drawing.warnings.some(w=>w.includes("KanjiVG"))?1:0];
  for(const path of drawing.strokes){
    bytes.push(path.length);
    for(const point of path)for(const v of point)bytes.push(v & 255,(v>>8) & 255);
  }
  const h=checksum(bytes);
  for(let i=0;i<4;i++)bytes.push((h>>>(8*i))&255);
  return "#ink1-"+btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
export function unpack(fragment, lang="ja"){
  const fail=()=>{throw Error(lang==="ja"?"共有リンクが不完全です。リンク全体かTXTを受け取ってください。":"Incomplete drawing link. Ask for the whole link or the TXT file.")};
  if (fragment.length>18000 || !/^#ink1-[\w-]{20,}$/.test(fragment)) fail();
  let bytes;
  try{ bytes=Uint8Array.from(atob(fragment.slice(6).replaceAll("-","+").replaceAll("_","/")),s=>s.charCodeAt(0)) }
  catch{fail()}
  const end=bytes.length-4, dims=bytes[0];
  const view=new DataView(bytes.buffer);
  if (![2,3].includes(dims) || bytes[1]>1 || checksum(bytes.subarray(0,end))!==view.getUint32(end,true))fail();
  const rows=[];
  for(let offset=2;offset<end;){
    const n=bytes[offset++];
    if(n<2 || n>128 || offset+n*dims*2>end)fail();
    for(let j=0;j<n;j++){
      const point=[];
      for(let axis=0;axis<dims;axis++){
        point.push(view.getInt16(offset,true)); offset+=2;
      }
      rows.push((j?"M ":"D ")+point.join(" "));
    }
    rows.push("U");
  }
  const result=compile(rows.join("\n"),{mode:dims===2?"2d":"3d",lang});
  if(bytes[1])result.warnings.push("KanjiVG © 2009–2026 Ulrich Apel · polylines · CC BY-SA 3.0");
  if(pack(result)!==fragment)fail();
  return result;
}
