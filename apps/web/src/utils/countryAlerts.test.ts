import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { countryAlertNote, countryAlertOf, countryAlertText } from "./countryAlerts";

const OUTSIDE: CountryAlert = {
  type: "outside_declared_country",
  farmId: "F09",
  declaredCountry: "CO",
  detectedCountry: "PE",
};

const OUTSIDE_NONE: CountryAlert = { ...OUTSIDE, detectedCountry: null };

const CROSSES: CountryAlert = {
  type: "crosses_border",
  farmId: "F08",
  declaredCountry: "CO",
  otherCountries: ["EC", "PE"],
};

const tOf = async (locale: TestLocale) =>
  (await createTestI18n(locale)).t as TFunction<"translation", undefined>;

describe("countryAlertText", () => {
  it("names the detected country of a farm outside its declared one", async () => {
    expect(countryAlertText(OUTSIDE, await tOf("es"))).toBe(
      "Fuera del país declarado (detectado: PE)"
    );
    expect(countryAlertText(OUTSIDE, await tOf("en"))).toBe(
      "Outside the declared country (detected: PE)"
    );
  });

  it("says no country when the farm is in none", async () => {
    expect(countryAlertText(OUTSIDE_NONE, await tOf("es"))).toBe(
      "Fuera del país declarado (ningún país)"
    );
    expect(countryAlertText(OUTSIDE_NONE, await tOf("en"))).toBe(
      "Outside the declared country (no country)"
    );
  });

  it("lists the declared country first, then the others", async () => {
    expect(countryAlertText(CROSSES, await tOf("es"))).toBe(
      "Cruza la frontera (CO, EC, PE)"
    );
    expect(countryAlertText(CROSSES, await tOf("en"))).toBe(
      "Crosses the border (CO, EC, PE)"
    );
  });
});

describe("countryAlertNote", () => {
  it("says the borders are approximate", async () => {
    expect(countryAlertNote(await tOf("es"))).toBe(
      "Límite aproximado (Natural Earth 1:50m)"
    );
    expect(countryAlertNote(await tOf("en"))).toBe(
      "Approximate border (Natural Earth 1:50m)"
    );
  });
});

describe("countryAlertOf", () => {
  it("finds the farm's alert", () => {
    expect(countryAlertOf([OUTSIDE, CROSSES], "F08")).toBe(CROSSES);
  });

  it("is null for a farm without one", () => {
    expect(countryAlertOf([OUTSIDE], "F01")).toBeNull();
    expect(countryAlertOf([], "F01")).toBeNull();
  });
});
