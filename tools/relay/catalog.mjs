// Temporary additions to the published work list. No storage, URLs or names.
// The six-digit codes identify PUBLIC drawings. Only the invitation is secret.
import {randomBytes, randomInt} from "node:crypto";
import {compile} from "../../web/engine/index.mjs";
import {readCatalog} from "../../web/catalog.mjs";

export const ttl = 10 * 60 * 1000;
const maxSize = 131072, maxEntries = 16, maxTickets = 32;

export class PublishError extends Error {
  constructor(status) { super(String(status)); this.status = status; }
}

export function createCatalog(base, {now=Date.now}={}) {
  const originals = readCatalog(base, compile);
  const tickets = new Map(), works = new Map(), retired = new Map();
  function prune() {
    const t = now();
    for (const [k,expires] of tickets) if (expires <= t) tickets.delete(k);
    for (const [k,expires] of retired) if (expires <= t) retired.delete(k);
    for (const [code,work] of works) if (work.expires <= t) works.delete(code);
  }
  function invite() {
    prune();
    if (tickets.size >= maxTickets) throw new PublishError(429);
    const id = randomBytes(24).toString("base64url");
    tickets.set(id, now()+ttl);
    return id;
  }
  function read() {
    prune();
    return base + Array.from(works.values(), w=>w.entry).join("");
  }
  function valid(ticket) {
    prune();
    return tickets.has(ticket);
  }
  function publish(ticket, source) {
    if (!valid(ticket)) throw new PublishError(403);
    // Only accept canonical, single-drawing output from Studio. In particular,
    // never interpret an uploaded SVG or drawing-language program on the host.
    if (typeof source !== "string" || source.length > 16000 || !source.startsWith("D ") ||
        !source.endsWith("\nU") || /[^DMU0-9 \n-]/.test(source)) throw new PublishError(422);
    let drawing;
    try { drawing=compile(source); } catch { throw new PublishError(422); }
    if (source !== drawing.text || drawing.crlf+2 > 16000) throw new PublishError(422);
    let code;
    for (let i=0;i<32;i++) {
      const candidate = String(randomInt(400000,1000000));
      if (!originals.has(candidate) && !works.has(candidate) && !retired.has(candidate)) {
        code=candidate;
        break;
      }
    }
    if (!code) throw new PublishError(503);
    const mode=drawing.mode.toUpperCase();
    const entry=`@${code} ${mode}\n${source}\n`;
    if (read().length + entry.length > maxSize || works.size >= maxEntries) throw new PublishError(409);
    if (!valid(ticket)) throw new PublishError(403);
    tickets.delete(ticket);
    const expires=now()+ttl;
    works.set(code,{entry,mode,expires});
    // Keep numbers out of circulation beyond the world's longest cache (5 min).
    retired.set(code,expires+ttl);
    return {code,mode,expires};
  }
  function list() {
    prune();
    return Array.from(works, ([code,{mode,expires}])=>({code,mode,expires}));
  }
  return {invite,read,valid,publish,prune,list,
    remove:code=>works.delete(code),cancel:()=>tickets.clear()};
}
