import { describe, expect, it } from "vitest";
import { activeSponsors, SPONSORS } from "@/lib/sponsors";

describe("activeSponsors", () => {
  it("uses the saved IDs to hide removed sponsors", () => {
    expect(activeSponsors(["buildberg"])).toEqual([SPONSORS[1]]);
    expect(activeSponsors([])).toEqual([]);
  });

  it("falls back to defaults when the saved value is invalid", () => {
    expect(activeSponsors(null)).toEqual(SPONSORS);
    expect(activeSponsors(["buildberg", 1])).toEqual(SPONSORS);
  });
});
