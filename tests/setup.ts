import { vi, beforeEach } from "vitest";

// jsdom has no media playback, IntersectionObserver or matchMedia: provide controllable stand-ins.
export const rpcCalls: { fn: string; args: Record<string, unknown> }[] = [];
vi.mock("@/lib/supabase-public", () => ({
  sbRpc: vi.fn(async (fn: string, args: Record<string, unknown>) => { rpcCalls.push({ fn, args }); return null; }),
  sbSelect: vi.fn(async () => null), supabaseConfigured: () => true, supabaseEnv: () => ({ url: "", key: "" }), storageUrl: (b: string, p: string) => `${b}/${p}`,
}));
export const state = { reduced: false };
beforeEach(() => {
  rpcCalls.length = 0; state.reduced = false;
  if (typeof window === "undefined") return;   // node-environment tests (PDF/SQL helpers) need no browser stand-ins
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduce") ? state.reduced : false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
  (HTMLMediaElement.prototype as unknown as { play: () => Promise<void> }).play = vi.fn(() => Promise.resolve());
  (HTMLMediaElement.prototype as unknown as { pause: () => void }).pause = vi.fn();
  sessionStorage.clear();
});
