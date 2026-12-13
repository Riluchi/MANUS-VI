// Strict XML subset. Build plain records directly, never an HTML/SVG DOM.
// No stylesheets, DTDs, processing instructions, dynamic names or entity expansion.
const attributes = new Map(Object.entries({
  svg: "xmlns xmlns:xlink version width height viewBox preserveAspectRatio",
  g: "", defs: "", title: "", desc: "",
  use: "x y href xlink:href",
  path: "d", line: "x1 y1 x2 y2", polyline: "points", polygon: "points",
  rect: "x y width height rx ry", circle: "cx cy r", ellipse: "cx cy rx ry",
}).map(([name, fields]) => [name, new Set(fields.split(" "))]));
const geometry = new Set(["transform", "id"]);
const appearance = new Set(["stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
  "fill", "fill-rule", "color", "stroke-miterlimit"]);
const containers = new Set(["svg", "g", "defs"]);
const spaces = /[ \t\n\r]+/y;
const key = /[A-Za-z_][\w.:_-]*/y;
const quoted = /"([^"<&]*)"|'([^'<&]*)'/y;
const declaration = /<\?xml\s+version=(?:"1\.0"|'1\.0')(?:\s+encoding=(?:"[Uu][Tt][Ff]-8"|'[Uu][Tt][Ff]-8'))?(?:\s+standalone=(?:"(?:yes|no)"|'(?:yes|no)'))?\s*\?>/y;

function checkAttribute(tag, name, value, ctx) {
  if (!attributes.get(tag).has(name) && !geometry.has(name) && !appearance.has(name))
    ctx.fail(`SVG の属性 ${name.slice(0, 48)} は未対応です。`, `Unsupported SVG attribute ${name.slice(0, 48)}.`);
  if ((name === "xmlns" && value !== "http://www.w3.org/2000/svg") ||
      (name === "xmlns:xlink" && value !== "http://www.w3.org/1999/xlink"))
    ctx.fail("SVG の名前空間が異なります。", "Unsupported SVG namespace.");
  if ((name === "href" || name === "xlink:href") && !/^#[\w.-]+$/.test(value))
    ctx.fail("use は同じ SVG 内の #id だけを参照できます。", "Only a local #id is allowed for use.");
  if (name === "id" && !/^[\w.-]+$/.test(value))
    ctx.fail("SVG の id に使えない文字です。", "Invalid SVG id.");
  if (appearance.has(name) && !/^(?:[\w.-]+|#[\da-fA-F]{3,8}|rgb\([\d \t.,%]+\))$/.test(value))
    ctx.fail("SVG は単色の表示属性だけを使用してください。", "Only plain SVG presentation values are supported.");
  if (name === "preserveAspectRatio" && !/^(?:xMidYMid(?:\s+meet)?|none)$/.test(value))
    ctx.fail("SVG の配置は xMidYMid meet または none です。", "Use xMidYMid meet or none.");
}

export function readXML(source, ctx) {
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source))
    ctx.fail("XML に制御文字があります。", "Unexpected control character in XML.");
  let pos = source.startsWith("\uFEFF") ? 1 : 0;
  let root, count = 0;
  const stack = [], ids = new Map(), references = [];
  function invalid() { ctx.fail("対応していない、または不正な SVG/XML です。", "Unsupported or malformed SVG/XML."); }
  function consume(stop) {
    for (; pos < stop; pos++) if (source[pos] === "\n") ctx.line++;
  }
  function take(pattern) {
    pattern.lastIndex = pos;
    const match = pattern.exec(source);
    if (match) consume(pattern.lastIndex);
    return match;
  }
  take(declaration);
  while (pos < source.length) {
    const parent = stack.at(-1);
    if (source[pos] !== "<") {
      const next = source.indexOf("<", pos);
      const stop = next < 0 ? source.length : next;
      const content = source.slice(pos, stop);
      if (content.trim() && parent?.tag !== "title" && parent?.tag !== "desc") invalid();
      if (/&(?!(?:amp|lt|gt|quot|apos);)|\]\]>/.test(content)) invalid();
      consume(stop);
      continue;
    }
    if (source.startsWith("<!--", pos)) {
      const end = source.indexOf("--", pos + 4);
      if (end < 0 || source[end + 2] !== ">") invalid();
      consume(end + 3);
      continue;
    }
    const line = ctx.line;
    pos++;
    if (source[pos] === "/") {
      pos++;
      const tag = take(key)?.[0];
      take(spaces);
      if (!parent || parent.tag !== tag || source[pos++] !== ">") invalid();
      stack.pop();
      continue;
    }
    const tag = take(key)?.[0];
    if (!tag) invalid();
    if (!attributes.has(tag))
      ctx.fail(`SVG の要素 ${tag.slice(0, 48)} は未対応です。パスに変換してください。`,
        `Unsupported SVG element ${tag.slice(0, 48)}. Convert it to paths first.`);
    if ((!parent && (root || tag !== "svg")) || (parent &&
        (tag === "svg" || (!containers.has(parent.tag) && tag !== "title" && tag !== "desc")))) invalid();
    if (++count > 2048 || stack.length >= 32)
      ctx.fail("SVG は 2048 要素・深さ 32 までです。", "SVG is limited to 2048 elements and depth 32.");
    const attrs = Object.create(null);
    while (take(spaces)) {
      if (source[pos] === ">" || source[pos] === "/") break;
      const name = take(key)?.[0];
      if (!name || name in attrs) invalid();
      take(spaces);
      if (source[pos++] !== "=") invalid();
      take(spaces);
      const match = take(quoted);
      if (!match) invalid();
      const value = (match[1] ?? match[2]).trim();
      checkAttribute(tag, name, value, ctx);
      attrs[name] = value;
    }
    const empty = source[pos] === "/";
    if (empty) pos++;
    if (source[pos++] !== ">") invalid();
    const node = { tag, attrs, line, children: [] };
    if (parent) parent.children.push(node);
    else root = node;
    if (attrs.id) {
      if (ids.has(attrs.id)) ctx.fail("SVG の id が重複しています。", "Duplicate SVG id.");
      ids.set(attrs.id, node);
    }
    if (tag === "use") references.push(node);
    if (!empty) stack.push(node);
  }
  if (stack.length || !root) invalid();
  for (const node of references) {
    ctx.line = node.line;
    const { href, "xlink:href": legacy } = node.attrs;
    if ((!href && !legacy) || (href && legacy) || (legacy && !root.attrs["xmlns:xlink"])) invalid();
    node.target = ids.get((href ?? legacy).slice(1));
    if (!node.target || ["svg", "defs", "title", "desc"].includes(node.target.tag))
      ctx.fail("use の参照先が見つからないか不正です。", "Missing or invalid local use target.");
  }
  return root;
}
