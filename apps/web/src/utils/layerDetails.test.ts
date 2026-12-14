import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import { makeMap } from "@/test/factories";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { layerDetails } from "./layerDetails";

const tFor = async (locale: TestLocale) =>
  (await createTestI18n(locale)).getFixedT(locale) as TFunction;

const gfw = makeMap({
  coverage: "Global",
  source: "Hansen/UMD/Google/USGS/NASA",
  pixelSize: 30,
  periodStart: "2021-01-01",
  periodEnd: "2023-12-31",
  updateFrequency: "Anual",
  datasetVersion: "GFC-2023-v1.11",
  datasetReleaseDate: null,
});

const frontier = makeMap({
  coverage: "Colombia",
  source: "  ",
  pixelSize: 30,
  baseline: null,
  comparedAgainst: null,
  updateFrequency: null,
});

describe("layerDetails", () => {
  it("lists the seven details of a fully described layer, in order", async () => {
    const details = layerDetails(gfw, await tFor("es"), "es");
    expect(details.map(({ key }) => key)).toEqual([
      "coverage",
      "source",
      "resolution",
      "coveragePeriod",
      "updateFrequency",
      "datasetVersion",
      "datasetReleaseDate",
    ]);
    const value = (key: string) => details.find((d) => d.key === key)?.value;
    expect(value("resolution")).toBe("30 × 30 m");
    expect(value("coveragePeriod")).toBe("2021–2023");
    expect(value("datasetVersion")).toBe("GFC-2023-v1.11");
    expect(value("datasetReleaseDate")).toBe("No informada por la fuente");
  });

  it("leaves out what a layer without years, dates or a source does not know", async () => {
    const details = layerDetails(frontier, await tFor("es"), "es");
    expect(details.map(({ key }) => key)).toEqual([
      "coverage",
      "resolution",
      "datasetVersion",
      "datasetReleaseDate",
    ]);
  });

  it("formats the release date in the language", async () => {
    const map = makeMap({ datasetReleaseDate: "2024-04-15" });
    const details = layerDetails(map, await tFor("en"), "en");
    expect(details.find((d) => d.key === "datasetReleaseDate")?.value).toBe(
      "15 Apr 2024"
    );
  });

  it("keeps the dataset version row, as not reported, when it is unknown", async () => {
    const details = layerDetails(frontier, await tFor("es"), "es");
    expect(details.find((d) => d.key === "datasetVersion")).toEqual({
      key: "datasetVersion",
      label: "Versión del dataset",
      value: "No informada por la fuente",
    });
  });
});
