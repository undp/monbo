import { describe, expect, it } from "vitest";
import { createInstance } from "i18next";
import initTranslations from "@/utils/i18n";

const resources = {
  es: { common: { greeting: "Hola", dated: "Fecha: {{date}}" } },
  en: { common: { greeting: "Hello", dated: "Date: {{date}}" } },
};

describe("initTranslations", () => {
  it("falls back to Spanish for an unsupported language", async () => {
    const { t } = await initTranslations(
      "fr",
      ["common"],
      createInstance(),
      resources
    );

    expect(t("greeting")).toBe("Hola");
  });

  it("does not escape a slash in an interpolated value", async () => {
    const { t } = await initTranslations(
      "es",
      ["common"],
      createInstance(),
      resources
    );

    expect(t("dated", { date: "17/12/2025" })).toBe("Fecha: 17/12/2025");
  });
});
