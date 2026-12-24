import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import AdTiles from "@/components/ads/signage/AdTiles";
import AdsFooterStrip from "@/components/ads/signage/AdsFooterStrip";
import { screenAds, tileAds, footerAds, liveAds, mergeDisplay, type AdsData } from "@/lib/ad-signage";
import { rpcCalls, state } from "./setup";
import { display, mk, T } from "./helpers";

const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const front = (c: HTMLElement) => Array.from(c.querySelectorAll(".ad-tile")).findIndex((e) => e.querySelector("a") && e.getAttribute("aria-hidden") === "false");
beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Animated tiles", () => {
  const ads = [mk("a", { media_type: "image", media_url: "https://x/a.webp" }), mk("b"), mk("c", { media_type: "image", media_url: "https://x/c.webp" })];
  it("rotates by itself at the configured speed and wraps around", () => {
    const d = display(); d.tiles.speed = 4;
    const { container } = render(<AdTiles ads={ads} display={d} t={T} />);
    expect(front(container)).toBe(0); tick(3900); expect(front(container)).toBe(0);
    tick(200); expect(front(container)).toBe(1); tick(4000); expect(front(container)).toBe(2); tick(4000); expect(front(container)).toBe(0);
  });
  it("can be moved by hand (buttons and dots) and pauses while the pointer is over it", () => {
    const { container } = render(<AdTiles ads={ads} display={display()} t={T} />);
    fireEvent.click(screen.getByLabelText("Next")); expect(front(container)).toBe(1);
    fireEvent.click(screen.getByLabelText("Prev")); fireEvent.click(screen.getByLabelText("Prev")); expect(front(container)).toBe(2);
    fireEvent.mouseEnter(container.firstChild as Element); tick(60000); expect(front(container)).toBe(2);
    fireEvent.mouseLeave(container.firstChild as Element); tick(7000); expect(front(container)).toBe(0);
  });
  it("only the front card's video plays", () => {
    const { container } = render(<AdTiles ads={ads} display={display()} t={T} />);
    const play = HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>;
    fireEvent.click(screen.getByLabelText("Next"));
    const v = container.querySelector("video") as HTMLVideoElement;
    expect(v.muted).toBe(true);
    expect(play.mock.instances.every((i: unknown) => i === v)).toBe(true);
  });
  it("does not auto-rotate for visitors who prefer reduced motion", () => {
    state.reduced = true;
    const { container } = render(<AdTiles ads={ads} display={display()} t={T} />);
    tick(120000); expect(front(container)).toBe(0);
  });
  it("does not auto-rotate when motion is switched off in the admin", () => {
    const { container } = render(<AdTiles ads={ads} display={display({ motion: false })} t={T} />);
    tick(120000); expect(front(container)).toBe(0);
  });
  it("records one view for the front card and a click when it is clicked", () => {
    render(<AdTiles ads={ads} display={display()} t={T} />);
    expect(rpcCalls.some((c) => c.args.p_kind === "view" && c.args.p_ad === "a" && c.args.p_placement === "tiles")).toBe(true);
    fireEvent.click(screen.getAllByRole("link")[0]);
    expect(rpcCalls.some((c) => c.args.p_kind === "click")).toBe(true);
  });
  it("preview mode records nothing", () => {
    render(<AdTiles ads={ads} display={display()} t={T} preview />);
    fireEvent.click(screen.getAllByRole("link")[0]);
    expect(rpcCalls).toHaveLength(0);
  });
  it("renders saved coverflow settings as a flat slide transition", () => {
    const d = mergeDisplay({ tiles: { transition: "coverflow" } });
    expect(d.tiles.transition).toBe("slide");
    const { container } = render(<AdTiles ads={ads} display={d} t={T} />);
    expect(container.querySelector(".ad-tile")?.getAttribute("style")).toContain("translateX");
    expect(container.querySelector(".ad-tile")?.getAttribute("style")).not.toMatch(/translateZ|rotateY/);
    expect(container.querySelector("[style*='perspective']")).toBeNull();
  });
});

describe("Footer strip", () => {
  it("shows a window of cards and slides to the next set on a timer", () => {
    Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
    const ads = [mk("a"), mk("b"), mk("c")]; const d = display(); d.footer = { ...d.footer, enabled: true, speed: 3 };
    render(<AdsFooterStrip ads={ads} display={d} t={T} />);
    expect(screen.getAllByRole("link")).toHaveLength(1); expect(screen.getByText("Ad a")).toBeTruthy();
    tick(3100); expect(screen.getByText("Ad b")).toBeTruthy();
  });
});

describe("Which ads are shown (schedule and placement rules)", () => {
  const now = Date.now();
  const data = (ads: ReturnType<typeof mk>[], extra: Partial<AdsData> = {}): AdsData => ({ display: display(), ads, playlist: null, ...extra });
  it("excludes inactive, archived, invalid, not-yet-started and expired ads", () => {
    const ads = [mk("ok"), mk("off", { active: false }), mk("arch", { archived: true }), mk("bad", { media_status: "invalid" }),
      mk("future", { starts_at: new Date(now + 864e5).toISOString() }), mk("past", { ends_at: new Date(now - 864e5).toISOString() })];
    expect(liveAds(ads).map((a) => a.id)).toEqual(["ok"]);
  });
  it("orders by sort order then priority and filters by placement", () => {
    const ads = [mk("c", { sort_order: 2 }), mk("a", { sort_order: 1, priority: 1 }), mk("b", { sort_order: 1, priority: 5 }), mk("nf", { show_in_tiles: false, show_in_footer: false })];
    expect(tileAds(data(ads)).map((a) => a.id)).toEqual(["b", "a", "c"]);
    expect(footerAds(data(ads)).map((a) => a.id)).toEqual(["b", "a", "c"]);
  });
  it("uses the playlist order for the screen and drops items that are no longer live", () => {
    const ads = [mk("a"), mk("b"), mk("gone", { active: false }), mk("c")];
    expect(screenAds(data(ads, { playlist: { id: "p", loop: true, adIds: ["c", "gone", "a"] } })).map((a) => a.id)).toEqual(["c", "a"]);
    expect(screenAds(data(ads)).map((a) => a.id)).toEqual(["a", "b", "c"]);
  });
  it("display settings fall back to safe defaults and ship switched off", () => {
    expect(mergeDisplay(null).enabled).toBe(false);
    expect(mergeDisplay({ mode: "screen", tiles: { speed: 9 } }).tiles.transition).toBe("slide");
  });
});
