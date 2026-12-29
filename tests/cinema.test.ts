import { afterEach, describe, expect, it, vi } from "vitest";
import { CINEMA_TEMPLATES } from "@/lib/cinema/templates";
import { parseCinemaTemplate } from "@/lib/cinema/schema";
import { parsePublicWebsiteUrl } from "@/lib/cinema/website-url";
import { extractCinemaWebsiteContent, fetchPublicWebsiteHtml } from "@/lib/cinema/website-analysis";
import { composeCinemaTemplate } from "@/lib/cinema/composition";
import { createCinemaClip, createCinemaTrack, mergeCinemaClips, moveCinemaClip, normalizeCinemaProject, splitCinemaClip, timelineDuration, trimCinemaClip } from "@/lib/cinema/timeline";
import type { CinemaProject } from "@/lib/cinema/types";

afterEach(() => vi.unstubAllGlobals());

describe("cinema template validation", () => {
  it("accepts the authored templates and preserves their editable scene data", () => {
    for (const template of CINEMA_TEMPLATES) {
      expect(parseCinemaTemplate(template)).toEqual(template);
      expect(template.scenes.length).toBeGreaterThan(1);
    }
  });

  it("rejects unknown executable fields and invalid colors", () => {
    const template = structuredClone(CINEMA_TEMPLATES[0]) as Record<string, unknown>;
    template["onload"] = "alert(1)";
    expect(() => parseCinemaTemplate(template)).toThrow("قالب غير صالح");
    const invalidColor = structuredClone(CINEMA_TEMPLATES[0]);
    invalidColor.scenes[0].background = "url(javascript:alert(1))";
    expect(() => parseCinemaTemplate(invalidColor)).toThrow("قالب غير صالح");
  });

  it("accepts scenes with long durations without an artificial project-length cap", () => {
    const template = structuredClone(CINEMA_TEMPLATES[0]);
    template.scenes[0].duration = 3600;
    expect(parseCinemaTemplate(template).scenes[0].duration).toBe(3600);
  });

  it("validates configurable scene transitions in personal templates", () => {
    const template = structuredClone(CINEMA_TEMPLATES[0]);
    template.scenes[0].transition = "wipe-left";
    template.scenes[0].transitionDuration = 0.8;
    expect(parseCinemaTemplate(template).scenes[0]).toMatchObject({ transition: "wipe-left", transitionDuration: 0.8 });
    Reflect.set(template.scenes[0], "transition", "execute-code");
    expect(() => parseCinemaTemplate(template)).toThrow("قالب غير صالح");
  });

  it("composes a new, coherent variation while retaining the authored scene copy", () => {
    const base = CINEMA_TEMPLATES[0];
    let value = 0;
    const variation = composeCinemaTemplate(base, () => (value++ % 4) / 4);
    expect(variation.scenes.map((scene) => scene.headline)).toEqual(base.scenes.map((scene) => scene.headline));
    expect(variation.scenes.map((scene) => scene.background)).toEqual(base.scenes.map((scene) => scene.background));
    expect(new Set(variation.scenes.map((scene) => scene.effect)).size).toBeGreaterThan(1);
    expect(variation.scenes.map((scene) => scene.accent)).not.toEqual(base.scenes.map((scene) => scene.accent));
  });
});

describe("website-to-video URL guard", () => {
  it("accepts public HTTP and HTTPS URLs", () => {
    expect(parsePublicWebsiteUrl("https://example.com/products").hostname).toBe("example.com");
    expect(parsePublicWebsiteUrl("http://example.org").protocol).toBe("http:");
  });

  it.each([
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://localhost/",
    "https://sub.localhost/",
    "http://printer/",
    "http://router.home.arpa/",
    "http://127.0.0.1/",
    "http://10.20.30.40/",
    "http://192.168.1.10/",
    "http://169.254.169.254/latest/meta-data/",
    "http://198.18.0.1/",
    "http://192.0.2.1/",
    "https://user:password@example.com/",
    "http://[::1]/",
  ])("rejects unsafe or unsupported address %s", (url) => {
    expect(() => parsePublicWebsiteUrl(url)).toThrow();
  });

  it("extracts verified public metadata, products, images, services and brand colors", () => {
    const html = `<!doctype html><html><head>
      <title>Store fallback</title>
      <meta property="og:site_name" content="Example Store">
      <meta name="description" content="Locally-made coffee">
      <meta property="og:image" content="/assets/hero.jpg">
      <meta name="theme-color" content="#123456">
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Product","name":"Coffee","description":"Dark roast","image":"/coffee.jpg","offers":{"price":"12.50"}}
      </script>
      <style>.brand { color: #abcdef; }</style>
    </head><body><header><img alt="Store logo" src="/logo.png"></header>
      <nav><a href="/about">Our services</a></nav><main><h2>Delivery</h2>
      <img data-src="/assets/beans.jpg" alt="Coffee beans"></main>
    </body></html>`;
    const result = extractCinemaWebsiteContent(html, "https://example.com/shop");

    expect(result).toMatchObject({
      title: "Example Store",
      description: "Locally-made coffee",
      logo: "https://example.com/logo.png",
      colors: ["#123456", "#abcdef"],
      products: [{ name: "Coffee", description: "Dark roast", image: "https://example.com/coffee.jpg", price: "12.50" }],
    });
    expect(result.images.map((image) => image.url)).toContain("https://example.com/assets/beans.jpg");
    expect(result.services).toContain("Our services");
  });

  it("ignores unsafe image and product URLs and rejects oversized HTML", () => {
    const html = `<head><title>Safe site</title></head><body>
      <img src="http://127.0.0.1/private.png">
      <script type="application/ld+json">{"@type":"Product","name":"Bad","image":"file:///etc/passwd"}</script>
    </body>`;
    const result = extractCinemaWebsiteContent(html, "https://example.com");
    expect(result.images).toEqual([]);
    expect(result.products[0]).not.toHaveProperty("image");
    expect(() => extractCinemaWebsiteContent("x".repeat(2 * 1024 * 1024 + 1), "https://example.com")).toThrow("أكبر من الحد الآمن");
  });

  it("fetches only public HTML without credentials and refuses redirects or oversized pages", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("<title>Public</title>", {
      headers: { "content-type": "text/html; charset=utf-8" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchPublicWebsiteHtml("https://example.com")).resolves.toContain("Public");
    expect(fetchMock).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({
      mode: "cors",
      credentials: "omit",
      redirect: "error",
    }));

    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "الخادم رفض الرابط" }), {
        headers: { "content-type": "application/json" },
        status: 502,
      }))
      .mockResolvedValueOnce(new Response("", {
        headers: { "content-type": "text/html", "content-length": String(2 * 1024 * 1024 + 1) },
      }));
    await expect(fetchPublicWebsiteHtml("https://example.com")).rejects.toThrow("أكبر من الحد الآمن");
  });

  it("uses the safe same-origin Netlify analyzer first and keeps the browser fallback", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ html: "<title>Server Analyzed</title>" }), {
        headers: { "content-type": "application/json" },
      }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchPublicWebsiteHtml("https://example.com")).resolves.toBe("<title>Server Analyzed</title>");
    expect(fetchMock.mock.calls[0][0]).toBe("/.netlify/functions/analyze-site?url=https%3A%2F%2Fexample.com%2F");
  });
});

describe("multitrack cinema timeline", () => {
  it("trims and splits clips while retaining source offsets and speed", () => {
    const track = createCinemaTrack("video", "Footage");
    const clip = createCinemaClip(track.id, 2, 8, { assetId: "asset", sourceStart: 3, speed: 2, fadeIn: 0.5, fadeOut: 0.75 });
    const trimmed = trimCinemaClip(clip, { start: 4, duration: 3 });
    expect(trimmed).toMatchObject({ start: 4, duration: 3, sourceStart: 7 });
    const [first, second] = splitCinemaClip(trimmed, 5);
    expect(first).toMatchObject({ duration: 1, fadeIn: 0.5, fadeOut: 0 });
    expect(second).toMatchObject({ start: 5, duration: 2, sourceStart: 9, speed: 2, fadeIn: 0, fadeOut: 0.75 });
    expect(mergeCinemaClips(first, second)).toMatchObject({ duration: 3, fadeIn: 0.5, fadeOut: 0.75 });
    expect(moveCinemaClip(clip, track.id, 5)).toMatchObject({ start: 5, sourceStart: 3 });
    expect(() => splitCinemaClip(clip, 2.05)).toThrow("نقطة التجزئة");
  });

  it("merges only adjacent clips from a continuous source on one track", () => {
    const track = createCinemaTrack("video", "Footage");
    const first = createCinemaClip(track.id, 0, 2, { assetId: "asset" });
    const second = createCinemaClip(track.id, 2, 3, { assetId: "asset", sourceStart: 2 });
    expect(mergeCinemaClips(first, second)).toMatchObject({ start: 0, duration: 5, assetId: "asset" });
    expect(() => mergeCinemaClips(first, { ...second, start: 2.5 })).toThrow("لا يمكن دمج");
    expect(() => mergeCinemaClips(first, { ...second, volume: 0.5 })).toThrow("لا يمكن دمج");
    expect(() => mergeCinemaClips({ ...first, fadeOut: 0.2 }, second)).toThrow("لا يمكن دمج");
    expect(() => moveCinemaClip(first, track.id, -1)).toThrow("موضع المقطع");
  });

  it("measures multiple tracks and recovers phase-one background audio into a track", () => {
    const project: CinemaProject = {
      version: 1, id: "project", name: "Test", ratio: "16:9",
      scenes: [{ id: "scene", duration: 3, headline: "", caption: "", background: "#000000", accent: "#ffffff", effect: "none" }],
      assets: [{ id: "audio", name: "music.ogg", type: "audio/ogg", blob: new Blob() }],
      tracks: [], clips: [], audioAssetId: "audio", audioVolume: 0.5, updatedAt: 1,
    };
    const restored = normalizeCinemaProject(project);
    expect(restored.tracks[0].kind).toBe("audio");
    expect(restored.clips[0]).toMatchObject({ assetId: "audio", start: 0, duration: 3, volume: 0.5 });
    expect(timelineDuration({ scenes: project.scenes, clips: [{ ...restored.clips[0], start: 8, duration: 4 }] })).toBe(12);
  });
});
