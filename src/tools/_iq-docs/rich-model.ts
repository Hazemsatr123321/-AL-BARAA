// Document model for the Arabic document editor and the HTML -> blocks parser that feeds the PDF writer.
export type Dir = "ltr" | "rtl";
export type Align = "left" | "right" | "center" | "justify" | null;
export type Run = { t: string; b?: boolean; u?: boolean; size?: number; color?: string };
export type PBlock = { k: "p"; runs: Run[]; align: Align; dir: Dir; head?: 1 | 2 | 3; bullet?: string; indent: number; quote?: boolean };
export type Cell = { blocks: Block[]; head: boolean; colspan: number };
export type Block = PBlock | { k: "table"; rows: Cell[][] } | { k: "hr" } | { k: "pb" } | { k: "img"; src: string; w?: number };

export type Paper = "a4" | "a3" | "a5" | "letter";
export const PAPERS: Record<Paper, [number, number]> = { a4: [210, 297], a3: [297, 420], a5: [148, 210], letter: [215.9, 279.4] };

export type Letterhead = { enabled: boolean; org: string; sub: string; line: string; logo: string; ref: string; date: string; everyPage: boolean };
export type RichDoc = {
  v: 1;
  paper: Paper; landscape: boolean; margin: number; // mm, all sides
  font: string; size: number; lineHeight: number;     // editor view font, body size in pt
  dir: Dir; accent: string;
  letterhead: Letterhead;
  footerText: string; pageNumbers: boolean;
  html: string;
};

export const SIZE_MAP = [8, 10, 12, 14, 18, 24, 36]; // <font size="1..7"> -> pt

const BLOCK = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "TABLE", "BLOCKQUOTE", "HR", "PRE", "IMG"]);
type Ctx = { b?: boolean; u?: boolean; size?: number; color?: string };
type ListCtx = { kind: "ul" | "ol"; n: number };

const dirOf = (el: HTMLElement, d: Dir): Dir => {
  const v = (el.getAttribute("dir") || el.style.direction || "").toLowerCase();
  return v === "rtl" || v === "ltr" ? v : d;
};
const alignOf = (el: HTMLElement, a: Align): Align => {
  const v = (el.style.textAlign || el.getAttribute("align") || "").toLowerCase();
  return v === "left" || v === "right" || v === "center" || v === "justify" ? v : a;
};
const ptOf = (v: string): number | undefined => {
  const m = /^([\d.]+)(px|pt)?$/.exec(v.trim());
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return m[2] === "px" ? n * 0.75 : n;
};

function ctxFor(el: HTMLElement, c: Ctx): Ctx {
  const o = { ...c };
  const tag = el.tagName;
  if (tag === "B" || tag === "STRONG" || tag === "TH") o.b = true;
  if (tag === "U") o.u = true;
  if (tag === "FONT") {
    const s = parseInt(el.getAttribute("size") || "", 10);
    if (s >= 1 && s <= 7) o.size = SIZE_MAP[s - 1];
    if (el.getAttribute("color")) o.color = el.getAttribute("color")!;
  }
  const st = el.style;
  if (st) {
    if (st.fontWeight === "bold" || parseInt(st.fontWeight, 10) >= 600) o.b = true;
    if ((st.textDecorationLine || st.textDecoration || "").includes("underline")) o.u = true;
    if (st.fontSize) o.size = ptOf(st.fontSize) ?? o.size;
    if (st.color) o.color = st.color;
  }
  return o;
}

function flow(parent: Node, ctx: Ctx, dir: Dir, align: Align, lists: ListCtx[], out: Block[], extra: Partial<PBlock> = {}) {
  let runs: Run[] = [];
  const flush = () => {
    if (runs.length) out.push({ k: "p", runs, align, dir, indent: lists.length * 16, ...extra });
    runs = [];
    extra = { ...extra, bullet: undefined }; // a bullet belongs to the first paragraph of its <li> only
  };
  const inline = (n: Node, c: Ctx) => {
    if (n.nodeType === 3) {
      const t = (n.textContent ?? "").replace(/[\r\n\t ]+/g, " ");
      if (t) runs.push({ t, ...c });
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as HTMLElement;
    if (el.tagName === "BR") return void runs.push({ t: "\n", ...c });
    for (const ch of Array.from(el.childNodes)) inline(ch, ctxFor(el, c));
  };
  for (const n of Array.from(parent.childNodes)) {
    if (n.nodeType !== 1 || !BLOCK.has((n as HTMLElement).tagName)) {
      inline(n, ctx);
      continue;
    }
    flush();
    const el = n as HTMLElement;
    const tag = el.tagName;
    const d = dirOf(el, dir), a = alignOf(el, align);
    if (el.hasAttribute("data-pb") || /page-break-(before|after):\s*always/.test(el.getAttribute("style") || "")) { out.push({ k: "pb" }); continue; }
    if (tag === "HR") out.push({ k: "hr" });
    else if (tag === "IMG") out.push({ k: "img", src: el.getAttribute("src") || "", w: parseFloat(el.getAttribute("width") || "") || undefined });
    else if (tag === "UL" || tag === "OL") {
      const l: ListCtx = { kind: tag === "UL" ? "ul" : "ol", n: 0 };
      flow(el, ctx, d, a, [...lists, l], out);
    } else if (tag === "LI") {
      const l = lists[lists.length - 1] ?? { kind: "ul" as const, n: 0 };
      l.n += 1;
      flow(el, ctxFor(el, ctx), d, a, lists, out, { bullet: l.kind === "ul" ? "•" : `${l.n}.` });
    } else if (tag === "TABLE") {
      const rows: Cell[][] = [];
      for (const tr of Array.from(el.querySelectorAll("tr"))) {
        const cells: Cell[] = [];
        for (const td of Array.from(tr.children) as HTMLElement[]) {
          if (td.tagName !== "TD" && td.tagName !== "TH") continue;
          const blocks: Block[] = [];
          flow(td, ctxFor(td, ctx), dirOf(td, d), alignOf(td, null), [], blocks);
          cells.push({ blocks, head: td.tagName === "TH", colspan: Math.max(1, parseInt(td.getAttribute("colspan") || "1", 10) || 1) });
        }
        if (cells.length) rows.push(cells);
      }
      if (rows.length) out.push({ k: "table", rows });
    } else {
      const head = /^H[1-6]$/.test(tag) ? (Math.min(3, parseInt(tag[1], 10)) as 1 | 2 | 3) : undefined;
      const before = out.length;
      flow(el, head ? { ...ctx, b: true } : ctxFor(el, ctx), d, a, lists, out, { head, quote: tag === "BLOCKQUOTE" || undefined });
      if (out.length === before && (tag === "P" || tag === "DIV")) out.push({ k: "p", runs: [{ t: "\n" }], align: a, dir: d, indent: lists.length * 16 }); // empty paragraph = blank line
    }
  }
  flush();
}

/** Parse the editor's HTML into blocks. Needs a DOM (browser, or jsdom in tests). */
export function parseHtml(html: string, dir: Dir): Block[] {
  const body = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html").body;
  const out: Block[] = [];
  flow(body, {}, dir, null, [], out);
  return out;
}

/** Every character the document will draw (used to pick the PDF fonts). */
export function blocksText(bs: Block[]): string {
  let s = "";
  for (const b of bs) {
    if (b.k === "p") s += b.runs.map((r) => r.t).join("") + (b.bullet ?? "");
    else if (b.k === "table") for (const r of b.rows) for (const c of r) s += blocksText(c.blocks);
  }
  return s;
}
