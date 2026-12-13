import {compile,measureText,normalizeText} from "./engine/index.mjs";

const frameLines = {
  plain: [],
  framed: [
    "RECT 48 48 903 903",
    "MIRROR Y 499.5 MIRROR X 499.5 POLYLINE 70 158 70 70 158 70",
    "MIRROR Y 499.5 POLYGON 480 84 500 69 520 84 500 99"
  ],
  sparkle: [
    "MIRROR Y 499.5 POLYGON 500 22 514 78 558 91 514 104 500 157 486 104 442 91 486 78",
    "MIRROR X 500 MIRROR Y 499.5 LINE 168 91 385 91",
    "MIRROR X 500 MIRROR Y 499.5 LINE 240 104 367 104",
    "MIRROR X 500 MIRROR Y 499.5 POLYGON 120 75 131 91 120 107 109 91",
    "MIRROR X 500 MIRROR Y 499.5 CIRCLE 412 91 6 6"
  ]
};
export function lettering(message,{frame="plain",align="center",lang="ja"}={}) {
  if (message.length>1000) throw Error(lang==="ja"?"文章は1,000文字以内にしてください。":"Limit is 1,000 characters.");
  const measure = s=>measureText(s,1,{lang});
  const value=normalizeText(message).replace(/\t/g," ").trim();
  if (!value) return [];
  const rows=[];
  for (const paragraph of value.split(/\r?\n/)) {
    let str="", width=0, cost=0;
    for (const ch of paragraph) {
      const m=measure(ch);
      // A conservative bound maintains complete glyphs even with complex kanji.
      const weight=11*m.points+3*m.strokes;
      if (str.trim() && (width+m.advance>9.6 || cost+weight>13000)) {
        rows.push({text:str.trimEnd(),cost});
        str=""; width=0; cost=0;
      }
      if (!str && !ch.trim()) continue;
      str+=ch; width+=m.advance; cost+=weight;
    }
    rows.push({text:str.trimEnd(),cost});
  }
  const groups=[];
  let group=[], cost=0;
  for (const row of rows) {
    if (group.length>=5 || (group.length && cost+row.cost>13400)) {
      if (cost) groups.push(group);
      group=[]; cost=0;
    }
    if (!row.text && !group.length) continue;
    group.push(row.text); cost+=row.cost;
  }
  if (cost) groups.push(group);
  return groups.map(lines=>{
    const metrics=lines.map(measure);
    const maxWidth=Math.max(...metrics.map(m=>m.width));
    const step=1.51;
    const blockHeight=1+(lines.length-1)*step + metrics.at(-1).descent;
    const size=Math.min(400,790/maxWidth,(frame==="sparkle"?630:780)/blockHeight);
    const commands=[...frameLines[frame]];
    lines.forEach((str,i)=>{
      if (!str) return;
      const width=metrics[i].width*size;
      const x=align==="left"?105:align==="right"?895-width:500-width/2;
      const y=500+size*(blockHeight/2-1-i*step);
      commands.push(`TEXT ${x.toFixed(3)} ${y.toFixed(3)} ${size.toFixed(3)} ${JSON.stringify(str)}`);
    });
    return compile(commands.join("\n"),{mode:"2d",lang});
  });
}
