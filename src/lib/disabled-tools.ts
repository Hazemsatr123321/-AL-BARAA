/**
 * Tools switched off in AL-BARAA V1 because they only work with a third-party API key (a paid or metered external service).
 * They are not built into the site (no page, no sitemap entry, no card) and their code is kept: to turn one back on, delete its
 * line here and rebuild. Tools that run for free in the browser (on-device Chrome AI, open models in the browser, local
 * PDF/image tools) are NOT listed here.
 */
export const DISABLED_TOOLS: ReadonlySet<string> = new Set([
  "ai-web-search",           // needs an Exa API key
  "stock-quotes",            // needs a market-data API key
  "link-shortener",          // needs a shortener service key
  "discord-webhook-sender",  // external service
  "webpage-to-markdown",     // needs a Firecrawl API key
  "ai-image-generator",      // needs an image-generation API key
  "gif-search",              // needs a GIF service key
  "stock-photo-search",      // needs a photo service key
  "prompt-library",          // only useful with a paid chat key
]);
