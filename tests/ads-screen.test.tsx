import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import VideoScreen from "@/components/ads/signage/VideoScreen";
import { rpcCalls, state } from "./setup";
import { display, mk, T } from "./helpers";

const kinds = () => rpcCalls.filter((c) => c.fn === "ad_event").map((c) => `${c.args.p_kind}:${c.args.p_ad}`);
const video = (c: HTMLElement) => c.querySelector("video:not(.hidden)") as HTMLVideoElement;
const videos = (c: HTMLElement) => Array.from(c.querySelectorAll("video")).filter((v) => !v.className.includes("hidden"));
const ads3 = () => [mk("a"), mk("b"), mk("c")];
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const flush = () => act(async () => { await Promise.resolve(); });

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Single digital video screen", () => {
  it("shows one video, never advances on a timer, advances on the real `ended` event", async () => {
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    expect(videos(container)).toHaveLength(1);
    expect(video(container).src).toContain("/a.mp4");
    fireEvent.playing(video(container));
    tick(10 * 60 * 1000);                                   // ten minutes of playback: must NOT move on without the `ended` event
    expect(video(container).src).toContain("/a.mp4");
    fireEvent.ended(video(container));
    expect(video(container).src).toContain("/b.mp4");
    expect(videos(container)).toHaveLength(1);              // never two videos at once
    expect(kinds()).toEqual(expect.arrayContaining(["view:a", "video_start:a", "video_complete:a", "view:b"]));
  });

  it("plays the playlist in order and loops back to the first when loop is on", async () => {
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    const order: string[] = [];
    for (let i = 0; i < 7; i++) { await flush(); order.push(video(container).src.split("/").pop()!); fireEvent.playing(video(container)); fireEvent.ended(video(container)); }
    expect(order).toEqual(["a.mp4", "b.mp4", "c.mp4", "a.mp4", "b.mp4", "c.mp4", "a.mp4"]);
  });

  it("stops after the last item when loop is off and offers a replay button", async () => {
    const { container } = render(<VideoScreen ads={[mk("a"), mk("b")]} display={display({ mode: "screen" })} loop={false} t={T} />);
    for (const _ of [0, 1]) { await flush(); fireEvent.playing(video(container)); fireEvent.ended(video(container)); }
    expect(screen.getByText("Replay")).toBeTruthy();
    expect(video(container).src).toContain("/b.mp4");       // did not wrap around
    fireEvent.click(screen.getByText("Replay"));
    expect(video(container).src).toContain("/a.mp4");
  });

  it("skips a video that errors, logs video_error, and does NOT count it as completed", async () => {
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    fireEvent.playing(video(container)); fireEvent.ended(video(container));          // a ok
    await flush(); fireEvent.error(video(container));                                // b broken
    expect(video(container).src).toContain("/c.mp4");
    expect(kinds()).toContain("video_error:b");
    expect(kinds()).not.toContain("video_complete:b");
  });

  it("treats a video that never starts within 20 s as failed and moves on", async () => {
    const { container } = render(<VideoScreen ads={[mk("a"), mk("b")]} display={display({ mode: "screen" })} loop t={T} />);
    await flush(); tick(19000); expect(video(container).src).toContain("/a.mp4");
    tick(1500); expect(video(container).src).toContain("/b.mp4");
    expect(kinds()).toContain("video_error:a");
  });

  it("hides itself instead of looping forever when every video fails", async () => {
    const { container } = render(<VideoScreen ads={[mk("a"), mk("b")]} display={display({ mode: "screen" })} loop t={T} />);
    await flush(); fireEvent.error(video(container)); await flush(); fireEvent.error(video(container));
    expect(container.querySelector("video")).toBeNull();
    expect(container.textContent).toBe("");
  });

  it("counts a skip only after the video really started, and never as a completion", async () => {
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    fireEvent.click(screen.getByLabelText("Skip"));                                  // skipped before it ever played
    expect(kinds()).not.toContain("video_skip:a");
    await flush(); fireEvent.playing(video(container)); fireEvent.click(screen.getByLabelText("Skip"));
    expect(kinds()).toContain("video_skip:b");
    expect(kinds()).not.toContain("video_complete:b");
  });

  it("advances still images by their own duration (and a video is never advanced by that timer)", async () => {
    const ads = [mk("img", { media_type: "image", media_url: "https://cdn.example/i.webp", duration_seconds: 5 }), mk("vid")];
    const { container } = render(<VideoScreen ads={ads} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    expect(videos(container)).toHaveLength(0);
    tick(4900); expect(videos(container)).toHaveLength(0);
    tick(200); await flush(); expect(video(container).src).toContain("/vid.mp4");
    fireEvent.playing(video(container));
    tick(60000); expect(video(container).src).toContain("/vid.mp4");
  });

  it("starts muted and never forces sound", async () => {
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush(); expect(video(container).muted).toBe(true);
  });

  it("respects reduced motion: no autoplay, shows a play button instead", async () => {
    state.reduced = true;
    const { container } = render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    expect((HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>).mock.calls.length).toBe(0);
    expect(screen.getByLabelText("Tap")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Tap")); await flush();
    expect((HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    void container;
  });

  it("shows a play button when the browser blocks autoplay", async () => {
    (HTMLMediaElement.prototype as unknown as { play: () => Promise<void> }).play = vi.fn(() => Promise.reject(new DOMException("blocked", "NotAllowedError")));
    render(<VideoScreen ads={ads3()} display={display({ mode: "screen" })} loop t={T} />);
    await flush(); await flush();
    expect(screen.getByLabelText("Tap")).toBeTruthy();
  });

  it("renders the advertiser overlay (company, title, CTA link) and honours the show/hide switches", async () => {
    const { rerender } = render(<VideoScreen ads={[mk("a")]} display={display({ mode: "screen" })} loop t={T} />);
    await flush();
    expect(screen.getByText("Co a")).toBeTruthy(); expect(screen.getByText("Ad a")).toBeTruthy();
    const cta = screen.getByText("Go") as HTMLAnchorElement; expect(cta.href).toBe("https://adv.example/"); expect(cta.rel).toContain("sponsored");
    const d = display({ mode: "screen" }); d.screen = { ...d.screen, showTitle: false, showCta: false };
    rerender(<VideoScreen ads={[mk("a")]} display={d} loop t={T} />); await flush();
    expect(screen.queryByText("Ad a")).toBeNull(); expect(screen.queryByText("Go")).toBeNull();
  });
});
