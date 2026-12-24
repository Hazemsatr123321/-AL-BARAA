import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "out");
const SITE = "https://albaraa2004.netlify.app";
const ADSENSE_ID = "ca-pub-7246014642137885";

function read(path) {
  const file = join(OUT, path);
  if (!existsSync(file)) throw new Error(`Static export is missing ${path}`);
  return readFileSync(file, "utf8");
}

const robots = read("robots.txt");
for (const agent of ["Googlebot", "Mediapartners-Google"]) {
  if (!new RegExp(`^User-agent: ${agent}$`, "mi").test(robots)) throw new Error(`robots.txt does not allow ${agent}`);
}
if (!new RegExp(`^Allow: /$`, "mi").test(robots)) throw new Error("robots.txt does not allow public pages");
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) throw new Error("robots.txt sitemap URL does not match the production site");

const sitemap = read("sitemap.xml");
if (!sitemap.includes("<sitemapindex") || !sitemap.includes("</sitemapindex>")) throw new Error("sitemap.xml is not a sitemap index");
const childSitemaps = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
if (!childSitemaps.length) throw new Error("sitemap.xml contains no child sitemaps");
for (const child of childSitemaps) {
  if (child.origin !== SITE) throw new Error(`Sitemap URL has an unexpected host: ${child.origin}`);
  const path = decodeURIComponent(child.pathname).replace(/^\/+/, "");
  const xml = read(path);
  if (!xml.includes("<urlset") || !xml.includes("</urlset>")) throw new Error(`${path} is not a URL sitemap`);
  if (/https:\/\/albaraa\.example/i.test(xml)) throw new Error(`${path} contains the placeholder site URL`);
  if (/\/(?:admin|offline|settings)\//i.test(xml)) throw new Error(`${path} contains a non-public page`);
}

const metaName = /<meta\b(?=[^>]*\bname=["']google-adsense-account["'])[^>]*>/gi;
for (const page of ["index.html", "ar/index.html", "en/index.html"]) {
  const html = read(page);
  const tags = html.match(metaName) ?? [];
  if (tags.length !== 1 || !tags[0].includes(`content="${ADSENSE_ID}"`)) {
    throw new Error(`${page} must contain exactly one Google AdSense verification meta tag for ${ADSENSE_ID}`);
  }
}

console.log(`SEO export verified: robots.txt, ${childSitemaps.length} child sitemaps, and AdSense meta on root/ar/en.`);
