import { readFileSync, writeFileSync } from "node:fs";
import { titles, readCatalog } from "../web/catalog.mjs";
import { compile } from "../web/engine/index.mjs";
import { createHash } from "node:crypto";

const url = p => new URL("../" + p, import.meta.url);
const catalog = titles.map(({code,file}) => {
  if (!/^[A-Za-z][A-Za-z0-9]+$/.test(file)) throw Error("Invalid file name");
  const data = readFileSync(url(`examples/${file}.txt`),"utf8");
  const result = compile(data);
  if (result.text+"\n" !== data || result.crlf+2 > 16000) throw Error("Check line endings and limits of " + file);
  console.log(`${file}   ${result.mode}   ${code}   ${result.strokes.length} strokes   ${result.points} points   ${result.crlf+2} CRLF`);
  return `@${code} ${result.mode.toUpperCase()}\n${data}`;
}).join("");
if (readCatalog(catalog, compile).size !== titles.length) throw Error("Missing entry");
const path = url("web/codes.txt");
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== catalog) throw Error("Regenerate with npm run gallery.");
} else writeFileSync(path, catalog);
console.log("codes.txt", catalog.length, "bytes", createHash("sha256").update(catalog).digest("hex"));
