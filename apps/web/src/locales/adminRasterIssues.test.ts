import { describe, expect, it } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";

const PARAMS = { width: 300000, height: 200000, maxPixels: 50000000000 };

describe("admin raster issue too_many_pixels", () => {
  it.each<[TestLocale, string, string]>([
    ["es", "300.000 × 200.000", "50.000.000.000"],
    ["en", "300,000 × 200,000", "50,000,000,000"],
  ])("groups the thousands in %s", async (locale, size, max) => {
    const i18n = await createTestI18n(locale);

    const text = i18n.t("admin:raster:issues:too_many_pixels", PARAMS);

    expect(text).toContain(size);
    expect(text).toContain(max);
  });
});
