import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // CI runs `tsc --noEmit` as its own step; set ALBARAA_SKIP_TYPECHECK=1 to skip Next's second, memory-hungry whole-project type check.
  ...(process.env.ALBARAA_SKIP_TYPECHECK ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true } } : {}),
  reactStrictMode: true,
  // globalNotFound: src/app/global-not-found.tsx -> out/404.html (no top-level root layout).
  // webpackBuildWorker: Next turns it off when a custom webpack() exists; forcing it on compiles server and client in separate
  // processes, so the server compiler's memory is returned to the OS before the (larger) client compile starts.
  // NIFKIT_BUILD_CPUS sets how many workers generate the ~38k static pages (memory bound: about 2-3 GB each).
  experimental: {
    globalNotFound: true,
    ...(process.env.NIFKIT_BUILD_CPUS ? { cpus: Number(process.env.NIFKIT_BUILD_CPUS), webpackMemoryOptimizations: true, webpackBuildWorker: true } : {}),
  },
  webpack(cfg, { dev, isServer, webpack }) {
    // Webpack's build cache keeps every module in memory until the build ends. Small build machines trade it for a lower peak.
    if (!dev && process.env.ALBARAA_LOW_MEMORY) cfg.cache = false;
    if (!isServer) {
      // Some browser libraries (e.g. pptxgenjs) carry Node-only branches that import "node:fs" and friends.
      // Strip the scheme so the fallbacks below apply, and stub those modules out of the browser bundle.
      cfg.plugins.push(new webpack.NormalModuleReplacementPlugin(/^node:/, (r: { request: string }) => (r.request = r.request.replace(/^node:/, ""))));
      cfg.resolve.fallback = { ...cfg.resolve.fallback, fs: false, path: false, os: false, https: false, http: false, url: false, stream: false, zlib: false, crypto: false };
    }
    return cfg;
  },
};

export default config;
