import { parsePublicWebsiteUrl } from "./website-url";

const MAX_PAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12_000;

export type CinemaWebsiteImage = {
  url: string;
  alt: string;
};

export type CinemaWebsiteProduct = {
  id: string;
  name: string;
  description: string;
  image?: string;
  price?: string;
};

export type CinemaWebsiteAnalysis = {
  url: string;
  title: string;
  description: string;
  logo?: string;
  images: CinemaWebsiteImage[];
  products: CinemaWebsiteProduct[];
  services: string[];
  colors: string[];
};

export async function fetchPublicWebsiteHtml(input: string): Promise<string> {
  const url = parsePublicWebsiteUrl(input);
  try {
    const serverController = new AbortController();
    const serverTimeout = window.setTimeout(() => serverController.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`/.netlify/functions/analyze-site?url=${encodeURIComponent(url.href)}`, {
        method: "GET",
        credentials: "omit",
        cache: "no-store",
        signal: serverController.signal,
      });
      const serverContentType = response.headers.get("content-type") ?? "";
      if (response.ok && /^application\/json(?:;|$)/i.test(serverContentType)) {
        const payload = await response.json() as { html?: unknown };
        if (typeof payload.html === "string") {
          if (new TextEncoder().encode(payload.html).byteLength > MAX_PAGE_BYTES) {
            throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل.");
          }
          return payload.html;
        }
      }
    } finally {
      window.clearTimeout(serverTimeout);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("انتهت مهلة الخادم الآمن لتحليل الموقع. استخدم لقطة الصفحة أو ارفع الصور التي تملك حق استخدامها.");
    }
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: { Accept: "text/html,application/xhtml+xml" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`رفض الموقع الطلب (HTTP ${response.status}).`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(contentType)) {
      throw new Error("الرابط لا يعرض صفحة HTML عامة.");
    }
    const finalUrl = parsePublicWebsiteUrl(response.url || url.href);
    if (finalUrl.origin !== url.origin) throw new Error("رفضنا التحويل إلى نطاق مختلف.");
    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PAGE_BYTES) {
      throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل المحلي.");
    }
    return await readLimitedText(response, MAX_PAGE_BYTES);
  } catch (error) {
    if (controller.signal.aborted) throw new Error("انتهت مهلة تحليل الموقع. افتحه والتقط الشاشة أو ارفع صور الصفحات.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function extractCinemaWebsiteContent(html: string, inputUrl: string): CinemaWebsiteAnalysis {
  if (new TextEncoder().encode(html).byteLength > MAX_PAGE_BYTES) {
    throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل المحلي.");
  }
  const pageUrl = parsePublicWebsiteUrl(inputUrl);
  const document = new DOMParser().parseFromString(html, "text/html");
  const metadata = (selector: string) => document.querySelector<HTMLMetaElement>(selector)?.content?.trim() ?? "";
  const title = firstText(
    metadata('meta[property="og:site_name"]'),
    metadata('meta[property="og:title"]'),
    document.querySelector("title")?.textContent ?? "",
    document.querySelector("h1")?.textContent ?? "",
    pageUrl.hostname,
  );
  const description = firstText(
    metadata('meta[name="description"]'),
    metadata('meta[property="og:description"]'),
    document.querySelector('meta[name="twitter:description"]')?.getAttribute("content") ?? "",
  );

  const logo = firstUrl(
    pageUrl,
    metadata('meta[property="og:logo"]'),
    document.querySelector('[itemprop="logo"]')?.getAttribute("content") ?? "",
    document.querySelector('[itemprop="logo"] img')?.getAttribute("src") ?? "",
    document.querySelector('header img[alt*="logo" i]')?.getAttribute("src") ?? "",
    document.querySelector('link[rel~="icon"]')?.getAttribute("href") ?? "",
  );

  const products = extractStructuredProducts(document, pageUrl);
  const images = collectImages(document, pageUrl, products, logo);
  const services = collectServices(document);
  const colors = collectColors(document);

  return {
    url: pageUrl.href,
    title,
    description,
    ...(logo ? { logo } : {}),
    images,
    products,
    services,
    colors,
  };
}

export async function fetchPublicWebsiteImage(input: string): Promise<Blob> {
  const url = parsePublicWebsiteUrl(input);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`تعذر تنزيل الصورة (HTTP ${response.status}).`);
    const type = response.headers.get("content-type") ?? "";
    if (!type.toLowerCase().startsWith("image/")) throw new Error("الرابط المحدد ليس ملف صورة.");
    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
      throw new Error("الصورة أكبر من الحد الآمن للاستيراد المحلي.");
    }
    const blob = await readLimitedBlob(response, MAX_IMAGE_BYTES);
    return blob.type ? blob : new Blob([blob], { type });
  } catch (error) {
    if (controller.signal.aborted) throw new Error("انتهت مهلة تنزيل الصورة. استخدم لقطة شاشة أو ارفع الصورة يدوياً.");
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function readLimitedText(response: Response, limit: number): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > limit) throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل المحلي.");
    return text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let output = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل المحلي.");
    }
    output += decoder.decode(value, { stream: true });
  }
  return output + decoder.decode();
}

async function readLimitedBlob(response: Response, limit: number): Promise<Blob> {
  if (!response.body) {
    const blob = await response.blob();
    if (blob.size > limit) throw new Error("الصورة أكبر من الحد الآمن للاستيراد المحلي.");
    return blob;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("الصورة أكبر من الحد الآمن للاستيراد المحلي.");
    }
    const chunk = new Uint8Array(value.byteLength);
    chunk.set(value);
    chunks.push(chunk);
  }
  return new Blob(chunks, { type: response.headers.get("content-type") ?? "" });
}

function extractStructuredProducts(document: Document, pageUrl: URL): CinemaWebsiteProduct[] {
  const products: CinemaWebsiteProduct[] = [];
  const seen = new Set<string>();
  const add = (candidate: unknown) => {
    if (!isRecord(candidate) || !hasSchemaType(candidate["@type"], "Product", "ProductGroup")) return;
    const name = plainText(candidate.name);
    if (!name || seen.has(name.toLocaleLowerCase())) return;
    const offers = Array.isArray(candidate.offers) ? candidate.offers[0] : candidate.offers;
    const image = firstUrl(pageUrl, ...stringValues(candidate.image));
    const price = isRecord(offers) && (typeof offers.price === "string" || typeof offers.price === "number")
      ? String(offers.price).slice(0, 80)
      : "";
    seen.add(name.toLocaleLowerCase());
    products.push({
      id: `product-${products.length}`,
      name,
      description: plainText(candidate.description).slice(0, 500),
      ...(image ? { image } : {}),
      ...(price ? { price } : {}),
    });
  };

  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    if (products.length >= 40) break;
    try {
      const data: unknown = JSON.parse(script.textContent ?? "");
      for (const entry of flattenStructuredData(data)) add(entry);
    } catch {
      continue;
    }
  }
  for (const element of document.querySelectorAll('[itemtype*="Product"]')) {
    const name = element.querySelector('[itemprop="name"]')?.textContent ?? "";
    const description = element.querySelector('[itemprop="description"]')?.textContent ?? "";
    const image = element.querySelector('[itemprop="image"]')?.getAttribute("content") ??
      element.querySelector('[itemprop="image"]')?.getAttribute("src") ?? "";
    const priceElement = element.querySelector('[itemprop="price"]');
    const price = priceElement?.getAttribute("content") ?? priceElement?.textContent ?? "";
    add({ "@type": "Product", name, description, image, offers: { price } });
    if (products.length >= 40) break;
  }
  return products;
}

function flattenStructuredData(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(flattenStructuredData);
  if (!isRecord(value)) return [];
  const graph = value["@graph"];
  return [...(graph ? flattenStructuredData(graph) : []), value];
}

function collectImages(
  document: Document,
  pageUrl: URL,
  products: CinemaWebsiteProduct[],
  logo?: string,
): CinemaWebsiteImage[] {
  const images: CinemaWebsiteImage[] = [];
  const seen = new Set<string>();
  const add = (value: string | undefined, alt = "") => {
    if (!value) return;
    const url = safePublicUrl(value, pageUrl);
    if (!url || seen.has(url) || url.startsWith("data:")) return;
    seen.add(url);
    images.push({ url, alt: plainText(alt).slice(0, 180) });
  };
  add(document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "", "صورة الموقع الرئيسية");
  add(logo, "شعار الموقع");
  for (const product of products) add(product.image, product.name);
  for (const image of document.querySelectorAll("img")) {
    add(image.getAttribute("src") ?? image.getAttribute("data-src") ?? "", image.getAttribute("alt") ?? "");
    if (images.length >= 60) break;
  }
  for (const source of document.querySelectorAll("source[srcset]")) {
    const firstSource = source.getAttribute("srcset")?.split(",")[0]?.trim().split(/\s+/)[0];
    add(firstSource, source.getAttribute("alt") ?? "");
    if (images.length >= 60) break;
  }
  return images;
}

function collectServices(document: Document): string[] {
  const values = new Set<string>();
  for (const item of document.querySelectorAll('[itemtype*="Service"] [itemprop="name"], nav a, main h2, main h3')) {
    const text = plainText(item.textContent ?? "");
    if (text.length > 2 && text.length <= 180) values.add(text);
    if (values.size >= 40) break;
  }
  return [...values];
}

function collectColors(document: Document): string[] {
  const source = [
    document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? "",
    ...Array.from(document.querySelectorAll("style, [style]"), (element) =>
      element.tagName === "STYLE" ? element.textContent ?? "" : element.getAttribute("style") ?? "",
    ),
  ].join("\n");
  return [...new Set(source.match(/#[\da-f]{6}\b/gi) ?? [])].slice(0, 12);
}

function firstUrl(base: URL, ...values: string[]): string | undefined {
  for (const value of values) {
    const url = safePublicUrl(value, base);
    if (url) return url;
  }
  return undefined;
}

function safePublicUrl(value: string, base: URL): string | undefined {
  if (!value.trim()) return undefined;
  try {
    return parsePublicWebsiteUrl(new URL(value, base).href).href;
  } catch {
    return undefined;
  }
}

function stringValues(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringValues);
  if (isRecord(value) && typeof value.url === "string") return [value.url];
  return [];
}

function hasSchemaType(value: unknown, ...types: string[]): boolean {
  const candidates = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  return candidates.some((candidate) => typeof candidate === "string" && types.includes(candidate.split("/").at(-1) ?? candidate));
}

function plainText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).replace(/\s+/g, " ").trim() : "";
}

function firstText(...values: string[]): string {
  return values.map((value) => plainText(value)).find(Boolean)?.slice(0, 500) ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
