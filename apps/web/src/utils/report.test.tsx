import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TFunction } from "i18next";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import {
  layoutPages,
  overflowingLines,
  printedLines,
  type PrintedLine,
} from "@/test/pdfLayout";
import {
  makeAnalysisRun,
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makePolygonFarm,
  makeRuntimeConfig,
} from "@/test/factories";
import {
  findAll,
  pagesText,
  pdfTree,
  textOf,
  type PdfNode,
} from "@/test/pdfTree";
import { inTimeZone } from "@/test/timeZone";
import type { LayerAnalysisMapResults } from "@/interfaces/LayerAnalysis";
import type { FarmData } from "@/interfaces/Farm";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { ReportDocument, SummaryDocument } from "./report";
import { reportLayerGroups } from "./reportLayers";
import { reportSummary } from "./reportSummary";
import {
  LONGEST_WHOLE_WORD,
  referenceLines,
  reportWordParts,
} from "./report/wordBreaks";
import {
  CoverPage,
  FarmSheetPage,
  LayerScopePages,
  MapPage,
  MethodologyPage,
  SummaryPage,
} from "./report/sections";
import { Considerations } from "./report/considerations";
import { REPORT_COVER_IMAGE } from "./report/assets";

const jpegSize = (bytes: Buffer) => {
  let offset = 2;
  while (offset < bytes.length) {
    const marker = bytes[offset + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
    }
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  throw new Error("no JPEG frame header");
};

const tFor = async (locale: TestLocale) =>
  (await createTestI18n(locale)).getFixedT(locale) as TFunction;

const deforestation = makeCategory({ thresholdPercentage: 2 });
const frontier = makeFrontierCategory();
const protectedAreas = makeCategory({
  id: "protected_areas",
  name: { es: "Áreas protegidas", en: "Protected areas" },
  description: {
    es: "Superficie dentro de un área protegida.",
    en: "Area inside a protected area.",
  },
  icon: "shield",
  color: "#1565c0",
  thresholdPercentage: 0,
  resultLabels: {
    ok: { es: "Fuera de áreas protegidas", en: "Outside protected areas" },
    flagged: { es: "En área protegida", en: "In a protected area" },
  },
  temporal: false,
});
const CATEGORIES = [deforestation, protectedAreas, frontier];
const RUN = makeAnalysisRun();

const titled = (page: string, farmId: string) =>
  new RegExp(`(Polígono|Polygon) ${farmId}( |$)`).test(page);

const gfw = makeMap({ id: 1, name: "Global Forest Watch", alias: "GFW" });
const tmf = makeMap({ id: 2, name: "Tropical Moist Forest", alias: "TMF" });
const runap = makeMap({
  id: 3,
  name: "RUNAP",
  alias: "RUNAP",
  categoryId: "protected_areas",
  baseline: null,
  comparedAgainst: null,
});
const upra = makeMap({
  id: 4,
  name: "Frontera agrícola UPRA",
  alias: "UPRA",
  categoryId: "agricultural_frontier",
  baseline: null,
  comparedAgainst: null,
});
const MAPS = [gfw, tmf, runap, upra];

const F01 = makeFarm({ id: "F01", association: "Cooperativa del Sur" });
const F02 = makeFarm({ id: "F02" });
// Every result null: still has its sheet
const F03 = makeFarm({ id: "F03", polygon: { ...F01.polygon, area: -1 } });

const RESULTS = [
  makeMapResults(4, { F01: 0.82, F02: 1, F03: null }),
  makeMapResults(1, { F01: 0, F02: 0.05, F03: null }),
  makeMapResults(2, { F01: null, F02: 0, F03: null }),
  makeMapResults(3, { F01: 0, F02: 0, F03: null }),
];

const renderProps = async ({
  locale = "es",
  farms = [F01, F02, F03],
  results = RESULTS,
  maps = MAPS,
  categories = CATEGORIES,
  satelliteBackground = false,
  countryAlerts = [],
  comments = {},
  run = RUN,
  reportName,
}: {
  locale?: TestLocale;
  farms?: FarmData[];
  results?: LayerAnalysisMapResults[];
  maps?: MapData[];
  categories?: LayerCategory[];
  satelliteBackground?: boolean;
  countryAlerts?: CountryAlert[];
  comments?: Record<string, string>;
  run?: ReturnType<typeof makeAnalysisRun>;
  reportName?: string | null;
} = {}) => ({
    farmsData: farms,
    territorialAnalysisResults: results,
    mapsData: maps,
    categories,
    images: farms.flatMap((farm) =>
      maps.map((map) => ({
        mapId: map.id,
        farmId: farm.id,
        url: `blob:${farm.id}-${map.id}`,
      }))
    ),
    satelliteBackground,
    t: await tFor(locale),
    language: locale,
    countryAlerts,
    comments,
    run,
    reportName,
  });

type RenderOptions = NonNullable<Parameters<typeof renderProps>[0]>;
const renderReport = async (options: RenderOptions = {}) =>
  ReportDocument(await renderProps(options));

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
});

describe("the report's cover", () => {
  const coverOf = async (locale: TestLocale = "es") => {
    const [cover] = findAll(pdfTree(await renderReport({ locale })), "PAGE");
    return cover;
  };

  it("lists the categories and the analysis, and shows no result", async () => {
    const [cover] = pagesText(await renderReport());

    expect(cover).toContain(`ID DE ANÁLISIS ${RUN.id}`);
    expect(cover).toContain("Reporte de análisis territorial");
    expect(cover).not.toContain("Imagen referencial");
    expect(cover).toContain("ASOCIACIÓN Cooperativa del Sur");
    expect(cover).toContain("FECHA DEL ANÁLISIS");
    expect(cover).toContain("VERSIÓN DE MONBO");
    expect(cover).toContain("Deforestación · 2 capas");
    expect(cover).toContain("Áreas protegidas · 1 capa");
    expect(cover).toContain("Frontera agrícola · 1 capa");
    expect(cover).not.toMatch(/%|Página/);
    expect(cover).not.toMatch(/Polígonos|POLÍGONOS|Contenido|CONTENIDO/);
    for (const category of CATEGORIES) {
      expect(cover).not.toContain(category.resultLabels.ok.es);
      expect(cover).not.toContain(category.resultLabels.flagged.es);
    }
    expect(cover).not.toContain("Sin dato");
  });

  it("keeps many associations clear of the title and the categories", async () => {
    const farms = Array.from({ length: 15 }, (_, i) =>
      makeFarm({
        id: `F${i}`,
        association: `Asociación Campesina ${String(i).padStart(2, "0")} del Sur`,
      })
    );
    const lines = printedLines(
      await layoutPages(
        CoverPage({
          farmsData: farms,
          groups: reportLayerGroups(RESULTS, MAPS, CATEGORIES),
          t: await tFor("es"),
          language: "es",
          run: RUN,
        })
      )
    );
    const bottomOf = (pattern: RegExp) =>
      Math.max(
        ...lines.filter(({ text }) => pattern.test(text)).map(({ bottom }) => bottom)
      );
    const details = lines.filter(({ text }) => /ASOCIACI|Asociación Campesina/.test(text));
    const detailsTop = Math.min(...details.map(({ top }) => top));
    expect(new Set(lines.map(({ page }) => page))).toEqual(new Set([1]));
    expect(details.length).toBeGreaterThan(0);
    expect(bottomOf(/Reporte de análisis|territorial/)).toBeLessThanOrEqual(detailsTop);
    expect(bottomOf(/Deforestación ·|Áreas protegidas ·|Frontera agrícola ·/)).toBeLessThanOrEqual(
      detailsTop
    );
  });

  it("reads in English", async () => {
    const [cover] = pagesText(await renderReport({ locale: "en" }));

    expect(cover).toContain(`ANALYSIS ID ${RUN.id}`);
    expect(cover).not.toContain("Illustrative image");
    expect(cover).toContain("ASSOCIATION Cooperativa del Sur");
    expect(cover).not.toMatch(/Contents|Page/i);
  });

  it("labels the analysis ID like every page's footer", async () => {
    const [cover, ...pages] = pagesText(await renderReport());
    expect(cover).toContain(`ID DE ANÁLISIS ${RUN.id}`);
    expect(cover).not.toContain("ANÁLISIS N°");
    for (const page of pages) expect(page).toContain(`ID de análisis: ${RUN.id}`);

    const [coverEn] = pagesText(await renderReport({ locale: "en" }));
    expect(coverEn).toContain(`ANALYSIS ID ${RUN.id}`);
    expect(coverEn).not.toContain("ANALYSIS NO.");
  });

  it("prints the analysis ID on the navy block, above the title, not over the photo", async () => {
    const lines = printedLines(
      await layoutPages(
        CoverPage({
          farmsData: [makeFarm()],
          groups: reportLayerGroups(RESULTS, MAPS, CATEGORIES),
          t: await tFor("es"),
          language: "es",
          run: RUN,
        })
      )
    );
    const idLine = lines.find(({ text }) => text.startsWith("ID DE ANÁLISIS"))!;
    const title = lines.find(({ text }) => text.includes("Reporte de análisis"))!;
    // The navy block starts where the photo ends: 46% of the A4 height
    expect(idLine.top).toBeGreaterThanOrEqual(0.46 * 841.89);
    expect(idLine.bottom).toBeLessThanOrEqual(title.top);
  });

  it("names the country instead of its code", async () => {
    const [cover] = pagesText(await renderReport());
    expect(cover).toContain("PAÍS DE ORIGEN Costa Rica");
    const [coverEn] = pagesText(await renderReport({ locale: "en" }));
    expect(coverEn).toContain("ORIGIN COUNTRY Costa Rica");
  });

  it("has no index and no anchors", async () => {
    const tree = pdfTree(await renderReport());
    const [cover] = findAll(tree, "PAGE");
    expect(findAll(cover.children, "LINK")).toHaveLength(0);
    for (const view of findAll(tree, "VIEW")) expect(view.props.id).toBeUndefined();
  });

  it.each([
    ["es", "/images/pnud-logo-es.png"],
    ["en", "/images/undp-logo-en.png"],
  ] as const)(
    "draws the photo and the logos from files that exist under public/, in %s",
    async (locale, undpLogo) => {
      const tree = pdfTree(await renderReport({ locale }));
      const [cover] = findAll(tree, "PAGE");
      const images = findAll(cover.children, "IMAGE").map(
        ({ props }) => new URL(props.src as string).pathname
      );
      expect(images).toEqual([
        "/images/report/cover-aerial.jpg",
        "/images/report/monbo-logo-white.png",
        undpLogo,
      ]);
      // react-pdf decodes only PNG and JPEG
      const everyImage = findAll(tree, "IMAGE")
        .map(({ props }) => new URL(props.src as string))
        .filter(({ protocol }) => protocol !== "blob:")
        .map(({ pathname }) => pathname);
      for (const image of everyImage) {
        expect(image).toMatch(/\.(png|jpg)$/);
        expect(existsSync(path.join(process.cwd(), "public", image))).toBe(true);
      }
    }
  );

  it("keeps its photo small and 2:1, since every PDF of a ZIP embeds it", () => {
    const file = path.join(process.cwd(), "public", REPORT_COVER_IMAGE);
    const bytes = readFileSync(file);
    expect(statSync(file).size).toBeLessThanOrEqual(120 * 1024);
    expect(jpegSize(bytes)).toEqual({ width: 900, height: 450 });
  });

  it("has no footer", async () => {
    const cover = await coverOf();
    expect(findAll(cover.children, "VIEW").filter(({ props }) => props.fixed)).toEqual([]);
  });
});

describe("the logos on every page after the cover", () => {
  it.each([
    ["es", "/images/pnud-logo-es.png"],
    ["en", "/images/undp-logo-en.png"],
  ] as const)("are a fixed Monbo and UNDP pair, in %s", async (locale, undpLogo) => {
    const [, ...pages] = findAll(pdfTree(await renderReport({ locale })), "PAGE");
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      const header = findAll(page.children, "VIEW").find(
        ({ props, children }) =>
          props.fixed && findAll(children, "IMAGE").length === 2
      );
      expect(header).toBeDefined();
      const images = findAll(header!.children, "IMAGE").map(
        ({ props }) => new URL(props.src as string).pathname
      );
      expect(images).toEqual(["/images/report/monbo-logo.png", undpLogo]);
      for (const image of images)
        expect(existsSync(path.join(process.cwd(), "public", image))).toBe(true);
    }
  });

  it("start every page's first line below them, also on a page that wraps", async () => {
    const t = await tFor("es");
    const sentence = (i: number) =>
      `[W${i}] This sentence explains a limit of the layer in enough words to fill a line or two.`;
    const considerations = Array.from({ length: 70 }, (_, i) => sentence(i + 1)).join(" ");
    const layer = {
      id: 3,
      categoryId: "deforestation",
      map: makeMap({ id: 3, considerations }),
      category: makeCategory(),
      results: makeMapResults(3, { F01: 0.5 }),
    };
    const groups = [{ category: makeCategory(), layers: [layer] }];
    const base = { groups, t, language: "es", runId: RUN.id };
    const pages = [
      FarmSheetPage({ ...base, farm: F01, categories: CATEGORIES }),
      MapPage({
        ...base,
        farm: F01,
        layer,
        imageBlobUrl: null,
        satelliteBackground: false,
      }),
      MethodologyPage(base),
      ...LayerScopePages(base),
    ];
    for (const page of pages) {
      const lines = printedLines(await layoutPages(page));
      const fixed = (line: PrintedLine) =>
        /^Página \d+ de \d+$|^ID de análisis/.test(line.text.trim());
      for (const line of lines.filter((line) => !fixed(line)))
        expect(line.top, `${line.text} on page ${line.page}`).toBeGreaterThanOrEqual(56);
    }
    const scope = printedLines(await layoutPages(LayerScopePages(base)));
    expect(Math.max(...scope.map(({ page }) => page))).toBeGreaterThan(1);
  }, 30_000);

  it("leave a map page on one page", async () => {
    const t = await tFor("es");
    const layer = {
      id: 1,
      categoryId: "deforestation",
      map: gfw,
      category: deforestation,
      results: makeMapResults(1, { F01: 0.5 }),
    };
    const lines = printedLines(
      await layoutPages(
        MapPage({
          farm: F01,
          layer,
          t,
          language: "es",
          runId: RUN.id,
          imageBlobUrl: null,
          satelliteBackground: true,
        })
      )
    );
    expect(lines.length).toBeGreaterThan(0);
    expect(new Set(lines.map(({ page }) => page))).toEqual(new Set([1]));
  });
});

describe("a farm sheet's country alert", () => {
  const outside: CountryAlert = {
    type: "outside_declared_country",
    farmId: "F02",
    declaredCountry: "CO",
    detectedCountry: "PE",
  };
  const crosses: CountryAlert = {
    type: "crosses_border",
    farmId: "F01",
    declaredCountry: "CO",
    otherCountries: ["EC"],
  };
  const sheetOf = (pages: string[], farmId: string) =>
    pages.find(
      (page) => /^(FICHA DEL POLÍGONO|POLYGON SHEET)/.test(page) && titled(page, farmId)
    )!

  it("adds the alert and the caveat under the country, in Spanish", async () => {
    const pages = pagesText(await renderReport({ countryAlerts: [outside] }));

    expect(sheetOf(pages, "F02")).toContain(
      "Fuera del país declarado (detectado: PE). Límite aproximado (Natural Earth 1:50m)."
    );
  });

  it("adds a border crossing, in English", async () => {
    const pages = pagesText(
      await renderReport({ locale: "en", countryAlerts: [crosses] })
    );

    expect(sheetOf(pages, "F01")).toContain(
      "Crosses the border (CO, EC). Approximate border (Natural Earth 1:50m)."
    );
  });

  it("shows nothing for a farm without an alert, and only on the alerted farm's sheet", async () => {
    const pages = pagesText(await renderReport({ countryAlerts: [outside] }));

    expect(sheetOf(pages, "F01")).not.toContain("Límite aproximado");
    expect(sheetOf(pages, "F03")).not.toContain("Límite aproximado");
    expect(pages.filter((page) => page.includes("Límite aproximado"))).toHaveLength(1);
    const clean = pagesText(await renderReport());
    expect(clean.some((page) => page.includes("Límite aproximado"))).toBe(false);
  });
});

describe("a farm's result comment", () => {
  const sheetOf = (pages: string[], farmId: string) =>
    pages.find(
      (page) =>
        /^(FICHA DEL POLÍGONO|POLYGON SHEET)/.test(page) &&
        titled(page, farmId)
    )!;
  const comment = "Renovación del cafetal en 2022.\nActa adjunta.";

  it("prints after the categories, with its two lines, in Spanish", async () => {
    const pages = pagesText(await renderReport({ comments: { F02: comment } }));
    const sheet = sheetOf(pages, "F02");

    expect(sheet).toContain("Justificación");
    expect(sheet).toContain("Renovación del cafetal en 2022.");
    expect(sheet).toContain("Acta adjunta.");
    expect(sheet.indexOf("Justificación")).toBeGreaterThan(
      sheet.indexOf("categorías sin observaciones")
    );
    expect(sheet.indexOf("Acta adjunta.")).toBeGreaterThan(
      sheet.indexOf("Justificación")
    );
  });

  it("is titled Justification in English and the text stays as written", async () => {
    const pages = pagesText(
      await renderReport({ locale: "en", comments: { F02: comment } })
    );
    const sheet = sheetOf(pages, "F02");

    expect(sheet).toContain("Justification");
    expect(sheet).not.toContain("Justificación");
    expect(sheet).toContain("Renovación del cafetal en 2022.");
  });

  it("prints only on its own farm's sheet, and nothing for a farm without one", async () => {
    const pages = pagesText(await renderReport({ comments: { F02: comment } }));

    expect(sheetOf(pages, "F01")).not.toContain("Justificación");
    expect(sheetOf(pages, "F03")).not.toContain("Justificación");
    expect(pages.filter((page) => page.includes("Acta adjunta."))).toHaveLength(1);
    const clean = pagesText(await renderReport());
    expect(clean.some((page) => page.includes("Justificación"))).toBe(false);
  });

  it("prints a 500-character comment whole", async () => {
    const long = `${Array.from({ length: 50 }, (_, i) => `palabra${i}`).join(" ")} FINAL`;
    const t = await tFor("es");
    const groups = reportLayerGroups(RESULTS, MAPS, CATEGORIES);
    const lines = printedLines(
      await layoutPages(
        FarmSheetPage({
          farm: F01,
          groups,
          categories: CATEGORIES,
          t,
          language: "es",
          runId: RUN.id,
          comment: long,
        })
      )
    );
    const printed = lines.map((line) => line.text.trim()).join(" ");

    expect(long.length).toBeGreaterThanOrEqual(490);
    expect(long.length).toBeLessThanOrEqual(500);
    expect(printed).toContain("palabra0 palabra1");
    expect(printed).toContain("palabra49 FINAL");
  }, 30_000);
});

describe("the excluded farms section", () => {
  it.each([
    ["es", "Polígonos excluidos"],
    ["en", "Polygons excluded"],
  ] as const)("is gone from the report in %s", async (locale, title) => {
    const pages = pagesText(
      await renderReport({ locale })
    );

    expect(pages.some((page) => page.includes(title))).toBe(false);
  });
});

describe("a farm's sheet", () => {
  const sheetOf = (pages: string[], farmId: string) =>
    pages.find(
      (page) =>
        page.startsWith("FICHA DEL POLÍGONO") && titled(page, farmId)
    )!;

  it("groups the results by category, in the API's order", async () => {
    const sheet = sheetOf(pagesText(await renderReport()), "F01");

    const order = ["Deforestación", "Áreas protegidas", "Frontera agrícola"].map(
      (name) => sheet.indexOf(name, sheet.indexOf("Resultados por categoría"))
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // 82% inside the agricultural frontier (required, threshold 5)
    expect(sheet).toMatch(/UPRA\) Dentro de la capa 82% FUERA DE LA FRONTERA AGRÍCOLA/);
    expect(sheet).toContain("2 de 3 categorías sin observaciones");
  });

  it("names the country in the place, or keeps an unknown code", async () => {
    const pages = pagesText(
      await renderReport({
        farms: [F01, makeFarm({ id: "F09", country: "XX" })],
      })
    );
    expect(sheetOf(pages, "F01")).toContain("Costa Rica / Alajuela");
    expect(sheetOf(pages, "F09")).toContain("XX / Alajuela");
  });

  it("shows a null result as No data, without hiding the other layer's ok", async () => {
    const sheet = sheetOf(pagesText(await renderReport()), "F01");
    expect(sheet).toMatch(/Tropical Moist Forest \(TMF\) Período de cobertura: no informado por la fuente SIN DATO/);
    // The layer without data does not hide the ok of the other one
    expect(sheet).toMatch(/Deforestación LIBRE DE DEFORESTACIÓN/);
  });

  it("keeps a farm whose every result is null", async () => {
    const pages = pagesText(await renderReport());
    const sheet = sheetOf(pages, "F03");
    expect(sheet).toContain("0 de 3 categorías sin observaciones");
    expect(sheet.match(/SIN DATO/g)).toHaveLength(3 + 4); // 3 categories, 4 layers
    // An area that could not be computed is not a value
    expect(sheet).toContain("Superficie total N/D");
    // No map page for it
    expect(pages.filter((page) => titled(page, "F03"))).toHaveLength(1);
  });

  it("says when a point's area was assumed, in each language", async () => {
    const farms = [
      makeFarm({
        id: "P01",
        polygon: {
          type: "point",
          area: 40000,
          areaEstimated: true,
          details: { center: { lat: 10.1, lng: -84.3 }, radius: 112.84 },
        },
      }),
    ];
    const es = sheetOf(pagesText(await renderReport({ farms })), "P01");
    expect(es).toContain("Superficie total 4 ha");
    expect(es).toContain("Área supuesta: 4 ha, no declarada");

    const en = pagesText(await renderReport({ farms, locale: "en" })).find(
      (page) => titled(page, "P01")
    )!;
    expect(en).toContain("Assumed area: 4 ha, not declared");
  });

  it("shows no assumed-area line for a declared point or a polygon", async () => {
    const farms = [
      makeFarm({ id: "P02" }),
      makePolygonFarm({ id: "P03" }),
    ];
    const text = pagesText(await renderReport({ farms })).join("\n");
    expect(text).not.toContain("Área supuesta");
  });

  it("reads in English with the categories' English labels", async () => {
    const pages = pagesText(await renderReport({ locale: "en" }));
    const sheet = pages.find((page) => page.startsWith("POLYGON SHEET"))!;
    expect(sheet).toContain("Results by category");
    expect(sheet).toContain("OUTSIDE THE AGRICULTURAL FRONTIER");
    expect(sheet).toContain("NO DATA");
  });
});

describe("the share a required layer shows", () => {
  const sheetOf = (pages: string[], farmId: string, title: string) =>
    pages.find((page) => page.startsWith(title) && titled(page, farmId))!;
  const layer = {
    id: 4,
    categoryId: "agricultural_frontier",
    map: upra,
    category: frontier,
    results: makeMapResults(4, { F01: 0.82, F02: 1 }),
  };
  const mapPageLines = async (farm: FarmData, locale: TestLocale) =>
    printedLines(
      await layoutPages(
        MapPage({
          farm,
          layer,
          t: await tFor(locale),
          language: locale,
          runId: RUN.id,
          imageBlobUrl: null,
          satelliteBackground: false,
        })
      )
    ).map(({ text }) => text.trim());

  it.each([
    ["es", "FICHA DEL POLÍGONO", "Dentro de la capa", "Hallazgo"],
    ["en", "POLYGON SHEET", "Inside the layer", "Finding"],
  ] as const)(
    "names the part inside, whether the farm complies or not, in %s",
    async (locale, title, inside, finding) => {
      const pages = pagesText(await renderReport({ locale }));
      const complies = sheetOf(pages, "F02", title);
      expect(complies).toMatch(new RegExp(`UPRA\\) ${inside} 100%`));
      const fails = sheetOf(pages, "F01", title);
      expect(fails).toMatch(new RegExp(`UPRA\\) ${inside} 82%`));
      // An avoid layer keeps its finding
      expect(complies).toMatch(new RegExp(`fuente ${finding} 5% CON|source ${finding} 5% WITH`));
    }
  );

  it.each([
    ["es", F02, "Dentro de la capa", "100%"],
    ["es", F01, "Dentro de la capa", "82%"],
    ["en", F02, "Inside the layer", "100%"],
    ["en", F01, "Inside the layer", "82%"],
  ] as const)(
    "prints its name on one line on the map page (%s)",
    async (locale, farm, name, share) => {
      const lines = await mapPageLines(farm, locale);
      expect(lines).toContain(name);
      expect(lines).toContain(share);
      expect(lines).not.toContain(locale === "es" ? "Hallazgo" : "Finding");
    }
  );
});

describe("a farm sheet has no verdict", () => {
  const methodologyOf = async (locale: TestLocale) =>
    pagesText(await renderReport({ locale }))
      .join(" ")
      .replace(/\s+/g, " ");

  it.each(["es", "en"] as const)("has no verdict card or section in %s", async (locale) => {
    const text = await methodologyOf(locale);
    expect(text).not.toContain("Veredicto de la parcela");
    expect(text).not.toContain("Plot verdict");
  });

  it.each([
    ["es", "queda «Sin dato» sólo si ninguna capa tiene resultado"],
    ["en", "stays “No data” only if no layer has a result"],
  ] as const)("explains how a category takes its result from its layers in %s", async (locale, text) => {
    expect(await methodologyOf(locale)).toContain(text);
  });

  it.each([
    ["es", "El informe muestra siempre la parte que queda dentro."],
    ["en", "The report always shows the part inside."],
  ] as const)("says which part a required category shows in %s", async (locale, text) => {
    expect(await methodologyOf(locale)).toContain(text);
  });

  it("leaves the risk conclusion to the operator, under the finding and threshold", async () => {
    const es = await methodologyOf("es");
    const operator =
      "esa conclusión le corresponde al operador en su diligencia debida.";
    expect(es).toContain(operator);
    expect(es.indexOf("Hallazgo y umbral")).toBeLessThan(es.indexOf(operator));
    expect(es.indexOf(operator)).toBeLessThan(es.indexOf("Cómo se lee cada categoría"));
    const en = await methodologyOf("en");
    expect(en).toContain(
      "that conclusion belongs to the operator in their due diligence."
    );
    expect(en).toContain("Finding and threshold");
  });
});

describe("a farm smaller than one pixel", () => {
  // The labels the API gives the built-in Deforestación category.
  const strict = makeCategory({
    thresholdPercentage: 0,
    resultLabels: {
    ok: { es: "Sin pérdida detectada", en: "No loss detected" },
    flagged: { es: "Requiere verificación", en: "Requires verification" },
  },
  });
  const temporal = (id: number, alias: string, pixelSize = 30) =>
    makeMap({
      id,
      name: alias,
      alias,
      pixelSize,
      periodStart: "2021-01-01",
      periodEnd: "2023-12-31",
    });
  const GFW = temporal(1, "GFW");
  const TMF = temporal(2, "TMF");
  const farmOf = (area: number) =>
    makeFarm({ id: "F01", polygon: { ...F01.polygon, area } });
  const sheetOf = async ({
    area,
    values,
    maps = [GFW, TMF],
    locale = "es",
  }: {
    area: number;
    values: (number | null)[];
    maps?: MapData[];
    locale?: TestLocale;
  }) => {
    const pages = pagesText(
      await renderReport({
        locale,
        farms: [farmOf(area)],
        maps,
        categories: [strict, frontier],
        results: maps.map((map, i) =>
          makeMapResults(map.id, { F01: values[i] })
        ),
      })
    );
    return pages.find((page) => titled(page, "F01"))!;
  };

  it("is not assessable in each layer and in its category, never without loss", async () => {
    const sheet = await sheetOf({ area: 40, values: [0, 0] });
    expect(sheet.match(/NO EVALUABLE A 30 M/g)).toHaveLength(2);
    expect(sheet).toContain("Superficie total 40 m²");
    expect(sheet).toMatch(/Deforestación NO EVALUABLE /);
    expect(sheet).not.toContain("Veredicto de la parcela");
    expect(
      sheet.match(/más chica que un píxel de esta capa \(30 × 30 m\)/g)
    ).toHaveLength(2);
    expect(sheet).not.toContain("SIN PÉRDIDA DETECTADA");
    expect(sheet).not.toContain("Sin pérdida detectada");
  });

  it("requires verification when another layer is flagged, and keeps the row not assessable", async () => {
    const sheet = await sheetOf({
      area: 400,
      values: [0, 0.2],
      maps: [GFW, temporal(2, "TMF", 10)],
    });
    expect(sheet).toMatch(/Deforestación REQUIERE VERIFICACIÓN /);
    expect(sheet.match(/NO EVALUABLE A 30 M/g)).toHaveLength(1);
  });

  it("lets a finer ok layer decide when a coarse one is not assessable", async () => {
    const sheet = await sheetOf({
      area: 400,
      values: [0, 0],
      maps: [GFW, temporal(2, "TMF", 10)],
    });
    expect(sheet.match(/NO EVALUABLE A 30 M/g)).toHaveLength(1);
    expect(sheet).toMatch(/Deforestación SIN PÉRDIDA DETECTADA /);
    expect(sheet).not.toMatch(/Deforestación NO EVALUABLE /);
    expect(
      sheet.match(/más chica que un píxel de esta capa \(30 × 30 m\)/g)
    ).toHaveLength(1);
  });

  it("reads No data when a layer could not be computed, and not assessable on the other", async () => {
    const sheet = await sheetOf({ area: 40, values: [0, null] });
    expect(sheet).toMatch(/Deforestación SIN DATO /);
    expect(sheet).not.toMatch(/Deforestación NO EVALUABLE /);
    expect(sheet.match(/NO EVALUABLE A 30 M/g)).toHaveLength(1);
  });

  it("reads in English", async () => {
    const sheet = await sheetOf({ area: 40, values: [0, 0], locale: "en" });
    expect(sheet).toContain("NOT ASSESSABLE AT 30 M");
    expect(sheet).toMatch(/Deforestation NOT ASSESSABLE /);
    expect(
      sheet.match(/smaller than one pixel of this layer \(30 × 30 m\)/g)
    ).toHaveLength(2);
    expect(sheet).not.toContain("NO LOSS DETECTED");
  });

  it("writes a 10 000 m pixel the same way in the chip and the note", async () => {
    const sheet = await sheetOf({
      area: 67074.88,
      values: [0],
      maps: [temporal(1, "GFW", 10000)],
    });
    expect(sheet.match(/NO EVALUABLE A 10\.000 M/g)).toHaveLength(1);
    expect(sheet).toContain("(10.000 × 10.000 m)");
    expect(sheet).not.toContain("10000");
  });

  it("keeps a farm of exactly one pixel assessable", async () => {
    const sheet = await sheetOf({ area: 900, values: [0, 0] });
    expect(sheet).toMatch(/Deforestación SIN PÉRDIDA DETECTADA /);
    expect(sheet).not.toContain("No evaluable");
    expect(sheet).not.toContain("NO EVALUABLE");
  });

  it("prints a large farm's area in hectares", async () => {
    const sheet = await sheetOf({ area: 67074, values: [0, 0] });
    expect(sheet).toContain("6,71 ha");
  });

  it.each([
    ["es", "queda «No evaluable» en esa capa"],
    ["en", "is \"Not assessable\" in that layer"],
  ] as const)("explains the rule in the methodology in %s", async (locale, text) => {
    const methodology = pagesText(await renderReport({ locale }))
      .join(" ")
      .replace(/\s+/g, " ");
    expect(methodology).toContain(text);
  });
});

describe("a farm's production period", () => {
  // West of UTC, where a date read as UTC midnight is still the day before.
  inTimeZone("America/Bogota");

  const sheetWith = async (
    productionPeriod: { start: string; end: string },
    locale: TestLocale = "es"
  ) => {
    const farms = [makeFarm({ id: "F01", productionPeriod })];
    const pages = pagesText(await renderReport({ locale, farms }));
    return pages.find((page) => titled(page, "F01"))!;
  };

  it("is the single day, as F01 of regression_farms.xlsx", async () => {
    const period = { start: "2025-01-15", end: "2025-01-15" };
    expect(await sheetWith(period)).toContain("Fecha de producción 15 ene 2025");
    expect(await sheetWith(period, "en")).toContain(
      "Production Date 15 Jan 2025"
    );
  });

  it("is the start and the end for a range", async () => {
    const period = { start: "2024-01-01", end: "2024-06-30" };
    expect(await sheetWith(period)).toContain(
      "Fecha de producción 1 ene 2024 a 30 jun 2024"
    );
    expect(await sheetWith(period, "en")).toContain(
      "Production Date 1 Jan 2024 to 30 Jun 2024"
    );
  });
});

describe("a farm's production quantity", () => {
  const sheetWith = async (production: number, locale: TestLocale = "es") => {
    const farms = [makeFarm({ id: "F01", production })];
    const pages = pagesText(await renderReport({ locale, farms }));
    return pages.find((page) => titled(page, "F01"))!;
  };

  it("uses the report's separators and keeps every decimal", async () => {
    expect(await sheetWith(960.5)).toContain("960,5 kg");
    expect(await sheetWith(960.5, "en")).toContain("960.5 kg");
    expect(await sheetWith(1960.25)).toContain("1.960,25 kg");
    expect(await sheetWith(1960.25, "en")).toContain("1,960.25 kg");
  });
});

describe("every date of the report", () => {
  inTimeZone("America/Bogota");

  const render = async (locale: TestLocale) => {
    const farms = [
      makeFarm({
        id: "F01",
        productionPeriod: { start: "2025-02-14", end: "2025-02-14" },
      }),
    ];
    const maps = [{ ...gfw, datasetReleaseDate: "2024-04-15" }, tmf, runap, upra];
    const run = makeAnalysisRun({ analyzedAt: "2026-12-02T14:05:00.000Z" });
    return pagesText(await renderReport({ locale, farms, maps, run }));
  };

  it("reads d MMM yyyy in Spanish, and the analysis date adds its time", async () => {
    const pages = await render("es");
    const text = pages.join(" ").replace(/\s+/g, " ");
    expect(text).toContain("14 feb 2025");
    expect(text).toContain("15 abr 2024");
    expect(pages[0]).toContain("2 dic 2026, 09:05 (UTC-05:00)");
    expect(text).not.toMatch(/\b\d{2}-\d{2}-\d{4}\b/);
    expect(text).not.toContain("de abril de");
    expect(text).not.toContain("de diciembre de");
  });

  it("reads d MMM yyyy in English", async () => {
    const pages = await render("en");
    const text = pages.join(" ").replace(/\s+/g, " ");
    expect(text).toContain("14 Feb 2025");
    expect(text).toContain("15 Apr 2024");
    expect(pages[0]).toContain("2 Dec 2026, 09:05 (UTC-05:00)");
  });
});

describe("a layer's coverage against the production date", () => {
  inTimeZone("America/Bogota");

  const COVERED_MAPS = [
    makeMap({ ...gfw, periodEnd: "2023-12-31" }),
    makeMap({ ...tmf, periodEnd: "2023-12-31" }),
    runap,
    upra,
  ];
  const farmUntil = (end: string) =>
    makeFarm({ id: "F01", productionPeriod: { start: "2025-01-01", end } });
  const renderPages = async (
    farm: FarmData,
    maps: MapData[],
    locale: TestLocale = "es",
    results = RESULTS
  ) => pagesText(await renderReport({ locale, farms: [farm], maps, results }));
  const sheetOf = (pages: string[]) =>
    pages.find((page) => /^(FICHA DEL POLÍGONO|POLYGON SHEET)/i.test(page))!;
  const count = (text: string, needle: string) => text.split(needle).length - 1;

  it("says the coverage is incomplete on GFW and TMF, in each language", async () => {
    const farm = farmUntil("2025-06-15");
    const es = sheetOf(await renderPages(farm, COVERED_MAPS));
    expect(count(es, "Cobertura incompleta")).toBe(1);
    expect(es).toContain("las 2 capas");
    expect(count(es, "18 meses")).toBe(1);
    expect(es).toContain("31 dic 2023");
    expect(es).toContain("15 jun 2025");

    const en = sheetOf(await renderPages(farm, COVERED_MAPS, "en"));
    expect(count(en, "Incomplete coverage")).toBe(1);
    expect(en).toContain("all 2 layers");
    expect(count(en, "18 months")).toBe(1);
  });

  it("adds nothing when production ends within the coverage", async () => {
    const sheet = sheetOf(await renderPages(farmUntil("2023-12-31"), COVERED_MAPS));
    expect(sheet).not.toContain("Cobertura incompleta");
    expect(sheet).not.toContain("no informada");
  });

  it("says the coverage is not reported for a layer without periodEnd", async () => {
    const sheet = sheetOf(await renderPages(farmUntil("2025-06-15"), MAPS));
    expect(count(sheet, "no informada por la fuente")).toBe(1);
    expect(sheet).not.toContain("Cobertura incompleta");
  });

  it("names the layers apart when their coverage differs inside a category", async () => {
    const ideam = makeMap({ ...tmf, id: 5, alias: "IDEAM", periodEnd: null });
    const maps = [
      makeMap({ ...gfw, periodStart: "2021-01-01", periodEnd: "2023-12-31" }),
      makeMap({ ...tmf, periodStart: "2021-01-01", periodEnd: "2023-12-31" }),
      ideam,
      runap,
      upra,
    ];
    const results = [...RESULTS, makeMapResults(5, { F01: 0, F02: 0, F03: 0 })];
    const sheet = sheetOf(
      await renderPages(farmUntil("2025-06-15"), maps, "es", results)
    );
    expect(count(sheet, "Cobertura incompleta")).toBe(1);
    expect(sheet).toContain("en GFW 2021–2023 y TMF 2021–2023:");
    expect(count(sheet, "no informada por la fuente")).toBe(1);
    expect(sheet).toContain("fuente en IDEAM:");
  });

  it("prints one line per coverage end when the layers end apart", async () => {
    const maps = [
      makeMap({ ...gfw, periodStart: "2021-01-01", periodEnd: "2023-12-31" }),
      makeMap({ ...tmf, periodStart: "2021-01-01", periodEnd: "2024-12-31" }),
      runap,
      upra,
    ];
    const sheet = sheetOf(await renderPages(farmUntil("2025-06-15"), maps));
    expect(count(sheet, "Cobertura incompleta")).toBe(2);
    expect(sheet).toContain("18 meses");
    expect(sheet).toContain("6 meses");
  });

  it("leaves the category chips and their count as they were", async () => {
    const results = [
      makeMapResults(4, { F01: 0.82 }),
      makeMapResults(1, { F01: 0 }),
      makeMapResults(2, { F01: 0 }),
      makeMapResults(3, { F01: 0 }),
    ];
    const farm = farmUntil("2025-06-15");
    const farFuture = COVERED_MAPS.map((map) =>
      map.periodEnd ? makeMap({ ...map, periodEnd: "2030-12-31" }) : map
    );
    const incomplete = sheetOf(await renderPages(farm, COVERED_MAPS, "es", results));
    const covered = sheetOf(await renderPages(farm, farFuture, "es", results));

    expect(incomplete).toContain("Cobertura incompleta");
    expect(covered).not.toContain("Cobertura incompleta");
    expect(incomplete).toMatch(/Deforestación LIBRE DE DEFORESTACIÓN/);
    expect(covered).toMatch(/Deforestación LIBRE DE DEFORESTACIÓN/);
    // Deforestation and protected areas ok, the agricultural frontier flagged
    expect(incomplete).toContain("2 de 3 categorías sin observaciones");
    expect(covered).toContain("2 de 3 categorías sin observaciones");
  });

  it("prints no coverage line on the layer's map page", async () => {
    const pages = await renderPages(farmUntil("2025-06-15"), COVERED_MAPS);
    const gfwMap = pages.find(
      (page) =>
        page.startsWith("MAPA DE LA CAPA") && page.includes("Global Forest Watch")
    )!;
    expect(gfwMap).not.toContain("Cobertura incompleta");
    expect(gfwMap).not.toContain("18 meses");
  });
});

describe("the farm's titles", () => {
  const pagesIn = async (locale: TestLocale) =>
    pagesText(await renderReport({ locale }));

  it("read Polígono <ID> without n° on the sheet and the map pages", async () => {
    const pages = await pagesIn("es");
    expect(pages.some((p) => /^FICHA DEL POLÍGONO Polígono F01 /.test(p))).toBe(true);
    expect(pages.some((p) => /^MAPA DE LA CAPA Polígono F01 /.test(p))).toBe(true);
    expect(pages.some((page) => page.includes("n°"))).toBe(false);
  });

  it("read Polygon <ID> in English", async () => {
    const pages = await pagesIn("en");
    expect(pages.some((p) => /^POLYGON SHEET Polygon F01 /.test(p))).toBe(true);
    expect(pages.some((page) => page.includes("n°"))).toBe(false);
  });
});

describe("the map pages", () => {
  it("are one per layer with a result, titled with category and layer", async () => {
    const pages = pagesText(await renderReport());
    const maps = pages.filter((page) => page.startsWith("MAPA DE LA CAPA"));
    // F01: 3 layers with a result (TMF is null); F02: 4; F03: none
    expect(maps).toHaveLength(7);
    expect(maps.filter((page) => titled(page, "F01"))).toHaveLength(3);
    expect(maps[0]).toMatch(/Deforestación Global Forest Watch/);
  });

  it("mention satellite imagery only when the maps have it", async () => {
    const without = pagesText(await renderReport());
    expect(without.join(" ")).not.toContain("Google Maps");

    const withSatellite = pagesText(
      await renderReport({ satelliteBackground: true })
    ).filter((page) => page.startsWith("MAPA DE LA CAPA"));
    expect(
      withSatellite.every((page) =>
        page.includes("La imagen satelital de Google Maps es referencial")
      )
    ).toBe(true);
  });
});

describe("the methodology", () => {
  it("explains each category of the report, with its threshold and labels", async () => {
    const page = pagesText(await renderReport()).find((p) =>
      p.startsWith("METODOLOGÍA")
    )!;
    expect(page).toContain("Área total del polígono");
    expect(page).toMatch(
      /Frontera agrícola No coincidir con la capa Zonas donde se permite la producción agropecuaria\. 5% DENTRO DE LA FRONTERA AGRÍCOLA FUERA DE LA FRONTERA AGRÍCOLA/
    );
    expect(page).toMatch(/Deforestación Coincidir con la capa/);
    expect(page).toContain("RUNAP Áreas protegidas");
  });
});

describe("the methodology's layers table", () => {
  /** Pages of the heading and of each layer's row, for a report with `count` layers. */
  const pagesOf = async (count: number) => {
    const category = makeCategory();
    const names = Array.from({ length: count }, (_, i) => `Capa Z${i + 1}`);
    const layers = names.map((name, i) => ({
      id: 100 + i,
      categoryId: category.id,
      map: makeMap({ id: 100 + i, name, alias: name }),
      category,
      results: makeMapResults(100 + i, {}),
    }));
    const lines = printedLines(
      await layoutPages(
        MethodologyPage({
          groups: [{ category, layers }],
          t: await tFor("es"),
          language: "es",
          runId: RUN.id,
        })
      )
    );
    const pageOf = (text: string) =>
      lines.find((line) => line.text.includes(text))?.page;
    return { heading: pageOf("Capas utilizadas"), rows: names.map(pageOf) };
  };

  it("is printed whole, with its heading, on one page, wherever the page ends", async () => {
    const results = [];
    for (let count = 1; count <= 12; count++)
      results.push({ count, ...(await pagesOf(count)) });
    for (const { count, heading, rows } of results)
      expect(rows, `${count} layers, heading on page ${heading}`).toEqual(
        rows.map(() => heading)
      );
    // The sweep did reach the page's end: the table moved to the second page
    expect(results.some(({ heading }) => heading === 1)).toBe(true);
    expect(results.some(({ heading }) => heading === 2)).toBe(true);
  }, 120_000);
});

describe("the scope and limits pages", () => {
  it("cover every selected layer, also one whose results are all null", async () => {
    const pages = pagesText(
      await renderReport({
        results: [...RESULTS.slice(1), makeMapResults(4, { F01: null })],
        farms: [F01],
      })
    ).filter((page) => page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS"));
    expect(pages).toHaveLength(4);
    expect(pages.at(-1)).toContain("Categoría : Frontera agrícola");
  });

  const scopeOf = async (name: string, options: RenderOptions = { farms: [F01] }) =>
    pagesText(await renderReport(options)).find(
      (page) =>
        page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS") && page.includes(name)
    )!;

  it("print only what is known of a layer, and no N/D", async () => {
    const scope = await scopeOf("Frontera agrícola UPRA");
    expect(scope).toContain("Resolución 30 × 30 m");
    expect(scope).toContain("Versión del dataset No informada por la fuente");
    expect(scope).not.toContain("N/D");
    expect(scope).not.toContain("Referencias");
    expect(scope).not.toContain("Fuente");
    expect(scope).not.toContain("Período de cobertura");
  });

  it("print the considerations and their title only when the layer has them", async () => {
    expect(await scopeOf("Frontera agrícola UPRA")).not.toContain("Consideraciones");
    const withConsiderations = makeMap({
      ...gfw,
      considerations: "Texto de las consideraciones de la capa.",
    });
    const scope = await scopeOf("Global Forest Watch", {
      farms: [F01],
      maps: [withConsiderations, tmf, runap, upra],
    });
    expect(scope).toContain("Consideraciones");
    expect(scope).toContain("Texto de las consideraciones de la capa.");
  });
});

describe("a layer's coverage period", () => {
  const datedGfw = makeMap({
    ...gfw,
    periodStart: "2021-01-01",
    periodEnd: "2023-12-31",
  });

  it("is the years of its coverage dates on the sheet, the methodology and the scope page", async () => {
    const pages = pagesText(
      await renderReport({ maps: [datedGfw, tmf, runap, upra], farms: [F01] })
    );
    const sheet = pages.find((page) => page.startsWith("FICHA DEL POLÍGONO"))!;
    const methodology = pages.find((page) => page.startsWith("METODOLOGÍA"))!;
    const scope = pages.find(
      (page) =>
        page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS") &&
        page.includes("Global Forest Watch")
    )!;
    expect(sheet).toMatch(/Global Forest Watch \(GFW 2021–2023\) 2021–2023/);
    expect(methodology).toMatch(/Global Forest Watch \(GFW 2021–2023\).* 2021–2023/);
    expect(scope).toContain("Período de cobertura 2021–2023");
    expect(pages.join(" ")).not.toContain("2020–2023");
  });

  it("is not printed, nor an N/D, for a layer without one", async () => {
    const pages = pagesText(
      await renderReport({ maps: [datedGfw, tmf, runap, upra], farms: [F01] })
    );
    const sheet = pages.find((page) => page.startsWith("FICHA DEL POLÍGONO"))!;
    const methodology = pages.find((page) => page.startsWith("METODOLOGÍA"))!;
    expect(sheet).toContain("(UPRA)");
    expect(sheet).not.toMatch(/\(UPRA\)\s*N\/D/);
    expect(methodology).toContain("30 × 30 m");
    expect(methodology).not.toContain("N/D");
  });

  it("is a dash in the methodology's table for a layer without a source or a period", async () => {
    const methodology = pagesText(
      await renderReport({ maps: [datedGfw, tmf, runap, upra], farms: [F01] })
    ).find((page) => page.startsWith("METODOLOGÍA"))!;
    expect(methodology).toMatch(/Tropical Moist Forest \(TMF\)\s*Deforestación\s*—/);
  });

  it("is not reported on the scope page of a layer without dates", async () => {
    const scope = pagesText(await renderReport({ farms: [F01] })).find(
      (page) =>
        page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS") &&
        page.includes("Tropical Moist Forest")
    )!;
    expect(scope).toContain("Período de cobertura No informado por la fuente");
  });
});

describe("a layer's resolution", () => {
  const text = "30 x 30 metros (correspondiente a la resolución de Landsat)";
  const described = makeMap({ ...tmf, resolution: text });

  it("is the admin's text on the methodology table and the scope page, whole", async () => {
    const pages = pagesText(
      await renderReport({ maps: [gfw, described, runap, upra], farms: [F01] })
    );
    const methodology = pages.find((page) => page.startsWith("METODOLOGÍA"))!;
    const scope = pages.find(
      (page) =>
        page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS") &&
        page.includes("Tropical Moist Forest")
    )!;
    expect(methodology).toContain("Landsat");
    expect(scope).toMatch(/Resolución\s+30 x 30 metros \(correspondiente/);
  });

  it("is the one from the pixel size for a layer whose text is empty", async () => {
    const scope = pagesText(
      await renderReport({ maps: [gfw, { ...tmf, resolution: "  " }, runap, upra], farms: [F01] })
    ).find(
      (page) =>
        page.startsWith("ALCANCES Y LÍMITES DE LAS CAPAS") &&
        page.includes("Tropical Moist Forest")
    )!;
    expect(scope).toContain("Resolución 30 × 30 m");
  });
});

describe("a layer whose category is unknown", () => {
  it("is No data, under No category, and never classified", async () => {
    const pages = pagesText(
      await renderReport({ categories: [deforestation], farms: [F01] })
    );
    const sheet = pages.find((page) => page.startsWith("FICHA DEL POLÍGONO"))!;
    expect(sheet).toMatch(/Sin categoría SIN DATO/);
    expect(sheet).not.toContain("FUERA DE LA FRONTERA");
    expect(pages[0]).toContain("Sin categoría · 2 capas");
  });
});

describe("a layer's considerations", () => {
  it("keep a heading bold, and bold and italic only where marked", () => {
    const tree = pdfTree(
      Considerations({ considerations: "### Scope\n- Plain **bold** _italic_" })
    );
    const [heading, ...rest] = findAll(tree, "TEXT");
    expect(heading.props.style).toMatchObject({ fontWeight: 700 });
    // Its plain segment doesn't override the heading's weight
    expect(findAll(heading.children, "TEXT")[0].props.style).toEqual({});
    const styles = rest.map(({ props }) => props.style);
    expect(styles).toContainEqual({ fontWeight: "bold" });
    expect(styles).toContainEqual({ fontStyle: "italic" });
  });
});

describe("the report's word breaks", () => {
  it("keeps Spanish and English words whole", () => {
    for (const word of ["protegida", "identifica", "Deforestación", "Consideraciones"])
      expect(reportWordParts(word)).toEqual([word]);
  });

  it("splits a long URL after its separators, in parts that fit a cell", () => {
    const url =
      "https://glad.earthengine.app/view/global-forest-change#bl=off;old=off;dl=1;lon=20;lat=10;zoom=3;";
    const parts = reportWordParts(url);
    expect(parts.join("")).toBe(url);
    expect(parts.length).toBeGreaterThan(3);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(24);
    // Each break falls right after a separator of the URL, never after a "-"
    // (react-pdf adds its own "-" at a break: it would read "--")
    for (const part of parts.slice(0, -1)) expect(part).toMatch(/[/?#&;=.]$/);
    expect(parts.some((part) => part.includes("global-forest-change#"))).toBe(true);
  });

  it("cuts a long word without separators in fixed parts", () => {
    const id = "a".repeat(45);
    expect(reportWordParts(id)).toEqual(["a".repeat(24), "a".repeat(21)]);
  });
});

describe("a layer's references", () => {
  const drive =
    "https://drive.google.com/drive/folders/1_4Y_tGth6FSJl32VlAeq8kX5lhP1GUlf";
  const gfwUrl =
    "https://glad.earthengine.app/view/global-forest-change#bl=off;old=off;dl=1;lon=20;lat=10;zoom=3;";

  it("print exactly as the URL, in lines react-pdf never breaks", () => {
    for (const url of [drive, gfwUrl, "https://short.example/x"]) {
      const lines = referenceLines(url);
      expect(lines.join("")).toBe(url);
      // Whole words for react-pdf (reportWordParts): no break, so no "-" added
      for (const line of lines) {
        expect(line.length).toBeLessThanOrEqual(LONGEST_WHOLE_WORD);
        expect(reportWordParts(line)).toEqual([line]);
      }
    }
  });

  it("link every printed line to the whole URL", async () => {
    const t = await tFor("es");
    const layer = makeMap({ id: 3, references: [drive, gfwUrl] });
    const tree = pdfTree(
      LayerScopePages({
        groups: [
          {
            category: makeCategory(),
            layers: [
              {
                id: 3,
                categoryId: "deforestation",
                map: layer,
                category: makeCategory(),
                results: makeMapResults(3, {}),
              },
            ],
          },
        ],
        t,
        language: "es",
        runId: makeAnalysisRun().id,
      })
    );
    const links = findAll(tree, "LINK").filter(({ props }) =>
      [drive, gfwUrl].includes(props.src as string)
    );
    const printed = (url: string) =>
      links
        .filter(({ props }) => props.src === url)
        .map(({ children }) => children.join(""))
        .join("");
    expect(printed(drive)).toBe(drive);
    expect(printed(gfwUrl)).toBe(gfwUrl);
    expect(links.length).toBeGreaterThan(2);
  });

  it("never carry a farm's comment in the GeoJSON link", async () => {
    const t = await tFor("es");
    const tree = pdfTree(
      FarmSheetPage({
        farm: F01,
        groups: reportLayerGroups(RESULTS, MAPS, CATEGORIES),
        categories: CATEGORIES,
        t,
        language: "es",
        runId: RUN.id,
        comment: "Acta reservada",
      })
    );
    const geojson = findAll(tree, "LINK").filter(({ props }) =>
      String(props.src).includes("content=")
    );
    expect(geojson).toHaveLength(1);
    const content = String(geojson[0].props.src).split("content=")[1];
    expect(decodeURIComponent(content)).not.toContain("Acta reservada");
  });
});

describe("a sublist or a heading in the considerations", () => {
  /** The considerations' top-level elements: blocks and single lines. */
  const topLevel = (considerations: string) =>
    pdfTree(Considerations({ considerations })) as PdfNode[];

  it("keeps the item that opens a sublist with its first sub-item", () => {
    const [block, ipcc, last] = topLevel(
      "- Differences with other definitions:\n  - FAO\n  - IPCC\n- Last item"
    );
    expect(block.props.wrap).toBe(false);
    expect(textOf(block.children)).toBe("• Differences with other definitions: • FAO");
    expect(textOf([ipcc])).toBe("• IPCC");
    expect(textOf([last])).toBe("• Last item");
  });

  it("keeps a heading with the line under it, past empty lines", () => {
    const [block, rest] = topLevel(
      "### Scope\n\n- Under the heading\n- Next"
    );
    expect(block.props.wrap).toBe(false);
    expect(textOf(block.children)).toBe("Scope • Under the heading");
    expect(textOf([rest])).toBe("• Next");
  });

  it("keeps the section's title with the first block", () => {
    const [first, rest] = pdfTree(
      Considerations({
        considerations: "### Scope\n- One\n- Two",
        title: "Considerations",
      })
    ) as PdfNode[];
    expect(first.props.wrap).toBe(false);
    expect(textOf(first.children)).toBe("Considerations Scope • One");
    expect(textOf([rest])).toBe("• Two");
  });

  it("chains a heading with an item that opens a sublist", () => {
    const [block, rest] = topLevel("### Scope\n- Kinds:\n  - One\n  - Two");
    expect(textOf(block.children)).toBe("Scope • Kinds: • One");
    expect(textOf([rest])).toBe("• Two");
  });
});

describe("considerations longer than a page", () => {
  const sentence = (tag: string, i: number) =>
    `[${tag}${i}] This sentence explains a limit of the layer in enough words to fill a line or two of the report.`;
  const paragraph = (tag: string, count: number) =>
    Array.from({ length: count }, (_, i) => sentence(tag, i + 1)).join(" ");

  const scopePages = async (considerations: string) =>
    LayerScopePages({
      groups: [
        {
          category: makeCategory(),
          layers: [
            {
              id: 3,
              categoryId: "deforestation",
              map: makeMap({ id: 3, considerations }),
              category: makeCategory(),
              results: makeMapResults(3, {}),
            },
          ],
        },
      ],
      t: await tFor("es"),
      language: "es",
      runId: makeAnalysisRun().id,
    });

  /** The printed lines of the considerations' pages, without the footer. */
  const printedContent = async (considerations: string) => {
    const isFooter = ({ text }: PrintedLine) =>
      /^Página \d+ de \d+$|^ID de análisis/.test(text.trim());
    const lines = printedLines(await layoutPages(await scopePages(considerations)));
    const content = lines.filter((line) => !isFooter(line));
    // The page's content area ends at its bottom padding (60 pt), above the footer
    const contentBottom = 841.89 - 60;
    for (const line of content)
      expect(line.bottom).toBeLessThanOrEqual(contentBottom + 0.5);
    return content;
  };
  const allText = (lines: PrintedLine[]) =>
    lines.map(({ text }) => text).join(" ").replace(/\s+/g, " ");
  const lineWith = (lines: PrintedLine[], text: string) =>
    lines.find((line) => line.text.includes(text))!;

  it("never puts a long paragraph in an unbreakable block", async () => {
    const unbreakable = findAll(
      pdfTree(await scopePages(`### Long section\n${paragraph("L", 30)}`)),
      "VIEW"
    ).filter(({ props }) => props.wrap === false);
    for (const block of unbreakable) expect(textOf(block.children)).not.toContain("[L1]");
  });

  it.each([30, 38, 45])(
    "prints a paragraph of %i sentences whole, above the footer, its heading on its first page",
    async (count) => {
      const content = await printedContent(
        [
          "### Long section",
          paragraph("L", count),
          "### Closing",
          "- Last item",
        ].join("\n")
      );
      const text = allText(content);
      for (let i = 1; i <= count; i++) expect(text).toContain(sentence("L", i));
      expect(text).toContain("Last item");
      expect(new Set(content.filter(({ text }) => text.includes("[L")).map(({ page }) => page)).size).toBeGreaterThan(1);
      expect(lineWith(content, "Long section").page).toBe(lineWith(content, "[L1]").page);
    },
    30_000
  );

  it("keeps the Considerations title with a long first paragraph, which breaks", async () => {
    const content = await printedContent(paragraph("P", 38));
    const text = allText(content);
    for (let i = 1; i <= 38; i++) expect(text).toContain(sentence("P", i));
    expect(lineWith(content, "Consideraciones").page).toBe(lineWith(content, "[P1]").page);
  }, 30_000);

  it("never leaves a heading alone at the bottom, wherever the text before puts it", async () => {
    // Pushes the heading down a line at a time, across the bottom of a page (the
    // attributes' table puts the considerations on the page's second half)
    const headingTops: number[] = [];
    for (let before = 28; before <= 46; before++) {
      const content = await printedContent(
        [paragraph("B", before), "### Near the bottom", paragraph("N", 8)].join("\n")
      );
      const heading = lineWith(content, "Near the bottom");
      expect(heading.page).toBe(lineWith(content, "[N1]").page);
      headingTops.push(heading.top);
    }
    // The sweep did reach the bottom: at some point the heading moved to the top of
    // the next page instead of staying alone where it would have fallen
    expect(Math.min(...headingTops)).toBeLessThan(80);
  }, 60_000);

  it("splits a long chain of short items ending in ':', printing them all in order", async () => {
    const items = Array.from({ length: 60 }, (_, i) => `- [G${i + 1}] Field ${i + 1}:`);
    const content = await printedContent(items.join("\n"));
    const order = content
      .map(({ text }) => text.match(/\[G(\d+)\]/)?.[1])
      .filter(Boolean)
      .map(Number);
    expect(order).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  }, 30_000);

  it("prints what follows a heading after many empty lines, on the heading's page", async () => {
    const content = await printedContent(
      ["### Heading H", ...Array(149).fill(""), "- [H1] The item under it"].join("\n")
    );
    expect(lineWith(content, "[H1]")).toBeDefined();
    expect(lineWith(content, "Heading H").page).toBe(lineWith(content, "[H1]").page);
  }, 30_000);
});


describe("the analysis run on the cover", () => {
  inTimeZone("America/Bogota");
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T15:00:00.000Z"));
    setRuntimeConfig(makeRuntimeConfig({ monboVersion: "2.1.0" }));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the run's ID, date and time and the Monbo version, not the day of the PDF", async () => {
    const [cover] = pagesText(await renderReport());
    expect(cover).toContain(`ID DE ANÁLISIS ${RUN.id}`);
    expect(cover).toContain(
      "FECHA DEL ANÁLISIS 1 dic 2026, 14:32 (UTC-05:00)"
    );
    expect(cover).toContain("VERSIÓN DE MONBO 2.1.0");
    expect(cover).not.toContain("2 dic 2026");
  });

  it("is in English for the English report", async () => {
    const [cover] = pagesText(await renderReport({ locale: "en" }));
    expect(cover).toContain(`ANALYSIS ID ${RUN.id}`);
    expect(cover).toContain(
      "ANALYSIS DATE 1 Dec 2026, 14:32 (UTC-05:00)"
    );
    expect(cover).toContain("MONBO VERSION 2.1.0");
  });
});

describe("the analysis ID in every page's footer", () => {
  const idLine = `ID de análisis: ${RUN.id}`;

  it("is on every page: at the top left of the cover's navy block, in the footer of the rest", async () => {
    const [cover, ...pages] = pagesText(await renderReport());
    expect(cover).toContain(`ID DE ANÁLISIS ${RUN.id}`);
    expect(cover).not.toContain("ID de análisis:");
    for (const page of pages) expect(page).toContain(idLine);
    expect(pages.length).toBeGreaterThan(1);
  });

  it("is all the footer prints besides the page number: no 'performed by' and no image", async () => {
    const [cover, ...pages] = findAll(pdfTree(await renderReport()), "PAGE");
    for (const page of [cover, ...pages])
      expect(textOf(page.children)).not.toMatch(/Análisis realizado por/);
    for (const page of pages) {
      const footer = findAll(page.children, "VIEW").find(
        ({ props, children }) =>
          props.fixed && textOf(children).includes(idLine)
      )!;
      expect(findAll(footer.children, "IMAGE")).toHaveLength(0);
      expect(findAll(footer.children, "TEXT")).toHaveLength(2);
    }
  });

  it("is the run's: the same in two documents of one run, other in another run", async () => {
    const other = makeAnalysisRun({ id: "9d1e4b60-0000-4000-8000-000000000000" });
    const render = async (run: typeof RUN) =>
      pagesText(
        ReportDocument({
          ...(await renderProps()),
          run,
        })
      );
    const first = await render(RUN);
    const again = await render(RUN);
    const second = await render(other);
    expect(first.every((page) => page.includes(RUN.id))).toBe(true);
    expect(again.every((page) => page.includes(RUN.id))).toBe(true);
    expect(second.every((page) => page.includes(other.id))).toBe(true);
    expect(second.some((page) => page.includes(RUN.id))).toBe(false);
  });

  it("prints on one line, under the page number and below the content", async () => {
    const t = await tFor("es");
    const lines = printedLines(
      await layoutPages(
        LayerScopePages({
          groups: [
            {
              category: makeCategory(),
              layers: [
                {
                  id: 3,
                  categoryId: "deforestation",
                  map: makeMap({ id: 3 }),
                  category: makeCategory(),
                  results: makeMapResults(3, {}),
                },
              ],
            },
          ],
          t,
          language: "es",
          runId: RUN.id,
        })
      )
    );
    const idLines = lines.filter(({ text }) => text.includes(RUN.id));
    const pageNumber = lines.find(({ text }) => /^Página 1 de 1$/.test(text.trim()));
    expect(idLines).toHaveLength(1);
    expect(idLines[0].text.trim()).toBe(idLine);
    expect(pageNumber).toBeDefined();
    expect(idLines[0].top).toBeGreaterThanOrEqual(pageNumber!.bottom - 0.5);
    expect(idLines[0].top).toBeGreaterThanOrEqual(841.89 - 60);
    expect(idLines[0].bottom).toBeLessThanOrEqual(841.89);
  });
});

describe("the scope page's dataset version and release date", () => {
  const scopeText = async (
    map: ReturnType<typeof makeMap>,
    locale: TestLocale = "es"
  ) =>
    textOf(
      pdfTree(
        LayerScopePages({
          groups: [
            {
              category: makeCategory(),
              layers: [
                {
                  id: map.id,
                  categoryId: "deforestation",
                  map,
                  category: makeCategory(),
                  results: makeMapResults(map.id, {}),
                },
              ],
            },
          ],
          t: await tFor(locale),
          language: locale,
          runId: RUN.id,
        })
      )
    );

  it("reads the version, and not reported for a missing release date", async () => {
    const text = await scopeText(
      makeMap({
        datasetVersion: "GFC-2023-v1.11",
        datasetReleaseDate: null,
      })
    );
    expect(text).toContain("Versión del dataset GFC-2023-v1.11");
    expect(text).toContain(
      "Fecha de publicación del dataset No informada por la fuente"
    );
    expect(text).not.toContain("Fecha de publicación N/D");
  });

  it("prints the release date in the report's language", async () => {
    const map = makeMap({
      datasetVersion: "v1",
      datasetReleaseDate: "2024-04-15",
    });
    const es = await scopeText(map);
    expect(es).toContain("Fecha de publicación del dataset 15 abr 2024");
    const en = await scopeText(map, "en");
    expect(en).toContain("Dataset version v1");
    expect(en).toContain("Dataset release date 15 Apr 2024");
  });
});

describe("the satellite source note on the map pages", () => {
  const mapPages = (pages: string[]) =>
    pages.filter((page) => page.startsWith("MAPA DE LA CAPA"));

  it("names Google Maps and the unknown capture date under each satellite map", async () => {
    const pages = mapPages(pagesText(await renderReport({ satelliteBackground: true })));
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages)
      expect(page).toContain(
        "Imagen de fondo: Google Maps. Google no informa la fecha de captura de esta imagen."
      );
  });

  it("is absent without the satellite background", async () => {
    const pages = pagesText(await renderReport());
    for (const page of pages)
      expect(page).not.toContain("fecha de captura");
  });
});

describe("the color named in the map page's caption", () => {
  const captions = {
    es: {
      required: "Los píxeles de la capa se muestran en verde y el polígono, en amarillo.",
      avoid: "Los píxeles de la capa se muestran en rojo y el polígono, en amarillo.",
    },
    en: {
      required: "The layer's pixels are shown in green and the polygon in yellow.",
      avoid: "The layer's pixels are shown in red and the polygon in yellow.",
    },
  } as const;

  const mapPageOf = async (locale: TestLocale, map: MapData) => {
    const pages = pagesText(
      await renderReport({
        locale,
        farms: [F01],
        maps: [map],
        results: [makeMapResults(map.id, { F01: 0.5 })],
      })
    );
    return pages.find((page) => /^(MAPA DE LA CAPA|LAYER MAP)/.test(page))!;
  };

  it.each(["es", "en"] as const)("is green for a required layer in %s", async (locale) => {
    const page = await mapPageOf(locale, upra);
    expect(page).toContain(captions[locale].required);
    expect(page).not.toContain(captions[locale].avoid);
  });

  it.each(["es", "en"] as const)("is red for a layer to avoid in %s", async (locale) => {
    const page = await mapPageOf(locale, gfw);
    expect(page).toContain(captions[locale].avoid);
    expect(page).not.toContain(captions[locale].required);
  });

  it("is red for a layer whose category isn't listed", async () => {
    const page = await mapPageOf("es", makeMap({ id: 8, categoryId: "gone" }));
    expect(page).toContain(captions.es.avoid);
  });
});

describe("the PDF's properties", () => {
  beforeEach(() => {
    setRuntimeConfig(makeRuntimeConfig({ monboVersion: "2.1.0" }));
  });

  it("name the analysis and the Monbo version", async () => {
    const [document] = findAll(pdfTree(await renderReport()), "DOCUMENT");
    expect(document.props).toMatchObject({
      title: "Reporte de análisis territorial",
      subject: `ID de análisis: ${RUN.id}`,
      keywords: RUN.id,
      creator: "Monbo 2.1.0",
    });
  });
});

describe("the report type", () => {
  it("is the first row of the cover's data", async () => {
    const [cover] = pagesText(await renderReport({ reportName: "Orgánico" }));

    expect(cover).toMatch(/TIPO DE INFORME Orgánico\s+ASOCIACIÓN/);
  });

  it("reads in English", async () => {
    const [cover] = pagesText(
      await renderReport({ locale: "en", reportName: "Organic" })
    );

    expect(cover).toContain("REPORT TYPE Organic");
  });

  it("is in the title of the complete report and of the summary", async () => {
    const [document] = findAll(
      pdfTree(await renderReport({ reportName: "Orgánico" })),
      "DOCUMENT"
    );
    const [summary] = findAll(
      pdfTree(
        SummaryDocument({
          summary: reportSummary([F01, F02], RESULTS, MAPS, CATEGORIES),
          maps: MAPS,
          categories: CATEGORIES,
          t: await tFor("es"),
          run: RUN,
          reportName: "Orgánico",
        })
      ),
      "DOCUMENT"
    );

    expect(document.props.title).toBe("Reporte de análisis territorial — Orgánico");
    expect(summary.props.title).toBe("Reporte de análisis territorial — Orgánico");
  });

  it.each([undefined, null])(
    "leaves the cover and the title as they were when it is %s",
    async (reportName) => {
      const rendered = await renderReport({ reportName });
      const [cover] = pagesText(rendered);
      const [document] = findAll(pdfTree(rendered), "DOCUMENT");

      expect(cover).not.toContain("TIPO DE INFORME");
      expect(document.props.title).toBe("Reporte de análisis territorial");
    }
  );
});

describe("the summary page", () => {
  inTimeZone("America/Bogota");

  const summaryOf = (pages: string[]) =>
    pages.find((page) => /^(RESUMEN|SUMMARY)/.test(page));

  it("is page 2 of a report of several polygons, with the counts and one row per polygon", async () => {
    const pages = pagesText(await renderReport());
    expect(pages[1]).toMatch(/^RESUMEN Resumen del análisis/);
    expect(pages[1]).toContain("Polígonos analizados");
    expect(pages[1]).toContain("Con observaciones");
    expect(pages[1]).toContain("Sin observaciones");
    expect(pages[1]).toContain("Sin dato o no evaluables");
    expect(pages[1]).toContain("ID de análisis");
    for (const id of ["F01", "F02", "F03"]) expect(pages[1]).toContain(id);
    expect(pages[1]).toContain("CON DEFORESTACIÓN");
    expect(pages[1]).toContain("SIN DATO");
    expect(pages[1]).toContain("LIBRE DE DEFORESTACIÓN");
    expect(pages[2]).toMatch(/^FICHA DEL POLÍGONO/);
  });

  it("prints the production totals per unit and the polygons without production", async () => {
    const farms = [
      makeFarm({ id: "F01", production: 12000, productionQuantityUnit: "kg" }),
      makeFarm({ id: "F02", production: 400, productionQuantityUnit: "KG" }),
      makeFarm({ id: "F03", production: 3, productionQuantityUnit: "t" }),
      makeFarm({ id: "F04", production: 0, productionQuantityUnit: "kg" }),
    ];
    const results = RESULTS.map((r) => ({
      ...r,
      farmResults: [...r.farmResults, { farmId: "F04", value: 0 }],
    }));
    const summary = summaryOf(pagesText(await renderReport({ farms, results })))!;
    expect(summary).toContain("12.400 kg · 3 t");
    expect(summary).toContain("1 polígono sin producción declarada");
  });

  it("prints 0,3 for 0.1 and 0.2", async () => {
    const farms = [
      makeFarm({ id: "F01", production: 0.1, productionQuantityUnit: "kg" }),
      makeFarm({ id: "F02", production: 0.2, productionQuantityUnit: "kg" }),
    ];
    expect(summaryOf(pagesText(await renderReport({ farms })))).toContain("0,3 kg");
  });

  it("says the coverage once for the report", async () => {
    const maps = [
      makeMap({ ...gfw, periodEnd: "2023-12-31" }),
      makeMap({ ...tmf, periodEnd: "2023-12-31" }),
      runap,
      upra,
    ];
    const farms = ["2025-06-15", "2025-06-15", "2023-06-30"].map((end, i) =>
      makeFarm({ id: `F0${i + 1}`, productionPeriod: { start: "2023-01-01", end } })
    );
    const summary = summaryOf(pagesText(await renderReport({ farms, maps })))!;
    expect(summary.split("cobertura incompleta").length - 1).toBe(1);
    expect(summary).toContain("las 2 capas");
    expect(summary).toContain("31 dic 2023");
    expect(summary).toContain("2 de 3 polígonos");
  });

  it("defines each count so that no polygon fits two of them", async () => {
    expect(summaryOf(pagesText(await renderReport()))).toContain(
      "Sin observaciones: todas las categorías sin observaciones (ninguna con observaciones, «Sin dato» ni «No evaluable»)."
    );
    expect(summaryOf(pagesText(await renderReport({ locale: "en" })))).toContain(
      'Without findings: every category without findings (none with findings, "No data" or "Not assessable").'
    );
  });

  it.each([1, 2, 3, 4, 5])(
    "keeps every text of the table inside its column with %i categories",
    async (count) => {
      const categories = Array.from({ length: count }, (_, i) =>
        makeCategory({
          id: `category_${i}`,
          name: { es: "Deforestación", en: "Deforestation" },
          resultLabels: {
            ok: { es: "Libre de deforestación", en: "Deforestation-free" },
            flagged: { es: "Requiere verificación", en: "Requires verification" },
          },
        })
      );
      const maps = categories.map(({ id }, i) => makeMap({ id: i + 1, categoryId: id }));
      const farms = [
        makeFarm({ id: "F01" }),
        makeFarm({ id: "CR-FINCA-00123", producer: "Hernández-Villalobos" }),
      ];
      const results = maps.map(({ id }) =>
        makeMapResults(id, { F01: 0.5, "CR-FINCA-00123": 0 })
      );
      const layout = await layoutPages(
        SummaryPage({
          summary: reportSummary(farms, results, maps, categories),
          maps,
          categories,
          t: await tFor("es"),
          language: "es",
          runId: RUN.id,
        })
      );
      expect(overflowingLines(layout)).toEqual([]);
      const lines = printedLines(layout).map(({ text }) => text);
      const idLines = lines.filter((text) => /^CR-|^\d+$/.test(text.trim()));
      expect(idLines.join("")).toContain("CR-FINCA-00123");
      if (count <= 4) expect(lines.join(" ")).toContain("VERIFICACIÓN");
    }
  );

  it("reads in English", async () => {
    const summary = summaryOf(pagesText(await renderReport({ locale: "en" })))!;
    expect(summary).toMatch(/^SUMMARY Analysis summary/);
    expect(summary).toContain("Polygons analysed");
    expect(summary).toContain("With findings");
    expect(summary).toContain("No data or not assessable");
    expect(summary).toContain("Total production");
  });

  it("is left out for one polygon and never prints the comments", async () => {
    const pages = pagesText(await renderReport({ farms: [F01] }));
    expect(pages.some((page) => /^RESUMEN/.test(page))).toBe(false);
    expect(pages[1]).toMatch(/^FICHA DEL POLÍGONO/);
    const withComment = summaryOf(
      pagesText(await renderReport({ comments: { F01: "Nota privada" } }))
    )!;
    expect(withComment).not.toContain("Nota privada");
  });
});
