import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BottomNav from "@/components/BottomNav";

vi.mock("next/navigation", () => ({ usePathname: () => "/ar/tools/" }));
vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props} />,
}));
vi.mock("@/lib/palette", () => ({ openPalette: vi.fn() }));
afterEach(cleanup);

const labels = {
  label: "Navigation",
  home: "Home",
  tools: "Tools",
  platform: "About",
  favourites: "Favourites",
  more: "More",
  library: "Library",
  settings: "Settings",
  sponsors: "Sponsors",
  start: "Start",
  contact: "Contact",
  privacy: "Privacy",
  terms: "Terms",
  search: "Search",
};

describe("BottomNav", () => {
  it("provides the five primary destinations and marks the current page", () => {
    render(<BottomNav locale="ar" t={labels} />);
    expect(screen.getByRole("navigation", { name: "Navigation" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tools" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/ar/");
    expect(screen.getByRole("button", { name: "More" })).toBeTruthy();
  });

  it("opens a dismissible More menu with library and settings", () => {
    render(<BottomNav locale="ar" t={labels} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menuitem", { name: "Library" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Settings" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
