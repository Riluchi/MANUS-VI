export const samples = {
  "2d": `MODE 2D
# A lantern rising over water
MIRROR X 500 BEZIER 500 850 260 850 260 584 445 417
MIRROR X 500 BEZIER 500 850 392 805 418 600 475 417
ELLIPSE 500 417 55 14
MIRROR X 500 LINE 451 407 469 335
RECT 460 277 80 58
REPEAT 3 0 13 LINE 467 289 533 289
MIRROR X 500 POLYLINE 89 238 205 377 301 274 344 294 417 238
LINE 72 238 928 238
REPEAT 3 0 -34 LINE 300 208 700 208
LINE 420 106 580 106
MIRROR X 500 CIRCLE 211 630 12 8
MIRROR X 500 POLYGON 167 831 175 785 208 774 175 763 167 722 159 763 126 774 159 785`,
  "3d": `MODE 3D
# A little observatory
BOX 0 70 0 240 140 240
PYRAMID 0 200 0 312 120 312
SPHERE 0 290 0 34
LINE 0 324 0 0 410 0
POLYLINE 0 410 0 99 385 0 0 363 0
REPEAT 3 60 0 0 POLYGON -84 48 -120 -36 48 -120 -36 100 -120 -84 100 -120
REPEAT 2 0 0 106 POLYGON 120 48 -76 120 48 -28 120 100 -28 120 100 -76`
};

export const sampleSVG = `<svg viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="black">
  <circle cx="250" cy="250" r="221"/>
  <path d="M250 40 L269 223 377 250 269 277 250 460 231 277 123 250 231 223 Z"/>
  <path d="M103 103 L207 178 210 210 178 207Z M397 103 L293 178 290 210 322 207Z M103 397 L207 322 210 290 178 293Z M397 397 L293 322 290 290 322 293Z"/>
  <circle cx="250" cy="250" r="12"/>
</svg>`;

const syntax = {
  "2d": `LINE x1 y1 x2 y2
POLYLINE x1 y1 x2 y2 ...
POLYGON x1 y1 x2 y2 x3 y3 ...
RECT x y w h
CIRCLE cx cy r [n]
ELLIPSE cx cy rx ry [n]
ARC cx cy r startDeg endDeg [n]
BEZIER x0 y0 x1 y1 x2 y2 x3 y3 [n]
ARROW x1 y1 x2 y2 [head]
TEXT x y size "ABC"
MIRROR X 500 LINE 210 100 370 140
REPEAT 3 0 30 CIRCLE 100 200 11 8`,
  "3d": `LINE x1 y1 z1 x2 y2 z2
POLYLINE x1 y1 z1 x2 y2 z2 ...
POLYGON x1 y1 z1 x2 y2 z2 x3 y3 z3 ...
BEZIER x0 y0 z0 x1 y1 z1 x2 y2 z2 x3 y3 z3 [n]
BOX cx cy cz w h d
CUBE cx cy cz side
PYRAMID cx cy cz w h d
SPHERE cx cy cz r
CYLINDER cx cy cz r h
CONE cx cy cz r h
PRISM cx cy cz r h
TORUS cx cy cz majorRadius tubeRadius
MIRROR X 0 LINE 40 10 0 50 30 0
REPEAT 3 60 0 0 CUBE 0 0 0 45`
};
export function promptFor(subject,mode,lang="ja") {
  const flat=mode==="2d", header="MODE "+mode.toUpperCase();
  const what=subject.trim().replace(/\s+/g," ");
  if(!what || what.length>240) throw Error(lang==="ja"?"描きたいものを240文字以内で入力してください。":"Enter a subject in 240 characters or fewer.");
  const ja=`MANUS-VI 用に「${what}」を単色のペン画で表現してください。
最初の行は ${header}。命令文だけを1つのコードブロックで返してください。画像、説明、SVG、プログラムは付けません。
${flat?
"左下原点、右がX正、上がY正。全点を0〜999に収め、周囲に50ほど余白を置く。RECTは左下と幅・高さ。ARCは右を0度として反時計回りが正。TEXTは左端・ベースライン・高さ・二重引用符の短文。":
"XYZの整数mm、上はY。立体は中心座標、幅X・高さY・奥行Z。全体の幅・高さ・奥行をそれぞれ800 mm以内に収める。最初の点は自動で原点へ移動し、他の点も同量移動する。奥行きのある造形にする。"}
1行1命令、半角スペース区切り、すべて具体的な数値。変数・式・独自命令は禁止。[n] は任意の分割数で、括弧は書かない。曲線の分割数は8〜24程度。MIRRORは指定軸の座標で反転し元の形も描く。REPEATは元を含む回数と各軸の増分を指定。次の命令と例だけを使えます。
${syntax[mode]}

余白を残し、主役の輪郭と特徴をはっきりさせる。手前に隠れる線を省き、離れた部分は別命令にする。再生順も考える。${flat?"50〜120命令を目安に、展開後は合計1200点以下を目指す。":"立体は点を多く使うので少数に絞り、展開後は合計850点を目指す。"}
文法見本（題材は置き換えること）
${samples[mode]}`;
  if (lang==="ja") return ja;
  return `Draw “${what}” for MANUS-VI using monochrome pen strokes. Start with ${header}. Return exactly one code block of commands. Omit prose, images and programs.
${flat?
"Bottom-left origin. X right and Y up. All coordinates must stay in 0..999. Leave 50 units of margin. RECT starts at the bottom left. ARC is in degrees from the right, positive counterclockwise. TEXT uses a left baseline and height.":
"XYZ in millimeters with Y up. Solids take center and size. Keep each overall dimension below 800 mm. The first vertex becomes the origin by translation. Make the subject recognizable in depth."}
One command per line with literal decimal numbers separated by spaces. No variables or expressions. [n] means optional segments, use 8 to 24, omit brackets. MIRROR includes the original and its reflection. REPEAT count includes the original, followed by per-axis steps. The only allowed commands and modifiers are
${syntax[mode]}

Give the subject a recognizable silhouette. Break strokes at occlusions. Plan the drawing order. Aim below ${flat?"1200":"850"} total vertices after expansion.
Syntax example (change the subject)
${samples[mode]}`;
}
