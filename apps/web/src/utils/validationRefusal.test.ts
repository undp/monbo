import { describe, expect, it } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import {
  ValidatePolygonsRequestError,
  VALIDATION_REFUSAL_CODES,
  isValidationRefusal,
  validationRefusalMessage,
} from "./validationRefusal";

const GENERIC = {
  es: "No se pudo hacer el análisis",
  en: "An error occurred while performing the analysis",
};
const OVERLAPS = {
  es: "Hay demasiadas parcelas encimadas en un mismo lugar. Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.",
  en: "Too many farms are stacked on the same place. Check for repeated farms, or whether you uploaded the same file several times.",
};

const refusal = (code: string) =>
  new ValidatePolygonsRequestError({
    code,
    message: "English fallback",
    params: { max: 5 },
  } as never);

describe.each<TestLocale>(["es", "en"])(
  "validationRefusalMessage in %s",
  (locale) => {
    it("says too_many_overlaps in the page's language", async () => {
      const { t } = await createTestI18n(locale);

      expect(validationRefusalMessage(refusal("too_many_overlaps"), t)).toBe(
        OVERLAPS[locale],
      );
    });

    it("has a text for every code the API can answer", async () => {
      const { t } = await createTestI18n(locale);

      for (const code of Object.keys(VALIDATION_REFUSAL_CODES)) {
        const message = validationRefusalMessage(refusal(code), t);
        expect(message).not.toContain("validationRefusals");
        expect(message).not.toBe(GENERIC[locale]);
      }
    });

    it("gives the generic text for an unknown code", async () => {
      const { t } = await createTestI18n(locale);

      expect(validationRefusalMessage(refusal("brand_new_code"), t)).toBe(
        GENERIC[locale],
      );
    });

    it("gives the generic text for a plain error", async () => {
      const { t } = await createTestI18n(locale);

      expect(
        validationRefusalMessage(new Error("Error validating polygons"), t),
      ).toBe(GENERIC[locale]);
    });
  },
);

describe("isValidationRefusal", () => {
  it("accepts a coded refusal and rejects anything else", () => {
    expect(
      isValidationRefusal({ code: "x", message: "m", params: {} }),
    ).toBe(true);
    expect(isValidationRefusal("a reason as text")).toBe(false);
    expect(isValidationRefusal(null)).toBe(false);
    expect(isValidationRefusal({ code: "x", message: "m", params: null })).toBe(
      false,
    );
  });
});
