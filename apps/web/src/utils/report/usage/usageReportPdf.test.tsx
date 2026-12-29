import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { UsageBlock, UsageReport } from "@/api/adminUsage";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { layoutPages, printedLines } from "@/test/pdfLayout";
import { UsageReportPage, usageReportFileName } from "./usageReportPdf";

const block = (overrides: Partial<UsageBlock> = {}): UsageBlock => ({
  sessions: 0,
  upload: {
    ok: 0,
    errors: { invalid_input: 0, server_error: 0 },
    sessions: 0,
    farms: 0,
    polygons: 0,
    points: 0,
    avgFarmsPerUpload: null,
  },
  validation: {
    ok: 0,
    errors: { invalid_input: 0, server_error: 0 },
    sessions: 0,
    farms: 0,
    invalidFarms: 0,
  },
  analysis: { ok: 0, errors: { invalid_input: 0, server_error: 0 }, sessions: 0, farms: 0 },
  reports: {
    requested: 0,
    requestedSessions: 0,
    downloaded: { pdf: 0, zip: 0 },
    downloadErrors: 0,
    farmsDownloaded: 0,
    shared: 0,
    shareErrors: 0,
  },
  ...overrides,
});

const busy = block({
  sessions: 12340,
  upload: {
    ok: 700,
    errors: { invalid_input: 11, server_error: 2 },
    sessions: 6170,
    farms: 2100,
    polygons: 2000,
    points: 100,
    avgFarmsPerUpload: 3.5,
  },
  analysis: {
    ok: 400,
    errors: { invalid_input: 0, server_error: 7 },
    sessions: 300,
    farms: 900,
  },
  reports: {
    requested: 250,
    requestedSessions: 123,
    downloaded: { pdf: 150, zip: 40 },
    downloadErrors: 5,
    farmsDownloaded: 600,
    shared: 4,
    shareErrors: 1,
  },
});

const report = (overrides: Partial<UsageReport> = {}): UsageReport => ({
  from: "2026-11-01",
  to: "2026-11-30",
  totals: busy,
  byCountry: [
    { ...busy, sessions: 10000, country: "CR" },
    { ...block({ sessions: 2340 }), country: "unknown" },
  ],
  weekly: [
    { ...busy, sessions: 500, weekStart: "2026-11-02" },
    { ...busy, sessions: 400, weekStart: "2026-11-09" },
    { ...block(), weekStart: "2026-11-16" },
  ],
  sources: { server: ["upload", "validation", "analysis"], browser: ["reports"] },
  country: null,
  countries: ["CR", "unknown"],
  ...overrides,
});

const generatedAt = new Date(2026, 11, 2, 12);

const textOf = async (
  locale: TestLocale,
  data: UsageReport,
  country: string | null
) => {
  const t = (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  const names: Record<string, string> = {
    CR: "Costa Rica",
    unknown: locale === "en" ? "Unknown country" : "País desconocido",
  };
  const lines = printedLines(
    await layoutPages(
      <UsageReportPage
        report={data}
        country={country}
        countryName={(code) => names[code] ?? code}
        t={t}
        language={locale}
        generatedAt={generatedAt}
      />
    )
  );
  return lines.map(({ text }) => text.trim());
};

describe("UsageReportPage", () => {
  it("prints the header, totals, charts' numbers, weeks and countries in English", async () => {
    const lines = await textOf("en", report(), null);

    expect(lines).toContain("Monbo usage");
    expect(lines).toContain("All countries");
    expect(lines).toContain("From November 1st, 2026 to November 30th, 2026");
    expect(lines).toContain("Generated on December 2nd, 2026");
    expect(lines).toContain("12,340");
    expect(lines).toContain("12,340 · 100%");
    expect(lines).toContain("6,170 · 50%");
    expect(lines).toContain("11");
    expect(lines).toContain("November 9th, 2026");
    expect(lines).toContain("Unknown country");
    expect(lines).toContain("81%");
    expect(lines.join(" ")).toContain("150 as one PDF · 40 as a ZIP · 4 shared");
    expect(lines).toContain("19%");
  });

  it("prints Spanish and a single country without the country table", async () => {
    const lines = await textOf("es", report({ country: "CR" }), "CR");

    expect(lines).toContain("Uso de Monbo");
    expect(lines).toContain("Costa Rica");
    expect(lines).toContain("12.340");
    expect(lines.join(" ")).toContain("150 en un PDF · 40 en un ZIP · 4 compartidos");
    expect(lines).not.toContain("País desconocido");
    expect(lines).not.toContain("Detalle por país");
  });

  it("says there is no usage, with zero totals and no charts, for an empty range", async () => {
    const lines = await textOf(
      "en",
      report({
        totals: block(),
        byCountry: [],
        weekly: [{ ...block(), weekStart: "2026-11-02" }],
      }),
      null
    );

    expect(lines).toContain("There is no usage in this range.");
    expect(lines.some((line) => line.startsWith("— farms"))).toBe(true);
    expect(lines).toContain("0");
    expect(lines).not.toContain("Usage funnel");
    expect(lines).not.toContain("Sessions per week");
  });
});

describe("UsageReportPage without sessions", () => {
  it("keeps the sections when events have no session", async () => {
    const withUploads = block({ upload: { ...busy.upload, ok: 3 } });
    const lines = await textOf(
      "en",
      report({
        totals: withUploads,
        byCountry: [],
        weekly: [{ ...withUploads, weekStart: "2026-11-02" }],
      }),
      null
    );

    expect(lines).not.toContain("There is no usage in this range.");
    expect(lines).toContain("Usage funnel");
    expect(lines).toContain("Sessions per week");
  });
});

describe("UsageReportPage notes", () => {
  it("does not mention every country in a single-country PDF", async () => {
    const lines = await textOf("en", report({ country: "CR" }), "CR");
    const all = lines.join(" ").toLowerCase();

    expect(all).not.toContain("all countries");
    expect(all).not.toContain("every country");
    expect(all).not.toContain("several countries");
    expect(all).toContain("browser sessions, not people");
  });

  it("explains sessions across countries only in the all-countries PDF", async () => {
    const lines = (await textOf("en", report(), null)).join(" ");

    expect(lines).toContain("counts in each one");
  });
});

describe("usageReportFileName", () => {
  it("names the range, and the country when there is one", () => {
    expect(usageReportFileName("2026-11-01", "2026-11-30", null)).toBe(
      "monbo-usage_2026-11-01_2026-11-30.pdf"
    );
    expect(usageReportFileName("2026-11-01", "2026-11-30", "PE")).toBe(
      "monbo-usage_2026-11-01_2026-11-30_PE.pdf"
    );
  });
});
