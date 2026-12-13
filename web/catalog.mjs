// The order here is the gallery order. Codes stay stable across releases.
export const titles = [
  ["100002", "Owl", "月夜のフクロウ", "Moonlit owl"],
  ["100001", "Sail", "夕凪の帆船", "Evening sail"],
  ["300001", "King", "チェスのキング", "Chess king"],
  ["100004", "Snow", "雪の結晶", "Snow crystal"],
  ["100003", "DemonCore", "デーモンコア", "Demon core"],
  ["300002", "Orbit", "天球儀", "Armillary sphere"],
].map(([code, file, ja, en]) => ({code, file, ja, en}));

export function readCatalog(text, compile) {
  if (text.length > 131072 || !text.startsWith("@") || !text.endsWith("U\n") || /[^\x20-\x7e\n]/.test(text))
    throw Error("Invalid MANUS-VI catalog.");
  const items = new Map();
  for (const entry of text.slice(1).split("\n@")) {
    const split = entry.indexOf("\n");
    const hit = /^([0-9]{6}) ([23]D)$/.exec(entry.slice(0, split));
    if (!hit || items.has(hit[1])) throw Error("Invalid or duplicate code.");
    const data = entry.slice(split + 1).replace(/\n$/, "");
    const result = compile(data, { mode: hit[2].toLowerCase() });
    if (result.text !== data || result.crlf + 2 > 16000) throw Error("Noncanonical entry " + hit[1]);
    items.set(hit[1], result);
  }
  return items;
}
