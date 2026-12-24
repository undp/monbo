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
  makeRuntimeConfig,
} from "@/test/factories";
import { findAll, pagesText, pdfTree, textOf } from "@/test/pdfTree";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { FarmData } from "@/interfaces/Farm";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type {
  CustomUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import { ReportDocument } from "./report";

const DEFAULTS = defaultFields as UploadField[];
const CATEGORIES = [makeCategory({ thresholdPercentage: 2 })];
const MAPS = [makeMap({ id: 1, name: "Global Forest Watch", alias: "GFW" })];
const RUN = makeAnalysisRun();
const URL = "https://example.org/permits/42";

const custom = (
  id: string,
  type: CustomUploadField["type"],
  overrides: Partial<CustomUploadField> = {}
): CustomUploadField => ({
  kind: "custom",
  id,
  type,
  label: { es: `Campo ${id}`, en: `Field ${id}` },
  enabled: true,
  required: false,
  inReport: true,
  eudr: false,
  example: null,
  ...overrides,
});

const withBuiltin = (id: string, changes: Partial<UploadField>) =>
  DEFAULTS.map((field) =>
    field.id === id ? ({ ...field, ...changes } as UploadField) : field
  );

const F01 = makeFarm({
  id: "F01",
  association: "Cooperativa del Sur",
  region: "Alajuela",
  documents: [{ name: "Permiso", url: "https://example.org/doc" }],
});
const F02 = makeFarm({ id: "F02" });

const renderReport = async ({
  locale = "es",
  farms = [F01, F02],
  uploadFields,
  showLinks = true,
  maps = MAPS,
}: {
  locale?: TestLocale;
  maps?: MapData[];
  farms?: FarmData[];
  uploadFields?: UploadField[] | null;
  showLinks?: boolean;
} = {}) => {
  const t = (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  return ReportDocument({
    farmsData: farms,
    territorialAnalysisResults: [
      makeMapResults(
        1,
        Object.fromEntries(farms.map(({ id }) => [id, 0.01]))
      ),
    ],
    mapsData: maps,
    categories: CATEGORIES,
    images: [],
    satelliteBackground: false,
    t,
    language: locale,
    showLinks,
    run: RUN,
    uploadFields,
  });
};

const titled = (page: string, farmId: string) =>
  new RegExp(`(Polígono|Polygon) ${farmId}( |$)`).test(page);

const sheetOf = (pages: string[], farmId: string) =>
  pages.find((page) => titled(page, farmId)) ?? "";

beforeEach(() => {
  setRuntimeConfig(
    makeRuntimeConfig({
      deforestationThresholdPercentage: 2,
      overlapThresholdPercentage: 1,
    })
  );
});

describe("a report without custom fields", () => {
  it.each<TestLocale>(["es", "en"])(
    "is today's report with no fields, null or the default fields in %s",
    async (locale) => {
      const today = pagesText(await renderReport({ locale }));
      expect(pagesText(await renderReport({ locale, uploadFields: null }))).toEqual(
        today
      );
      expect(
        pagesText(await renderReport({ locale, uploadFields: DEFAULTS }))
      ).toEqual(today);
    }
  );

  it("reads ASSOCIATION on the English cover, never COOPERATIVE", async () => {
    const [cover] = pagesText(
      await renderReport({ locale: "en", uploadFields: DEFAULTS })
    );
    expect(cover).toContain("ASSOCIATION Cooperativa del Sur");
    expect(cover).not.toContain("COOPERATIVE");
  });
});

describe("the farm sheet's custom fields", () => {
  const fields = (...extra: CustomUploadField[]) => [...DEFAULTS, ...extra];
  const sheet = async (
    attributes: Record<string, string | number>,
    uploadFields: UploadField[],
    options: { locale?: TestLocale; showLinks?: boolean } = {}
  ) =>
    renderReport({
      ...options,
      farms: [makeFarm({ id: "F01", attributes }), F02],
      uploadFields,
    });

  it("prints a value after the total area, only on its farm's sheet", async () => {
    const pages = pagesText(
      await sheet({ code: "ABC-1" }, fields(custom("code", "text")))
    );
    expect(sheetOf(pages, "F01")).toMatch(/Superficie total .*Campo code ABC-1/);
    expect(sheetOf(pages, "F02")).not.toContain("Campo code");
  });

  it("hides a field that is not in the report", async () => {
    const pages = pagesText(
      await sheet(
        { code: "ABC-1" },
        fields(custom("code", "text", { inReport: false }))
      )
    );
    expect(pages.join(" ")).not.toContain("ABC-1");
  });

  it("prints a number, a date and a text by their type", async () => {
    const uploadFields = fields(
      custom("n", "number"),
      custom("d", "date"),
      custom("t", "text")
    );
    const attributes = { n: 1234.5, d: "2024-03-15", t: "Hola" };
    const es = sheetOf(pagesText(await sheet(attributes, uploadFields)), "F01");
    expect(es).toContain("Campo n 1.234,5");
    expect(es).toContain("Campo d 15 mar 2024");
    expect(es).toContain("Campo t Hola");
    const en = sheetOf(
      pagesText(await sheet(attributes, uploadFields, { locale: "en" })),
      "F01"
    );
    expect(en).toContain("Field n 1,234.5");
    expect(en).toContain("Field d 15 Mar 2024");
  });

  it("prints a link as a Link to its URL, or as text without links", async () => {
    const uploadFields = fields(custom("l", "link"));
    const linked = findAll(
      pdfTree(await sheet({ l: URL }, uploadFields)),
      "LINK"
    ).filter(({ props }) => props.src === URL);
    expect(linked.length).toBeGreaterThan(0);

    const plain = await sheet({ l: URL }, uploadFields, { showLinks: false });
    expect(
      findAll(pdfTree(plain), "LINK").filter(({ props }) => props.src === URL)
    ).toHaveLength(0);
    expect(sheetOf(pagesText(plain), "F01").replace(/ /g, "")).toContain(URL);
  });

  it("prints a long link in lines of 20 characters or less that give the URL", async () => {
    const long =
      "https://drive.google.com/drive/folders/1_4Y_tGth6FSJl32VlAeq8kX5lhP1GUlf";
    const linked = findAll(
      pdfTree(await sheet({ l: long }, fields(custom("l", "link")))),
      "LINK"
    ).filter(({ props }) => props.src === long);
    const lines = linked.map(({ children }) => textOf(children));
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe(long);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(20);
  });

  it("never prints a custom field on the cover", async () => {
    const [cover] = pagesText(
      await sheet({ code: "ABC-1" }, fields(custom("code", "text")))
    );
    expect(cover).not.toContain("ABC-1");
    expect(cover).not.toContain("Campo code");
  });
});

describe("the farm sheet's builtin fields", () => {
  it("prints only the country when the region is not in the report", async () => {
    const sheet = sheetOf(
      pagesText(
        await renderReport({
          uploadFields: withBuiltin("region", { inReport: false }),
        })
      ),
      "F01"
    );
    expect(sheet).toContain("País Costa Rica");
    expect(sheet).not.toContain("País / Región");
    expect(sheet).not.toContain("Alajuela");
  });

  it("prints the country's own region label", async () => {
    const uploadFields = withBuiltin("region", {
      label: { es: "Departamento", en: "Department" },
    });
    expect(
      sheetOf(pagesText(await renderReport({ uploadFields })), "F01")
    ).toContain("País / Departamento");
    expect(
      sheetOf(
        pagesText(await renderReport({ uploadFields, locale: "en" })),
        "F01"
      )
    ).toContain("Country / Department");
  });

  it("has no documentation card for a farm without documents, only for one with them", async () => {
    const farms = [
      makeFarm({
        id: "F03",
        documents: [
          { name: "Permiso", url: "https://example.org/a" },
          { name: "Escritura", url: "https://example.org/b" },
        ],
      }),
      F02,
    ];
    const es = pagesText(await renderReport({ farms }));
    const withDocuments = sheetOf(es, "F03");
    expect(withDocuments).toContain("Documentación");
    expect(withDocuments).toContain("Permiso");
    expect(withDocuments).toContain("Escritura");
    expect(sheetOf(es, "F02")).not.toContain("Documentación");
    expect(sheetOf(es, "F02")).not.toContain("No disponible");

    const en = pagesText(await renderReport({ farms, locale: "en" }));
    expect(sheetOf(en, "F03")).toContain("Documentation");
    expect(sheetOf(en, "F02")).not.toContain("Documentation");
    expect(sheetOf(en, "F02")).not.toContain("Not available");
  });

  it("keeps the documentation card when stored flags say documents are out of the report", async () => {
    const pages = pagesText(
      await renderReport({
        uploadFields: withBuiltin("documents", {
          enabled: false,
          inReport: false,
        }),
      })
    );
    expect(sheetOf(pages, "F01")).toContain("Documentación");
  });

  it("leaves the association out of the cover when it is not in the report", async () => {
    const [cover] = pagesText(
      await renderReport({
        uploadFields: withBuiltin("association", { inReport: false }),
      })
    );
    expect(cover).not.toContain("Cooperativa del Sur");
    expect(cover).not.toContain("ASOCIACIÓN");
  });
});

describe("the farm sheet's production fields", () => {
  const BLANK = makeFarm({
    id: "F01",
    cropType: null,
    production: null,
    productionQuantityUnit: null,
    productionPeriod: null,
  });
  const out = (...ids: string[]) =>
    DEFAULTS.map((field) =>
      ids.includes(field.id) ? ({ ...field, inReport: false } as UploadField) : field
    );
  const sheet = async (
    farm: FarmData,
    uploadFields?: UploadField[],
    maps?: MapData[]
  ) =>
    sheetOf(
      pagesText(await renderReport({ farms: [farm, F02], uploadFields, maps })),
      farm.id
    );
  const covered = [makeMap({ id: 1, alias: "GFW", periodEnd: "2023-12-31" })];
  const produced = makeFarm({
    id: "F01",
    productionPeriod: { start: "2023-06-01", end: "2025-06-15" },
  });

  it("has no crop or production cell when they are out of the report", async () => {
    const text = await sheet(F01, out("cropType", "production"));
    expect(text).not.toContain("Tipo de cultivo");
    expect(text).not.toContain("Producción");
    expect(text).toContain("Fecha de producción");
  });

  it("prints N/D for a farm without crop type and production", async () => {
    const text = await sheet({ ...BLANK, productionPeriod: F02.productionPeriod }, DEFAULTS);
    expect(text).toMatch(/Tipo de cultivo\s*N\/D/);
    expect(text).toMatch(/Producción\s*N\/D/);
  });

  it("prints N/D for a farm without a production period", async () => {
    expect(await sheet(BLANK, DEFAULTS)).toMatch(/Fecha de producción\s*N\/D/);
  });

  it("prints N/A in English", async () => {
    const pages = pagesText(
      await renderReport({ farms: [BLANK, F02], locale: "en", uploadFields: DEFAULTS })
    );
    expect(sheetOf(pages, "F01")).toMatch(/Production Date\s*N\/A/);
  });

  it("prints a range's start day only when the end date is out of the report", async () => {
    const farm = makeFarm({
      id: "F01",
      productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
    });
    expect(await sheet(farm, DEFAULTS)).toContain("1 ene 2024 a 30 jun 2024");
    const text = await sheet(farm, out("productionDateEnd"));
    expect(text).toContain("1 ene 2024");
    expect(text).not.toContain("30 jun 2024");
  });

  it("compares the layer's coverage with the printed production end", async () => {
    expect(await sheet(produced, DEFAULTS, covered)).toContain(
      "Cobertura incompleta"
    );
  });

  it("has no coverage line for a farm without a production date", async () => {
    const undated = [
      ...covered,
      makeMap({ id: 2, alias: "IDEAM", periodEnd: null }),
    ];
    const text = await sheet(
      makeFarm({ id: "F01", productionPeriod: null }),
      DEFAULTS,
      undated
    );
    expect(text).not.toContain("Cobertura");
  });

  it("has no coverage line when the production date is out of the report", async () => {
    const text = await sheet(produced, out("productionDate"), covered);
    expect(text).not.toContain("Cobertura");
    expect(text).not.toContain("Fecha de producción");
  });

  it("compares the real production end even when the end date is out of the report", async () => {
    const farm = makeFarm({
      id: "F01",
      productionPeriod: { start: "2023-06-01", end: "2024-02-10" },
    });
    const text = await sheet(farm, out("productionDateEnd"), covered);
    expect(text).toContain("Cobertura incompleta");
    expect(text).toContain("1 jun 2023");
  });
});

describe("the summary page's production", () => {
  const summaryOf = async (uploadFields: UploadField[]) =>
    pagesText(await renderReport({ uploadFields })).find((page) =>
      page.includes("Resumen del análisis")
    ) ?? "";

  it("prints the production block and column by default", async () => {
    const text = await summaryOf(DEFAULTS);
    expect(text).toContain("Producción total");
  });

  it("drops the block and the column when production is out of the report", async () => {
    const text = await summaryOf(
      DEFAULTS.map((field) =>
        field.id === "production"
          ? ({ ...field, inReport: false } as UploadField)
          : field
      )
    );
    expect(text).not.toContain("Producción");
  });
});

describe("the farm sheet's GeoJSON link", () => {
  // The GeoJSON of the farm's link, decoded from its URL
  const linkedProperties = async (uploadFields?: UploadField[] | null) => {
    const links = findAll(
      pdfTree(
        await renderReport({
          farms: [
            makeFarm({ id: "F01", attributes: { cert_rfa: "RA-123" } }),
            F02,
          ],
          uploadFields,
        })
      ),
      "LINK"
    ).filter(({ props }) => String(props.src).includes("?content="));
    const content = String(links[0].props.src).split("?content=")[1];
    return JSON.parse(decodeURIComponent(content)).features[0].properties;
  };

  it("carries the custom fields in the report", async () => {
    const properties = await linkedProperties([
      ...DEFAULTS,
      custom("cert_rfa", "text"),
    ]);
    expect(properties).toMatchObject({ id: "F01", cert_rfa: "RA-123" });
  });

  it("is today's feature with the default fields", async () => {
    expect(await linkedProperties(DEFAULTS)).toEqual(
      await linkedProperties(undefined)
    );
  });
});
