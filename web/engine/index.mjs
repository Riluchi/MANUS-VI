import { context, unwrap } from "./common.mjs";
import { program } from "./language.mjs";

export { DrawingError, LIMITS } from "./common.mjs";
export { measureText, normalizeText } from "./text.mjs";
export { compileSVG } from "./svg.mjs";

export function compile(source, options = {}) {
  const ctx = context(options);
  return program(unwrap(source, ctx), ctx);
}
