import { describe, expect, it } from "vitest";
import { undpLogoPath } from "./brand";

describe("UNDP's logo by language", () => {
  it("is the English logo for English", () => {
    expect(undpLogoPath("en")).toBe("/images/undp-logo-en.png");
  });

  it("is the Spanish logo for Spanish and for any other language", () => {
    expect(undpLogoPath("es")).toBe("/images/pnud-logo-es.png");
    expect(undpLogoPath("fr")).toBe("/images/pnud-logo-es.png");
  });
});
