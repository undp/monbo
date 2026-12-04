import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

describe("next.config", () => {
  it("keeps optimistic routing off: the unprefixed default locale makes one-segment Spanish paths ambiguous with /[locale]", () => {
    expect(nextConfig.experimental?.optimisticRouting).toBe(false);
  });
});
