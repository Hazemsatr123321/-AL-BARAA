import { describe, expect, it } from "vitest";
import { CINEMA_TEMPLATES } from "@/lib/cinema/templates";
import { parseCinemaTemplate } from "@/lib/cinema/schema";
import { parsePublicWebsiteUrl } from "@/lib/cinema/website-url";
import { composeCinemaTemplate } from "@/lib/cinema/composition";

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
});
