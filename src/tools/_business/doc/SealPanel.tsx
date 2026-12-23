"use client";
// Stamp and signature for a document: the user's OWN images (upload) or a hand-drawn signature. Everything stays in the
// browser. The tool never generates stamps, seals or official logos.
import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Check, Field, Panel } from "../../kit";
import type { DocConfig, DocState } from "./model";
import { lab } from "./labels";

/** Downscale to <= maxSide and return a PNG data URL; white paper is made transparent so a scanned stamp sits on the page. */
export async function sealToPng(file: File, maxSide: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.naturalWidth * k));
    cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = cv.getContext("2d")!;
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const d = ctx.getImageData(0, 0, cv.width, cv.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
      if (d.data[i + 3] > 0 && lum > 235) d.data[i + 3] = Math.max(0, Math.round((255 - lum) * 12)); // near-white -> transparent, soft edge
    }
    ctx.putImageData(d, 0, 0);
    return cv.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function SignaturePad({ t, rtl, onDone, onCancel }: { t: Record<string, string>; rtl: boolean; onDone: (png: string) => void; onCancel: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext("2d")!;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
  }, []);
  const pos = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * cv.current!.width) / r.width, y: ((e.clientY - r.top) * cv.current!.height) / r.height };
  };
  return (
    <div className="space-y-2">
      <p className="text-xs text-text-tertiary">{lab(t, "signPad", rtl)}</p>
      <canvas
        ref={cv}
        width={640}
        height={240}
        className="w-full max-w-md touch-none rounded-xl border border-border bg-white"
        style={{ aspectRatio: "640 / 240" }}
        onPointerDown={(e) => {
          drawing.current = true;
          cv.current!.setPointerCapture(e.pointerId);
          const p = pos(e);
          const ctx = cv.current!.getContext("2d")!;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 0.1, p.y + 0.1);
          ctx.stroke();
          setEmpty(false);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const p = pos(e);
          const ctx = cv.current!.getContext("2d")!;
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={empty}
          onClick={() => {
            // Crop to the ink and keep a transparent background.
            const c = cv.current!;
            const ctx = c.getContext("2d")!;
            const d = ctx.getImageData(0, 0, c.width, c.height);
            let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d.data[(y * c.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            if (x1 <= x0 || y1 <= y0) return;
            const out = document.createElement("canvas");
            out.width = x1 - x0 + 8; out.height = y1 - y0 + 8;
            out.getContext("2d")!.drawImage(c, x0 - 4, y0 - 4, out.width, out.height, 0, 0, out.width, out.height);
            onDone(out.toDataURL("image/png"));
          }}
        >
          {lab(t, "signSave", rtl)}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => { const c = cv.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setEmpty(true); }}>
          {lab(t, "signClear", rtl)}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {lab(t, "signCancel", rtl)}
        </Button>
      </div>
    </div>
  );
}

export function SealPanel({ cfg, s, t, rtl, set, onError }: { cfg: DocConfig; s: DocState; t: Record<string, string>; rtl: boolean; set: <K extends keyof DocState>(k: K, v: DocState[K]) => void; onError: (m: string) => void }) {
  const stampIn = useRef<HTMLInputElement>(null);
  const signIn = useRef<HTMLInputElement>(null);
  const [pad, setPad] = useState(false);
  const pick = (key: "stamp" | "signature", max: number) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      set(key, await sealToPng(f, max));
    } catch {
      onError(lab(t, "badImage", rtl));
    }
  };
  const img = (src: string | undefined, label: string, clear: () => void) =>
    src ? (
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label} className="h-14 max-w-28 rounded-lg border border-border bg-white object-contain p-0.5" />
        <IconButton label={lab(t, "remove", rtl)} variant="danger" onClick={clear}>
          <X aria-hidden="true" />
        </IconButton>
      </div>
    ) : null;
  return (
    <Panel className="space-y-4">
      <h2 className="text-sm font-semibold text-text-primary">{lab(t, "sealTitle", rtl)}</h2>
      <p className="text-xs text-text-tertiary">{lab(t, "sealHint", rtl)}</p>
      <div className="flex flex-wrap items-start gap-6">
        <Field label={lab(t, "stampLabel", rtl)}>
          <div className="flex flex-wrap items-center gap-2">
            {img(s.stamp, lab(t, "stampLabel", rtl), () => set("stamp", ""))}
            <Button variant="secondary" className="gap-1.5" onClick={() => stampIn.current?.click()}>
              <ImagePlus size={15} aria-hidden="true" />
              {lab(t, "stampAdd", rtl)}
            </Button>
            <input ref={stampIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick("stamp", 420)} />
          </div>
        </Field>
        <Field label={lab(t, "signLabel", rtl)}>
          <div className="flex flex-wrap items-center gap-2">
            {img(s.signature, lab(t, "signLabel", rtl), () => set("signature", ""))}
            <Button variant="secondary" className="gap-1.5" onClick={() => signIn.current?.click()}>
              <ImagePlus size={15} aria-hidden="true" />
              {lab(t, "signAdd", rtl)}
            </Button>
            <Button variant="secondary" onClick={() => setPad((p) => !p)}>
              {lab(t, "signDraw", rtl)}
            </Button>
            <input ref={signIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick("signature", 600)} />
          </div>
        </Field>
      </div>
      {pad ? <SignaturePad t={t} rtl={rtl} onCancel={() => setPad(false)} onDone={(png) => { set("signature", png); setPad(false); }} /> : null}
      {cfg.prices ? <Check label={lab(t, "wordsOption", rtl)} v={!!s.words} set={(v) => set("words", v)} /> : null}
    </Panel>
  );
}
