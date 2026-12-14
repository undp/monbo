import { describe, expect, it } from "vitest";
import { ENTRANCE_DELAYS, ENTRANCE_SECONDS, entrance } from "./entrance";

describe("entrance", () => {
  it("never hides the element in its base style", () => {
    expect(entrance(0)).not.toHaveProperty("opacity");
  });

  it("ends every card and arrow within 400 ms", () => {
    const last = Math.max(...ENTRANCE_DELAYS.cards, ...ENTRANCE_DELAYS.arrows);
    expect(last + ENTRANCE_SECONDS).toBeLessThan(0.4);
  });
});
