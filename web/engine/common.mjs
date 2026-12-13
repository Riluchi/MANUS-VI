// Shared diagnostics keep the UI, Node tests and converter on the same limits.
export const LIMITS = Object.freeze({
  boardStrokes: 512, spatialStrokes: 256, points: 2048, perStroke: 128,
  parser: 24576, crlf: 16000,
  program: 65536, svg: 524288, expandedPoints: 8192, expandedStroke: 512,
});

export class DrawingError extends Error {
  constructor(message, line, column) {
    super(message);
    this.name = "DrawingError";
    this.line = line;
    this.column = column;
  }
}

export function context(options = {}) {
  const english = options?.lang === "en";
  const ctx = {
    line: 1, mode: options?.mode, optimize: options?.optimize === true,
    warnings: new Set(),
    message: (ja, en) => english ? en : ja,
    warn(ja, en) { this.warnings.add(this.message(ja, en)); },
    fail(ja, en, column) {
      const loc = english
        ? `Line ${this.line}${column ? `, column ${column}` : ""}: `
        : `${this.line}行目${column ? ` ${column}文字目` : ""}　`;
      throw new DrawingError(loc + this.message(ja, en), this.line, column);
    },
  };
  if (ctx.mode !== undefined && ctx.mode !== "2d" && ctx.mode !== "3d")
    ctx.fail("mode は 2d または 3d を選んでください。", "mode must be 2d or 3d.");
  if (options?.optimize !== undefined && typeof options.optimize !== "boolean")
    ctx.fail("optimize は真偽値で指定してください。", "optimize must be a boolean.");
  return ctx;
}

export const same = (a, b) => a.every((v, i) => v === b[i]);

// Accept exactly one Markdown code block, never extract code from surrounding prose.
// Preserve raw spaces and internal empty lines so D/M/U errors stay observable.
export function unwrap(source, ctx, limit = LIMITS.program) {
  if (typeof source !== "string" || !source.length)
    ctx.fail("描画データを入力してください。", "Enter drawing data.");
  if (source.length > limit)
    ctx.fail(`入力は ${limit} 文字までです。`, `Input exceeds ${limit} characters.`);
  const rows = source.split("\n");
  let start = 0, end = rows.length - 1;
  while (start < end && !rows[start].trim()) start++;
  while (end > start && !rows[end].trim()) end--;
  if (!rows[start].trim().startsWith("```")) return source;
  ctx.line = start + 1;
  if (!/^```[\w.+-]{0,32}$/.test(rows[start].trim()) || start === end ||
      rows[end].trim() !== "```" || rows.slice(start + 1, end).some(s => s.trim().startsWith("```")))
    ctx.fail("コードブロックは 1 組だけ貼り付けてください。", "Paste exactly one complete fenced block.");
  ctx.line++;
  return rows.slice(start + 1, end).join("\n").replace(/\r$/, "");
}
