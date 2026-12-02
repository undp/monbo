import { beforeEach, describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import {
  makeAnalysisRun,
  makeCategory,
  makeFarm,
  makeMap,
  makeMapResults,
  makePolygonFarm,
  makeRuntimeConfig,
} from "@/test/factories";
import { pagesText } from "@/test/pdfTree";
import regression from "@/test/fixtures/regressionResults.json";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { FarmData } from "@/interfaces/Farm";
import { ReportDocument } from "./report";
import type { ReportExcludedFarm } from "./analysisExclusions";

// The ten regression farms (apps/api/tests/regression/regression_farms.xlsx),
// declared in Colombia, rendered through the whole report. The expected text is the
// reconciled table of the eudr-acceptance-cases change; the numbers come from the
// API suite's expected results, which the API tests keep equal to this fixture.

const PRODUCTION_DATE = "2025-01-15";
const GFW_ID = 0;
const TMF_ID = 1;
const IDEAM_ID = 3;

const { farms, deforestation, validation } = regression;
const countryAlerts = validation.countryAlerts as CountryAlert[];
const farmIds = Object.keys(farms);
const analysedIds = farmIds.filter((id) => id !== "F10");
const geometryError = validation.inconsistencies.find(
  (inconsistency) => inconsistency.type === "invalid_geometry"
)!;

const farmOf = (id: string): FarmData => {
  const { type, area_m2: area } = farms[id as keyof typeof farms];
  const overrides: Partial<FarmData> = {
    id,
    country: "CO",
    productionPeriod: { start: PRODUCTION_DATE, end: PRODUCTION_DATE },
  };
  const farm =
    type === "point" ? makeFarm(overrides) : makePolygonFarm(overrides);
  return {
    ...farm,
    polygon: { ...farm.polygon, area, areaEstimated: id === "F05" },
  } as FarmData;
};

const excludedFarms: ReportExcludedFarm[] = [
  {
    farmId: "F10",
    producer: "",
    reason: {
      kind: "geometry",
      inconsistency: {
        type: "invalid_geometry",
        farmIds: ["F10"],
        data: { reason: geometryError.reason as string },
      },
    },
  },
];

const temporal = (id: number, alias: string, name: string) =>
  makeMap({
    id,
    name,
    alias,
    availableCountriesCodes: ["CO"],
    country: "CO",
    periodStart: id === IDEAM_ID ? null : "2021-01-01",
    periodEnd: id === IDEAM_ID ? null : "2023-12-31",
  });
const GFW = temporal(GFW_ID, "GFW 2020-2023", "Global Forest Watch");
const TMF = temporal(TMF_ID, "TMF 2020-2023", "Tropical Moist Forest");
const IDEAM = temporal(IDEAM_ID, "IDEAM 2020-2023", "Deforestación IDEAM");

const valuesOf = (layerId: number) =>
  Object.fromEntries(
    analysedIds.map((id) => [
      id,
      deforestation[id as keyof typeof deforestation][
        String(layerId) as "0"
      ],
    ])
  );

const SELECTIONS = {
  A: [GFW, TMF, IDEAM],
  B: [GFW, TMF],
};

const render = async (selection: keyof typeof SELECTIONS, locale: TestLocale) => {
  const maps = SELECTIONS[selection];
  const t = (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  return pagesText(
    ReportDocument({
      farmsData: analysedIds.map(farmOf),
      territorialAnalysisResults: maps.map((map) =>
        makeMapResults(map.id, valuesOf(map.id))
      ),
      mapsData: maps,
      categories: [makeCategory({ thresholdPercentage: 0 })],
      images: [],
      satelliteBackground: false,
      t,
      language: locale,
      excludedFarms,
      countryAlerts,
      run: makeAnalysisRun(),
    })
  );
};

const sheetOf = (pages: string[], farmId: string) =>
  pages.find(
    (page) =>
      /^(FICHA DEL POLÍGONO|POLYGON SHEET)/.test(page) &&
      page.includes(`n°${farmId}`)
  )!;

// What follows the "Veredicto de la parcela" heading: the chip and the sentence,
// so a layer row or a category chip can't satisfy an assertion.
const verdictOf = (pages: string[], farmId: string) => {
  const sheet = sheetOf(pages, farmId);
  const start = sheet.indexOf("Veredicto de la parcela");
  expect(start, `${farmId} has a verdict block`).toBeGreaterThanOrEqual(0);
  return sheet.slice(start);
};

beforeEach(() => {
  setRuntimeConfig(
    makeRuntimeConfig({
      deforestationThresholdPercentage: 0,
      monboVersion: "2.1.0",
    })
  );
});

describe("the report of the ten regression farms, with GFW, TMF and IDEAM", () => {
  let pages: string[];
  beforeEach(async () => {
    pages = await render("A", "es");
  });

  it.each([
    ["F01", "REQUIERE VERIFICACIÓN"],
    ["F02", "REQUIERE VERIFICACIÓN"],
    ["F03", "SIN PÉRDIDA DETECTADA"],
    ["F04", "REQUIERE VERIFICACIÓN"],
    ["F05", "SIN DATO"],
    ["F06", "SIN DATO"],
    ["F07", "SIN DATO"],
    ["F08", "REQUIERE VERIFICACIÓN"],
    ["F09", "SIN DATO"],
  ])("%s reads %s", (farmId, verdict) => {
    expect(verdictOf(pages, farmId)).toMatch(
      new RegExp(`^Veredicto de la parcela ${verdict}`)
    );
  });

  it("F07 says IDEAM could not be computed and GFW and TMF are not assessable", () => {
    const verdict = verdictOf(pages, "F07");
    expect(verdict).toContain("No se pudo calcular en IDEAM");
    expect(verdict).toContain("No evaluable a 30 m en GFW, TMF.");
  });
});

describe("the report of the ten regression farms, with GFW and TMF only", () => {
  let pages: string[];
  beforeEach(async () => {
    pages = await render("B", "es");
  });

  it.each([
    ["F01", "REQUIERE VERIFICACIÓN"],
    ["F02", "REQUIERE VERIFICACIÓN"],
    ["F03", "SIN PÉRDIDA DETECTADA"],
    ["F04", "REQUIERE VERIFICACIÓN"],
    ["F05", "SIN PÉRDIDA DETECTADA"],
    ["F06", "SIN PÉRDIDA DETECTADA"],
    ["F07", "NO EVALUABLE"],
    ["F08", "REQUIERE VERIFICACIÓN"],
    ["F09", "SIN DATO"],
  ])("%s reads %s", (farmId, verdict) => {
    expect(verdictOf(pages, farmId)).toMatch(
      new RegExp(`^Veredicto de la parcela ${verdict}`)
    );
  });

  it("F07 names GFW and TMF as not assessable at 30 m", () => {
    expect(verdictOf(pages, "F07")).toMatch(
      /^Veredicto de la parcela NO EVALUABLE No evaluable a 30 m en GFW, TMF\./
    );
  });
});

describe.each(["A", "B"] as const)(
  "what every sheet says besides the verdict (layers %s)",
  (selection) => {
    let pages: string[];
    beforeEach(async () => {
      pages = await render(selection, "es");
    });

    it.each([
      ["F01", "Fuera del país declarado (detectado: EC)"],
      ["F02", "Fuera del país declarado (detectado: EC)"],
      ["F03", "Fuera del país declarado (detectado: EC)"],
      ["F05", "Fuera del país declarado (detectado: CR)"],
      ["F06", "Fuera del país declarado (detectado: CR)"],
      ["F07", "Fuera del país declarado (detectado: CR)"],
      ["F08", "Cruza la frontera (CO, EC)"],
      ["F09", "Fuera del país declarado (detectado: PE)"],
    ])("%s carries the alert: %s", (farmId, alert) => {
      expect(sheetOf(pages, farmId)).toContain(alert);
    });

    it("F04 has no country alert", () => {
      const sheet = sheetOf(pages, "F04");
      expect(sheet).not.toContain("Fuera del país declarado");
      expect(sheet).not.toContain("Cruza la frontera");
    });

    it("F05 assumes its 4 ha and F04 declares them", () => {
      expect(sheetOf(pages, "F05")).toContain("Superficie total 4 ha");
      expect(sheetOf(pages, "F05")).toContain("Área supuesta: 4 ha, no declarada");
      expect(sheetOf(pages, "F04")).toContain("Superficie total 4 ha");
      expect(sheetOf(pages, "F04")).not.toContain("Área supuesta");
    });

    it("leaves F10 out of the sheets and lists it with its reason", () => {
      expect(pages.some((page) => page.includes("n°F10"))).toBe(false);
      expect(pages[1]).toContain("Polígonos excluidos del análisis");
      expect(pages[1]).toMatch(/F10\s*N\/D\s*El polígono se cruza consigo mismo/);
    });

    it("states the period of GFW and TMF, which end before the production", () => {
      for (const farmId of analysedIds) {
        const sheet = sheetOf(pages, farmId);
        expect(sheet, farmId).toContain(
          "Global Forest Watch (GFW 2020-2023) 2021–2023"
        );
        expect(sheet, farmId).toContain(
          "Tropical Moist Forest (TMF 2020-2023) 2021–2023"
        );
        expect(sheet, farmId).toContain(
          "la capa cubre hasta el 31-12-2023, 13 meses antes del fin de la producción (15-01-2025)"
        );
      }
    });

    it("does not report a period for IDEAM", () => {
      const sheet = sheetOf(pages, "F01");
      if (selection === "A")
        expect(sheet).toContain(
          "(IDEAM 2020-2023) Período de cobertura: no informado por la fuente"
        );
      else expect(sheet).not.toContain("IDEAM");
    });

    it("names the analysis on every page and the Monbo version on the cover", () => {
      for (const page of pages)
        expect(page).toContain(`ID del análisis: ${makeAnalysisRun().id}`);
      expect(pages[0]).toContain("Versión de Monbo : 2.1.0");
    });
  }
);

describe("the report in English", () => {
  it("reads F07 as not assessable and F09 as outside the declared country", async () => {
    const pages = await render("B", "en");
    const verdict = sheetOf(pages, "F07").slice(
      sheetOf(pages, "F07").indexOf("Plot verdict")
    );
    expect(verdict).toMatch(
      /^Plot verdict NOT ASSESSABLE Not assessable at 30 m in GFW, TMF\./
    );
    expect(sheetOf(pages, "F09")).toContain(
      "Outside the declared country (detected: PE)"
    );
  });
});
