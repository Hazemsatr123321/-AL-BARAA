// PDF writer for the Arabic document editor. Real selectable text with correct Arabic shaping and right-to-left lines
// (pdf-lib + HarfBuzz via the shared business text engine). Paragraphs, headings, lists, tables, images, letterhead,
// footer text and "Page n of N" numbering. Everything runs in the browser.
import { PDFDocument, rgb, type PDFPage, type RGB } from "pdf-lib";
import { browserSource, fontPlan, type FontSource } from "../_business/doc/fonts";
import { standardEngine, unicodeEngine, type Dir, type TextEngine } from "../_business/doc/text";
import { isolateNumbers } from "../_business/doc/bidi-iso";
import { PAPERS, blocksText, parseHtml, type Align, type Block, type PBlock, type RichDoc } from "./rich-model";

const MM = 72 / 25.4;
const RTL_CH = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
const LAT = /[A-Za-z0-9]/;
const INK = rgb(0.067, 0.094, 0.153);
const SOFT = rgb(0.29, 0.33, 0.39);
const FAINT = rgb(0.61, 0.64, 0.69);
const GRID = rgb(0.62, 0.64, 0.68);

type Unit = { t: string; b: boolean; u: boolean; size: number; color: RGB; w: number; dir: Dir; space: boolean; ltr: boolean };
type Line = { units: Unit[]; h: number; last: boolean };

export function cssColor(c: string | undefined, fallback: RGB = INK): RGB {
  if (!c) return fallback;
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (h) {
    const x = h[1].length === 3 ? [...h[1]].map((d) => d + d).join("") : h[1];
    return rgb(parseInt(x.slice(0, 2), 16) / 255, parseInt(x.slice(2, 4), 16) / 255, parseInt(x.slice(4, 6), 16) / 255);
  }
  const m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(c.trim());
  return m ? rgb(+m[1] / 255, +m[2] / 255, +m[3] / 255) : fallback;
}

export type PdfResult = { bytes: Uint8Array; lossy: boolean; pages: number };

export async function exportRichPdf(d: RichDoc, opt: { source?: FontSource; onStep?: (done: number, total: number) => void } = {}): Promise<PdfResult> {
  const baseDir = d.dir;
  const rtlDoc = baseDir === "rtl";
  const T = rtlDoc ? { ref: "العدد:", date: "التاريخ:", page: "صفحة {n} من {total}" } : { ref: "Ref:", date: "Date:", page: "Page {n} of {total}" };
  const blocks = parseHtml(d.html, baseDir);
  const lh = d.letterhead;
  const allText = [blocksText(blocks), lh.enabled ? [lh.org, lh.sub, lh.line, lh.ref, lh.date].join(" ") : "", d.footerText, T.ref, T.date, T.page].join(" ");
  const plan = fontPlan(allText);
  const doc = await PDFDocument.create();
  const eng: TextEngine = plan ? await unicodeEngine(doc, plan, opt.source ?? browserSource, opt.onStep) : await standardEngine(doc);
  const P = (x: string) => eng.prepare(plan ? isolateNumbers(x, true) : x);

  const [pw, ph] = PAPERS[d.paper];
  const [W, H] = d.landscape ? [ph * MM, pw * MM] : [pw * MM, ph * MM];
  const M = d.margin * MM;
  const left = M, right = W - M, CW = W - 2 * M;
  const bottom = M + 18; // room for the footer
  const accent = cssColor(d.accent, rgb(0.92, 0.35, 0.05));
  const bodyPt = d.size;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  let pageNo = 1;
  const newPage = (first = false) => {
    page = doc.addPage([W, H]);
    y = H - M;
    pageNo++;
    if (!first && lh.enabled && lh.everyPage) y = drawLetterhead(true);
  };
  const ensure = (h: number) => { if (y - h < bottom) newPage(); };

  // ---------- paragraphs ----------
  const makeLines = (p: PBlock, width: number): Line[] => {
    const headSize = p.head === 1 ? bodyPt * 1.7 : p.head === 2 ? bodyPt * 1.4 : p.head === 3 ? bodyPt * 1.2 : bodyPt;
    const lines: Line[] = [];
    let cur: Unit[] = [], curW = 0;
    const close = (last: boolean) => {
      while (cur.length && cur[cur.length - 1].space) { curW -= cur[cur.length - 1].w; cur.pop(); }
      const sz = Math.max(headSize, ...cur.map((u) => u.size));
      lines.push({ units: cur, h: sz * d.lineHeight, last });
      cur = []; curW = 0;
    };
    for (const r of p.runs) {
      const size = r.size ?? headSize, bold = !!r.b || !!p.head, color = cssColor(r.color);
      const segs = r.t.split("\n");
      segs.forEach((seg, si) => {
        if (si > 0) close(true);
        for (const tok of seg.split(/( +)/)) {
          if (!tok) continue;
          const space = /^ +$/.test(tok);
          const hasRtl = RTL_CH.test(tok), ltr = !hasRtl && LAT.test(tok);
          const dir: Dir = hasRtl ? "rtl" : ltr ? "ltr" : p.dir;
          const w = eng.width(P(tok), size, bold, dir);
          if (space && !cur.length) continue;
          if (!space && curW + w > width && cur.some((u) => !u.space)) close(false);
          cur.push({ t: tok, b: bold, u: !!r.u, size, color, w, dir, space, ltr });
          curW += w;
        }
      });
    }
    if (cur.length || !lines.length) close(true);
    return lines;
  };

  /** Visual left-to-right order and x offsets of a line (bidi at word level: runs of Latin/number words keep their own order). */
  const arrange = (units: Unit[], base: Dir, extraPerSpace: number) => {
    const kind = units.map((u, i) => {
      if (!u.space) return u.ltr;
      const prev = units.slice(0, i).reverse().find((x) => !x.space), next = units.slice(i + 1).find((x) => !x.space);
      return !!prev?.ltr && !!next?.ltr;
    });
    const groups: { ltr: boolean; us: Unit[] }[] = [];
    units.forEach((u, i) => {
      const g = groups[groups.length - 1];
      if (g && g.ltr === kind[i]) g.us.push(u);
      else groups.push({ ltr: kind[i], us: [u] });
    });
    const visual = (base === "rtl" ? [...groups].reverse() : groups).flatMap((g) => (g.ltr ? g.us : [...g.us].reverse()));
    let x = 0;
    return { total: visual.reduce((a, u) => a + u.w + (u.space ? extraPerSpace : 0), 0), items: visual.map((u) => { const it = { u, x }; x += u.w + (u.space ? extraPerSpace : 0); return it; }) };
  };

  const resolveAlign = (a: Align, base: Dir): "l" | "r" | "c" | "j" => (a === "center" ? "c" : a === "justify" ? "j" : a === "left" ? "l" : a === "right" ? "r" : base === "rtl" ? "r" : "l");

  const drawLine = (pg: PDFPage, ln: Line, x0: number, width: number, top: number, base: Dir, align: Align) => {
    const al = resolveAlign(align, base);
    const spaces = ln.units.filter((u) => u.space).length;
    const natural = arrange(ln.units, base, 0).total;
    const extra = al === "j" && !ln.last && spaces ? Math.max(0, width - natural) / spaces : 0;
    const { total, items } = arrange(ln.units, base, extra);
    const off = al === "r" ? width - total : al === "c" ? (width - total) / 2 : 0;
    const sz = Math.max(...ln.units.map((u) => u.size), 0);
    const baseline = top - sz * 0.95 - (ln.h - sz * d.lineHeight) / 2;
    for (const { u, x } of items) {
      if (u.space || !u.t) continue;
      const px = x0 + off + x;
      eng.draw(pg, P(u.t), px, baseline, { bold: u.b, size: u.size, color: u.color, align: "left", dir: u.dir });
      if (u.u) pg.drawLine({ start: { x: px, y: baseline - 1.6 }, end: { x: px + u.w, y: baseline - 1.6 }, thickness: 0.6, color: u.color });
    }
  };

  const paraGeom = (p: PBlock, x: number, width: number) => {
    const bw = p.bullet ? Math.max(14, eng.width(P(p.bullet), bodyPt, false, p.dir) + 6) : 0;
    const inner = width - p.indent - bw;
    const x0 = p.dir === "rtl" ? x : x + p.indent + bw; // region's left edge
    const bx = p.dir === "rtl" ? x + width - p.indent - bw + 2 : x + p.indent;
    return { inner, x0, bx, bw };
  };
  const paraH = (p: PBlock, width: number) => makeLines(p, paraGeom(p, 0, width).inner).reduce((a, l) => a + l.h, 0) + (p.head ? bodyPt * 0.5 : 2);

  const drawPara = (p: PBlock, x: number, width: number, paginate: boolean) => {
    const g = paraGeom(p, x, width);
    const lines = makeLines(p, g.inner);
    if (p.head) { if (paginate) ensure(lines[0].h + 20); y -= bodyPt * 0.5; }
    lines.forEach((ln, i) => {
      if (paginate) ensure(ln.h);
      if (i === 0 && p.bullet) eng.draw(page, P(p.bullet), g.bx, y - bodyPt * 0.95, { size: bodyPt, color: INK, align: "left", dir: p.dir });
      if (ln.units.length) drawLine(page, ln, g.x0, g.inner, y, p.dir, p.quote && !p.runs.length ? null : p.align);
      y -= ln.h;
    });
    y -= 2;
  };

  // ---------- tables ----------
  const drawTable = (rows: Extract<Block, { k: "table" }>["rows"]) => {
    const cols = Math.max(...rows.map((r) => r.reduce((a, c) => a + c.colspan, 0)));
    const cw = CW / cols, pad = 5;
    for (const row of rows) {
      const heights = row.map((c) => Math.max(bodyPt * d.lineHeight, c.blocks.reduce((a, b) => a + (b.k === "p" ? paraH(b, cw * c.colspan - 2 * pad) : 0), 0)) + 2 * pad);
      const rh = Math.max(...heights);
      ensure(rh);
      let cum = 0;
      for (const c of row) {
        const w = cw * c.colspan;
        const x = baseDir === "rtl" ? right - cum - w : left + cum;
        page.drawRectangle({ x, y: y - rh, width: w, height: rh, borderColor: GRID, borderWidth: 0.6, color: c.head ? rgb(0.95, 0.95, 0.96) : undefined });
        const save = y;
        y -= pad;
        for (const b of c.blocks) if (b.k === "p") drawPara(b, x + pad, w - 2 * pad, false);
        y = save;
        cum += w;
      }
      y -= rh;
    }
    y -= 6;
  };

  // ---------- images ----------
  const drawImage = async (src: string, wAttr?: number) => {
    try {
      const png = src.startsWith("data:image/png");
      if (!png && !src.startsWith("data:image/jpeg")) return;
      const img = png ? await doc.embedPng(src) : await doc.embedJpg(src);
      const target = Math.min(CW, (wAttr ? wAttr * 0.75 : img.width * 0.75));
      const k = target / img.width, h = img.height * k;
      ensure(h + 6);
      page.drawImage(img, { x: left + (CW - target) / 2, y: y - h, width: target, height: h });
      y -= h + 6;
    } catch {
      /* skip a broken image */
    }
  };

  // ---------- letterhead ----------
  let lhImg: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  if (lh.enabled && lh.logo.startsWith("data:image/")) {
    try { lhImg = lh.logo.startsWith("data:image/png") ? await doc.embedPng(lh.logo) : await doc.embedJpg(lh.logo); } catch { lhImg = null; }
  }
  function drawLetterhead(compact: boolean): number {
    let top = H - M;
    const logoW = lhImg && !compact ? 78 : lhImg ? 40 : 0;
    let logoBottom = top;
    if (lhImg) {
      const k = Math.min(logoW / lhImg.width, (compact ? 40 : 70) / lhImg.height, 1);
      const w = lhImg.width * k, h = lhImg.height * k;
      page.drawImage(lhImg, { x: rtlDoc ? right - w : left, y: top - h, width: w, height: h });
      logoBottom = top - h;
    }
    const tx = rtlDoc ? left : left + (lhImg ? logoW + 8 : 0);
    const tw = CW - (lhImg ? logoW + 8 : 0);
    let ty = top;
    const centered = (s: string, size: number, bold: boolean, color: RGB) => {
      if (!s.trim()) return;
      for (const l of s.split("\n")) {
        const w = eng.width(P(l), size, bold, baseDir);
        eng.draw(page, P(l), tx + (tw - w) / 2, ty - size, { bold, size, color, align: "left", dir: baseDir });
        ty -= size * 1.45;
      }
    };
    centered(lh.org, compact ? 12 : 17, true, accent);
    if (!compact) { centered(lh.sub, 11, false, INK); centered(lh.line, 9, false, SOFT); }
    const rule = Math.min(ty, logoBottom) - 5;
    page.drawLine({ start: { x: left, y: rule }, end: { x: right, y: rule }, thickness: 1.2, color: accent });
    return rule - 12;
  }

  if (lh.enabled) {
    y = drawLetterhead(false);
    if (lh.ref.trim() || lh.date.trim()) {
      const put = (s: string, atStart: boolean) => {
        if (!s.trim()) return;
        const w = eng.width(P(s), bodyPt, true, baseDir);
        const startRight = baseDir === "rtl";
        const x = atStart === startRight ? right - w : left;
        eng.draw(page, P(s), x, y - bodyPt, { bold: true, size: bodyPt, color: INK, align: "left", dir: baseDir });
      };
      put(lh.ref.trim() ? `${T.ref} ${lh.ref}` : "", true);
      put(lh.date.trim() ? `${T.date} ${lh.date}` : "", false);
      y -= bodyPt * 2;
    }
  }

  // ---------- body ----------
  for (const b of blocks) {
    if (b.k === "p") drawPara(b, left, CW, true);
    else if (b.k === "table") drawTable(b.rows);
    else if (b.k === "hr") { ensure(12); y -= 6; page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 0.8, color: GRID }); y -= 6; }
    else if (b.k === "pb") newPage();
    else if (b.k === "img") await drawImage(b.src, b.w);
  }

  // ---------- footer on every page ----------
  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    pg.drawLine({ start: { x: left, y: M + 8 }, end: { x: right, y: M + 8 }, thickness: 0.5, color: FAINT });
    if (d.footerText.trim()) {
      const w = eng.width(P(d.footerText), 8.5, false, baseDir);
      eng.draw(pg, P(d.footerText), left + (CW - w) / 2, M - 4, { size: 8.5, color: SOFT, align: "left", dir: baseDir });
    }
    if (d.pageNumbers) {
      const s = T.page.replace("{n}", String(i + 1)).replace("{total}", String(pages.length));
      const w = eng.width(P(s), 8.5, false, baseDir);
      eng.draw(pg, P(s), rtlDoc ? left : right - w, M - 4 - (d.footerText.trim() ? 11 : 0), { size: 8.5, color: FAINT, align: "left", dir: baseDir });
    }
  });
  void pageNo;
  return { bytes: await doc.save(), lossy: eng.lossy, pages: pages.length };
}
