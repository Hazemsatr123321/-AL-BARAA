import type { NextConfig } from "next";

// Set by netlify.toml: Netlify's build machine is small and the OS kills the build (exit 137) without these trade-offs.
const lowMemory = process.env.ALBARAA_LOW_MEMORY === "1";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  // Skips only Next's built-in type check: the Netlify build command runs the same check first (`pnpm lint`) and stops on errors.
  ...(lowMemory ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true } } : {}),
  // globalNotFound: src/app/global-not-found.tsx -> out/404.html (no top-level root layout).
  // NIFKIT_BUILD_CPUS sets how many workers generate the ~38k static pages (memory bound: about 2-3 GB each).
  experimental: {
    globalNotFound: true,
    ...(process.env.NIFKIT_BUILD_CPUS ? { cpus: Number(process.env.NIFKIT_BUILD_CPUS), webpackMemoryOptimizations: true } : {}),
    // Next turns this off when a custom webpack() exists. Forcing it on compiles server and client in separate processes,
    // so the server compiler's memory is released before the larger client compile starts.
    ...(lowMemory ? { webpackBuildWorker: true } : {}),
  },
  webpack(cfg, { dev, isServer, webpack }) {
    // Webpack's build cache holds every module in memory until the build ends.
    if (!dev && lowMemory) cfg.cache = false;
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
