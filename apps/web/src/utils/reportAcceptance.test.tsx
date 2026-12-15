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
import acceptanceFields from "@/test/fixtures/acceptanceUploadFields.json";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { ReportDocument } from "./report";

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
const GFW = temporal(GFW_ID, "GFW", "Global Forest Watch");
const TMF = temporal(TMF_ID, "TMF", "Tropical Moist Forest");
const IDEAM = temporal(IDEAM_ID, "IDEAM", "Deforestación IDEAM");

const valuesOf = (layerId: number) =>
  Object.fromEntries(
    analysedIds.map((id) => [
      id,
      deforestation[id as keyof typeof deforestation][
        String(layerId) as "0"
      ],
    ])
  );

// The labels the API gives the built-in Deforestación category.
const DEFORESTATION = makeCategory({
  thresholdPercentage: 0,
  resultLabels: {
    ok: { es: "Sin pérdida detectada", en: "No loss detected" },
    flagged: { es: "Requiere verificación", en: "Requires verification" },
  },
});

const SELECTIONS = {
  A: [GFW, TMF, IDEAM],
  B: [GFW, TMF],
};

const render = async (
  selection: keyof typeof SELECTIONS,
  locale: TestLocale,
  config: {
    uploadFields?: UploadField[];
    attributes?: (id: string) => FarmData["attributes"];
  } = {}
) => {
  const maps = SELECTIONS[selection];
  const t = (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  return pagesText(
    ReportDocument({
      farmsData: analysedIds.map((id) => ({
        ...farmOf(id),
        ...(config.attributes && { attributes: config.attributes(id) }),
      })),
      territorialAnalysisResults: maps.map((map) =>
        makeMapResults(map.id, valuesOf(map.id))
      ),
      mapsData: maps,
      categories: [DEFORESTATION],
      images: [],
      satelliteBackground: false,
      t,
      language: locale,
      countryAlerts,
      run: makeAnalysisRun(),
      uploadFields: config.uploadFields,
    })
  );
};

const titled = (page: string, farmId: string) =>
  new RegExp(`(Polígono|Polygon) ${farmId}( |$)`).test(page);

const sheetOf = (pages: string[], farmId: string) =>
  pages.find(
    (page) =>
      /^(FICHA DEL POLÍGONO|POLYGON SHEET)/.test(page) &&
      titled(page, farmId)
  )!;

// The Deforestación category card: what follows the sheet's results header, so the
// farm's data or another category can't satisfy an assertion.
const deforestationCardOf = (pages: string[], farmId: string) => {
  const sheet = sheetOf(pages, farmId);
  const header = /(categorías? sin observaciones|categor(y|ies) without findings)\s*/.exec(
    sheet
  );
  expect(header, `${farmId} has a results header`).not.toBeNull();
  return sheet.slice(header!.index + header![0].length);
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
    ["F05", "SIN PÉRDIDA DETECTADA"],
    ["F06", "SIN PÉRDIDA DETECTADA"],
    ["F07", "SIN DATO"],
    ["F08", "REQUIERE VERIFICACIÓN"],
    ["F09", "SIN DATO"],
  ])("%s reads %s", (farmId, chip) => {
    expect(deforestationCardOf(pages, farmId)).toMatch(
      new RegExp(`^Deforestación ${chip}`)
    );
  });

  it("F07 reads GFW and TMF as not assessable at 30 m", () => {
    const card = deforestationCardOf(pages, "F07");
    expect(card.match(/NO EVALUABLE A 30 M/g)).toHaveLength(2);
    expect(card).toMatch(/Global Forest Watch[^]*NO EVALUABLE A 30 M/);
    expect(card).toMatch(/Tropical Moist Forest[^]*NO EVALUABLE A 30 M/);
  });

  it("F05 and F06 read IDEAM as no data", () => {
    for (const farmId of ["F05", "F06"]) {
      expect(deforestationCardOf(pages, farmId)).toMatch(/IDEAM[^]*Sin dato/i);
    }
  });

  it("F07 reads IDEAM as no data", () => {
    expect(deforestationCardOf(pages, "F07")).toMatch(/IDEAM[^]*Sin dato/i);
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
  ])("%s reads %s", (farmId, chip) => {
    expect(deforestationCardOf(pages, farmId)).toMatch(
      new RegExp(`^Deforestación ${chip}`)
    );
  });

  it("F07 names GFW and TMF as not assessable at 30 m", () => {
    expect(
      deforestationCardOf(pages, "F07").match(/NO EVALUABLE A 30 M/g)
    ).toHaveLength(2);
  });

  it("no page has a plot verdict", () => {
    expect(pages.join("\n")).not.toContain("Veredicto de la parcela");
  });
});

const COUNTRY_ALERTS: [string, string][] = [
  ["F01", "Fuera del país declarado (detectado: EC)"],
  ["F02", "Fuera del país declarado (detectado: EC)"],
  ["F03", "Fuera del país declarado (detectado: EC)"],
  ["F05", "Fuera del país declarado (detectado: CR)"],
  ["F06", "Fuera del país declarado (detectado: CR)"],
  ["F07", "Fuera del país declarado (detectado: CR)"],
  ["F08", "Cruza la frontera (CO, EC)"],
  ["F09", "Fuera del país declarado (detectado: PE)"],
];

describe.each(["A", "B"] as const)(
  "what every sheet says besides the Deforestación chip (layers %s)",
  (selection) => {
    let pages: string[];
    beforeEach(async () => {
      pages = await render(selection, "es");
    });

    it.each(COUNTRY_ALERTS)("%s carries the alert: %s", (farmId, alert) => {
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

    it("leaves F10 out of every page", () => {
      expect(pages.some((page) => page.includes("F10"))).toBe(false);
    });

    it("states the period of GFW and TMF, which end before the production", () => {
      for (const farmId of analysedIds) {
        const sheet = sheetOf(pages, farmId);
        expect(sheet, farmId).toContain(
          "Global Forest Watch (GFW 2021–2023) 2021–2023"
        );
        expect(sheet, farmId).toContain(
          "Tropical Moist Forest (TMF 2021–2023) 2021–2023"
        );
        expect(sheet.match(/Cobertura incompleta/g), farmId).toHaveLength(1);
        expect(sheet, farmId).toContain(
          "hasta el 31 dic 2023, 13 meses antes del fin de la producción (15 ene 2025)"
        );
        if (selection === "A")
          expect(sheet, farmId).toContain("Cobertura no informada por la fuente en IDEAM");
      }
    });

    it("does not report a period for IDEAM", () => {
      const sheet = sheetOf(pages, "F01");
      if (selection === "A")
        expect(sheet).toContain(
          "(IDEAM) Período de cobertura: no informado por la fuente"
        );
      else expect(sheet).not.toContain("IDEAM");
    });

    it("names the analysis on every page and the Monbo version on the cover", () => {
      const { id } = makeAnalysisRun();
      expect(pages[0]).toContain(`ID DE ANÁLISIS ${id}`);
      for (const page of pages.slice(1))
        expect(page).toContain(`ID de análisis: ${id}`);
      expect(pages[0]).toContain("VERSIÓN DE MONBO 2.1.0");
    });
  }
);

describe("the report in English", () => {
  it("reads F07 as not assessable and F09 as outside the declared country", async () => {
    const pages = await render("B", "en");
    expect(deforestationCardOf(pages, "F07")).toMatch(
      /^Deforestation NOT ASSESSABLE/
    );
    expect(pages.join("\n")).not.toContain("Plot verdict");
    expect(sheetOf(pages, "F09")).toContain(
      "Outside the declared country (detected: PE)"
    );
  });
});

describe("the report of the ten regression farms, under Colombia's acceptance upload fields", () => {
  const uploadFields = acceptanceFields as UploadField[];
  const attributes = (id: string) => ({ cert_rfa: `RFA-${id}` });
  let pages: string[];
  let defaultPages: string[];
  beforeEach(async () => {
    pages = await render("A", "es", { uploadFields, attributes });
    defaultPages = await render("A", "es");
  });

  it("is a configuration with a required RFA field in the report and no region", () => {
    const field = (id: string) => uploadFields.find((f) => f.id === id)!;
    expect(field("cert_rfa")).toMatchObject({
      kind: "custom",
      enabled: true,
      required: true,
      inReport: true,
    });
    expect(field("region").enabled).toBe(false);
  });

  it("keeps every farm's Deforestación card", () => {
    for (const farmId of analysedIds)
      expect(deforestationCardOf(pages, farmId), farmId).toBe(
        deforestationCardOf(defaultPages, farmId)
      );
  });

  it.each(COUNTRY_ALERTS)("%s keeps its alert: %s", (farmId, alert) => {
    expect(sheetOf(pages, farmId)).toContain(alert);
  });

  it("keeps F04 without a country alert", () => {
    const sheet = sheetOf(pages, "F04");
    expect(sheet).not.toContain("Fuera del país declarado");
    expect(sheet).not.toContain("Cruza la frontera");
  });

  it("keeps F04's declared and F05's assumed 4 ha", () => {
    expect(sheetOf(pages, "F04")).toContain("Superficie total 4 ha");
    expect(sheetOf(pages, "F04")).not.toContain("Área supuesta");
    expect(sheetOf(pages, "F05")).toContain("Superficie total 4 ha");
    expect(sheetOf(pages, "F05")).toContain("Área supuesta: 4 ha, no declarada");
  });

  it("prints Certificación RFA with its value on every sheet", () => {
    for (const farmId of analysedIds)
      expect(sheetOf(pages, farmId), farmId).toContain(
        `Certificación RFA RFA-${farmId}`
      );
  });

  it("prints no region, although the farms carry one", () => {
    const text = pages.join("\n");
    expect(text).not.toContain("Alajuela");
    expect(text).not.toContain("País / Región");
    expect(defaultPages.join("\n")).toContain("Alajuela");
    expect(defaultPages.join("\n")).toContain("País / Región");
  });

  it("leaves F10 out of every page", () => {
    expect(pages.some((page) => page.includes("F10"))).toBe(false);
  });
});

const summaryRowOf = (summary: string, farmId: string) =>
  summary.match(new RegExp(`${farmId} [^]*?(?= F\\d\\d |ID de análisis|$)`))?.[0];

describe.each(["A", "B"] as const)(
  "the summary of the ten regression farms (layers %s)",
  (selection) => {
    let summary: string;
    beforeEach(async () => {
      summary = (await render(selection, "es"))[1];
    });

    it("is page 2 and counts the nine analysed farms", () => {
      expect(summary).toMatch(/^RESUMEN Resumen del análisis/);
      expect(summary).toContain("9 Polígonos analizados");
      expect(summary).toContain("4 Con observaciones");
      expect(summary).toContain("3 Sin observaciones");
      expect(summary).toContain("2 Sin dato o no evaluables");
    });

    it("leaves F10 out", () => {
      expect(summary).not.toContain("F10");
    });

    it.each([
      ["F01", "REQUIERE VERIFICACIÓN"],
      ["F02", "REQUIERE VERIFICACIÓN"],
      ["F04", "REQUIERE VERIFICACIÓN"],
      ["F08", "REQUIERE VERIFICACIÓN"],
      ["F03", "SIN PÉRDIDA DETECTADA"],
      ["F05", "SIN PÉRDIDA DETECTADA"],
      ["F06", "SIN PÉRDIDA DETECTADA"],
      ["F09", "SIN DATO"],
    ])("the row of %s reads %s", (farmId, chip) => {
      expect(summaryRowOf(summary, farmId)).toContain(chip);
    });

    it(`the row of F07 reads ${selection === "A" ? "SIN DATO" : "NO EVALUABLE"}`, () => {
      expect(summaryRowOf(summary, "F07")).toContain(
        selection === "A" ? "SIN DATO" : "NO EVALUABLE"
      );
    });
  }
);
