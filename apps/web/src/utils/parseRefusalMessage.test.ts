import { describe, expect, it } from "vitest";
import { ParseFarmsRequestError } from "@/api/farms";
import esCommon from "@/locales/es/common.json";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import {
  PARSE_REFUSAL_CODES,
  parseRefusalMessage,
} from "./parseRefusalMessage";

const CODES = Object.keys(
  PARSE_REFUSAL_CODES,
) as (keyof typeof PARSE_REFUSAL_CODES)[];
const GENERIC = {
  es: "No se pudieron procesar los datos de las parcelas",
  en: "An error occurred while processing the farms data",
};

const refusal = (code: string, params: Record<string, string | number> = {}) =>
  new ParseFarmsRequestError({
    code,
    message: "English fallback",
    params,
  } as never);

// The names the API sends for the placeholders that read differently in the text.
const API_NAME: Record<string, string> = { longitude: "lng", latitude: "lat" };
// The API sends these as numbers, so the test must too.
const NUMERIC: Record<string, number> = {
  lng: -184.37,
  lat: 10.14,
  max: 7,
  maxHa: 9,
  maxVertices: 8,
  maxKm: 6,
  count: 12,
};

// One distinct value per placeholder of the Spanish text, which every locale shares.
const sampleParams = (code: string) => {
  const text = (esCommon.parseRefusals as Record<string, string>)[code];
  const keys = [...text.matchAll(/{{(\w+)(?:, [^}]+)?}}/g)].map(
    ([, key]) => API_NAME[key] ?? key,
  );
  return Object.fromEntries(
    keys.map((key) => [key, NUMERIC[key] ?? `v-${key}`]),
  );
};

describe.each<TestLocale>(["es", "en"])(
  "parseRefusalMessage in %s",
  (locale) => {
    it.each(CODES)("says %s with every value it was given", async (code) => {
      const { t } = await createTestI18n(locale);
      const params = sampleParams(code);

      const message = parseRefusalMessage(refusal(code, params), t);

      expect(message).not.toContain("parseRefusals");
      expect(message).not.toBe(GENERIC[locale]);
      for (const value of Object.values(params))
        expect(message).toContain(String(value));
    });

    it("gives the generic text for an unknown code", async () => {
      const { t } = await createTestI18n(locale);

      expect(parseRefusalMessage(refusal("brand_new_code"), t)).toBe(
        GENERIC[locale],
      );
    });

    it("gives the generic text for a plain error", async () => {
      const { t } = await createTestI18n(locale);

      expect(parseRefusalMessage(new Error("Error on parse farms"), t)).toBe(
        GENERIC[locale],
      );
    });

    it("does not escape the values it shows", async () => {
      const { t } = await createTestI18n(locale);

      const message = parseRefusalMessage(
        refusal("open_ring", { farmId: "Finca d'Ana" }),
        t,
      );

      expect(message).toContain("Finca d'Ana");
    });
  },
);

describe("parseRefusalMessage texts", () => {
  it("names the farm and the numbers of coordinates out of range", async () => {
    const { t } = await createTestI18n("es");

    const message = parseRefusalMessage(
      refusal("coordinates_out_of_range", {
        farmId: "F-DEMO-02",
        lng: -184.37,
        lat: 10.14,
      }),
      t,
    );

    expect(message).toContain("F-DEMO-02");
    expect(message).toContain("-184.37");
    expect(message).toContain("10.14");
  });

  it("gives the generic text when the translation throws", () => {
    const t = ((key: string) => {
      if (key.startsWith("common:parseRefusals")) throw new TypeError("boom");
      return `generic:${key}`;
    }) as never;

    expect(
      parseRefusalMessage(refusal("open_ring", { farmId: "F01" }), t),
    ).toBe("generic:common:snackbarAlerts:parsingFarmsDataError");
  });

  it("groups the thousands of a limit as the page's language writes them", async () => {
    const es = (await createTestI18n("es")).t;
    const en = (await createTestI18n("en")).t;

    expect(
      parseRefusalMessage(
        refusal("area_over_limit", { farmId: "F08", maxHa: 10000 }),
        es,
      ),
    ).toBe("La parcela F08 supera el máximo de 10.000 ha.");
    expect(
      parseRefusalMessage(
        refusal("too_many_vertices", { farmId: "F08", maxVertices: 50000 }),
        en,
      ),
    ).toBe("The polygon of farm F08 has more than 50,000 vertices.");
    expect(
      parseRefusalMessage(
        refusal("extent_over_limit", { farmId: "F08", maxKm: 1000 }),
        es,
      ),
    ).toBe("La parcela F08 se extiende más de 1.000 km de lado a lado.");
    expect(
      parseRefusalMessage(
        refusal("extent_over_limit", { farmId: "F08", maxKm: 1000 }),
        en,
      ),
    ).toBe("Farm F08 spans more than 1,000 km across.");
    expect(parseRefusalMessage(refusal("too_many_farms", { max: 5000 }), es)).toBe(
      "Puedes subir hasta 5.000 parcelas a la vez. Sube las parcelas en partes.",
    );
  });

  it("says the reported open ring in Spanish", async () => {
    const { t } = await createTestI18n("es");

    expect(
      parseRefusalMessage(refusal("open_ring", { farmId: "OPEN-RING-01" }), t),
    ).toBe(
      "El polígono de la parcela OPEN-RING-01 no está cerrado: la última coordenada debe ser igual a la primera.",
    );
  });

  it("explains the decimal rule of the page's language", async () => {
    const es = (await createTestI18n("es")).t;
    const en = (await createTestI18n("en")).t;

    expect(
      parseRefusalMessage(
        refusal("invalid_area", { farmId: "F02", value: "3.50" }),
        es,
      ),
    ).toMatch(/F02.*3\.50.*decimales se escriben con coma/);
    expect(
      parseRefusalMessage(
        refusal("invalid_area", { farmId: "F02", value: "3,50" }),
        en,
      ),
    ).toMatch(/F02.*3,50.*decimals are written with a point/);
  });

  it("says an out-of-range area in Spanish", async () => {
    const { t } = await createTestI18n("es");

    expect(
      parseRefusalMessage(
        refusal("area_out_of_range", { farmId: "F02", value: "-3" }),
        t,
      ),
    ).toBe(
      "La superficie de la parcela F02 (-3) debe ser un número positivo y finito.",
    );
  });

  it("says an out-of-range production quantity in English", async () => {
    const { t } = await createTestI18n("en");

    expect(
      parseRefusalMessage(
        refusal("production_quantity_out_of_range", {
          farmId: "F02",
          value: "-5",
        }),
        t,
      ),
    ).toBe(
      "The production quantity of farm F02 (-5) must be a positive, finite number.",
    );
  });
});
