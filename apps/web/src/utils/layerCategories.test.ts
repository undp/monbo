import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { createTestI18n } from "@/test/i18n";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
} from "@/test/factories";
import {
  categoryLayerName,
  findingPercentCell,
  layerResult,
  layerResultColumns,
} from "./layerCategories";

const tFor = async (locale: "es" | "en") =>
  (await createTestI18n(locale)).getFixedT(locale) as TFunction;

const deforestation = makeCategory({ thresholdPercentage: 2 });
const frontier = makeFrontierCategory();

describe("layerResult", () => {
  it("reads a required category by what lies outside its layer", async () => {
    const t = await tFor("es");
    const result = layerResult(0.82, frontier, t, "es", null);
    expect(result.resultClass).toBe("flagged");
    expect(result.finding).toBeCloseTo(0.18);
    expect(result.label).toBe("Fuera de la frontera agrícola");

    expect(layerResult(1, frontier, t, "es", null)).toMatchObject({
      resultClass: "ok",
      finding: 0,
      label: "Dentro de la frontera agrícola",
    });
  });

  it("shows the share inside a required layer whatever the result", async () => {
    const t = await tFor("es");
    expect(layerResult(1, frontier, t, "es", null)).toMatchObject({
      shareSide: "inside",
      shareText: "100%",
      shareLabel: "100% dentro",
    });
    expect(layerResult(1 - 5e-12, frontier, t, "es", null)).toMatchObject({
      resultClass: "ok",
      shareSide: "inside",
      shareText: "100%",
    });
    expect(layerResult(0.82, frontier, t, "es", null)).toMatchObject({
      resultClass: "flagged",
      shareSide: "inside",
      shareText: "82%",
      shareLabel: "82% dentro",
    });
    expect(layerResult(0, frontier, t, "es", null)).toMatchObject({
      resultClass: "flagged",
      shareLabel: "0% dentro",
    });
  });

  it("never reads a flagged share inside as enough", async () => {
    const t = await tFor("es");
    const strict = makeFrontierCategory({ thresholdPercentage: 0 });
    // 94.96% inside, when at least 95% is asked for
    expect(layerResult(0.9496, frontier, t, "es", null)).toMatchObject({
      resultClass: "flagged",
      shareLabel: "< 95% dentro",
    });
    expect(layerResult(0.9996, strict, t, "es", null)).toMatchObject({
      resultClass: "flagged",
      shareLabel: "> 99,9% dentro",
    });
  });

  it("names the share in the result's language, not the interface's", async () => {
    const t = await tFor("es");
    expect(layerResult(0.825, frontier, t, "en", null).shareLabel).toBe("82.5% inside");
  });

  it("shows the finding for an avoid layer and keeps the no data texts", async () => {
    const t = await tFor("es");
    expect(layerResult(0.18, deforestation, t, "es", null)).toMatchObject({
      shareSide: "finding",
      shareText: "18%",
      shareLabel: "18%",
    });
    expect(layerResult(null, frontier, t, "es", null)).toMatchObject({
      shareSide: "finding",
      shareText: "Sin dato",
    });
    expect(
      layerResult(1, frontier, t, "es", { farmArea: 40, pixelSize: 30 })
    ).toMatchObject({ shareSide: "finding", shareText: "No evaluable a 30 m" });
  });

  it("uses the category's labels in the report's language", async () => {
    const t = await tFor("en");
    expect(layerResult(0.01, deforestation, t, "en", null)).toMatchObject({
      resultClass: "ok",
      shareText: "< 2%",
      label: "Deforestation-free",
    });
    expect(layerResult(0.05, deforestation, t, "en", null)).toMatchObject({
      resultClass: "flagged",
      shareText: "5%",
      label: "With deforestation",
    });
  });

  it("never reads a finding below the whole farm as 100% in the report and exports", async () => {
    const t = await tFor("es");
    expect(layerResult(0.9995, deforestation, t, "es", null)).toMatchObject({
      resultClass: "flagged",
      shareText: "> 99,9%",
    });
  });

  it("says No data for a null or missing result", async () => {
    const t = await tFor("es");
    for (const value of [null, undefined]) {
      expect(layerResult(value, deforestation, t, "es", null)).toEqual({
        resultClass: "unknown",
        finding: null,
        shareSide: "finding",
        shareText: "Sin dato",
        shareLabel: "Sin dato",
        label: "Sin dato",
        notAssessableAt: null,
      });
    }
  });

  it("never classifies a layer without a known category", async () => {
    const t = await tFor("en");
    expect(layerResult(0.5, null, t, "en", null)).toEqual({
      resultClass: "unknown",
      finding: null,
      shareSide: "finding",
      shareText: "No data",
      shareLabel: "No data",
      label: "No data",
      notAssessableAt: null,
    });
  });

  it("is not assessable for a farm smaller than one pixel of the layer", async () => {
    const scale = { farmArea: 40, pixelSize: 30 };
    const es = await tFor("es");
    for (const value of [0, 1]) {
      expect(layerResult(value, deforestation, es, "es", scale)).toEqual({
        resultClass: "unknown",
        finding: null,
        shareSide: "finding",
        shareText: "No evaluable a 30 m",
        shareLabel: "No evaluable a 30 m",
        label: "No evaluable a 30 m",
        notAssessableAt: 30,
      });
    }
    const en = await tFor("en");
    expect(layerResult(0, deforestation, en, "en", scale)).toMatchObject({
      resultClass: "unknown",
      label: "Not assessable at 30 m",
    });
  });

  it("reads the same farm as assessable on a finer layer", async () => {
    const t = await tFor("es");
    expect(
      layerResult(0, deforestation, t, "es", { farmArea: 400, pixelSize: 10 })
    ).toMatchObject({ resultClass: "ok", notAssessableAt: null });
  });
});

describe("layerResultColumns", () => {
  it("reads each farm with its own area against the layer's pixel", async () => {
    const t = await tFor("es");
    const [column] = layerResultColumns(
      [makeMapResults(1, { S: 0, M: 0 })],
      [makeMap({ id: 1, pixelSize: 30 })],
      [deforestation],
      t,
      "es"
    );
    const farmOf = (id: string, area: number) =>
      makeFarm({ id, polygon: { ...makeFarm().polygon, area } });
    expect(column.result(farmOf("S", 40))).toMatchObject({
      resultClass: "unknown",
      label: "No evaluable a 30 m",
      notAssessableAt: 30,
    });
    expect(column.result(farmOf("M", 900))).toMatchObject({
      resultClass: "ok",
      notAssessableAt: null,
    });
  });
});

describe("layerResultColumns share", () => {
  it("is the part inside for a required category, the finding for the rest", async () => {
    const t = await tFor("es");
    const columns = layerResultColumns(
      [makeMapResults(1, { A: 1, B: 0.82, C: null, D: 1 - 5e-11, E: 4e-7 }), makeMapResults(2, { A: 0.18 })],
      [
        makeMap({ id: 1, alias: "UPRA", categoryId: "agricultural_frontier" }),
        makeMap({ id: 2, alias: "GFW" }),
      ],
      [deforestation, frontier],
      t,
      "es"
    );
    const [avoid, required] = columns;
    expect(avoid.shareHeader).toBe("Deforestación · GFW — % hallazgo");
    expect(required.shareHeader).toBe("Frontera agrícola · UPRA — % dentro de la capa");
    const farm = (id: string) => makeFarm({ id });
    expect(required.share(farm("A"))).toEqual({ cell: 100, text: "100%" });
    expect(required.share(farm("B"))).toEqual({ cell: 82, text: "82%" });
    // Fully covered but for the rounding of its pixels' slivers
    expect(required.share(farm("D"))).toEqual({ cell: 100, text: "100%" });
    // Without the noise of subtracting twice (0.0000400000000012)
    expect(required.share(farm("E"))).toEqual({ cell: 0.00004, text: "< 0,1%" });
    expect(required.share(farm("C"))).toEqual({ cell: "Sin dato", text: "Sin dato" });
    expect(avoid.share(farm("A"))).toEqual({ cell: 18, text: "18%" });
  });

  it("keeps the finding for a layer without a known category", async () => {
    const t = await tFor("es");
    const [column] = layerResultColumns(
      [makeMapResults(1, { A: 0.5 })],
      [makeMap({ id: 1, alias: "X", categoryId: "gone" })],
      [deforestation],
      t,
      "es"
    );
    expect(column.shareHeader).toBe("Sin categoría · X — % hallazgo");
    expect(column.share(makeFarm({ id: "A" }))).toEqual({
      cell: "Sin dato",
      text: "Sin dato",
    });
  });
});

describe("layerResultColumns with colliding headers", () => {
  it("tells apart two layers with the same acronym and no period by their id", async () => {
    const t = await tFor("es");
    const columns = layerResultColumns(
      [makeMapResults(1, { F: 0 }), makeMapResults(2, { F: 0 }), makeMapResults(3, { F: 0 })],
      [
        makeMap({ id: 1, alias: "MAATE" }),
        makeMap({ id: 2, alias: "MAATE" }),
        makeMap({ id: 3, alias: "GFW" }),
      ],
      [deforestation],
      t,
      "es"
    );
    expect(columns.map(({ shareHeader }) => shareHeader)).toEqual([
      "Deforestación · MAATE #1 — % hallazgo",
      "Deforestación · MAATE #2 — % hallazgo",
      "Deforestación · GFW — % hallazgo",
    ]);
    expect(new Set(columns.map(({ resultHeader }) => resultHeader)).size).toBe(3);
  });
});

describe("categoryLayerName", () => {
  it("names the category and the layer, unescaped", async () => {
    const t = await tFor("es");
    const layer = makeMap({ name: "UPRA & MADR", alias: "UPRA & MADR" });
    expect(categoryLayerName(layer, frontier, t, "es")).toBe(
      "Frontera agrícola · UPRA & MADR"
    );
    expect(categoryLayerName(layer, null, t, "es")).toBe(
      "Sin categoría · UPRA & MADR"
    );
  });
});

describe("categoryLayerName with a period", () => {
  it("carries the coverage years of the layer", async () => {
    const t = await tFor("es");
    const layer = makeMap({
      name: "Global Forest Watch",
      alias: "GFW",
      periodStart: "2021-01-01",
      periodEnd: "2023-12-31",
    });
    expect(categoryLayerName(layer, deforestation, t, "es")).toBe(
      "Deforestación · GFW 2021–2023"
    );
  });
});

describe("findingPercentCell", () => {
  it("is the finding in percent, without floating-point noise", async () => {
    const t = await tFor("es");
    // 1 − 0.82 is 0.18000000000000005
    expect(findingPercentCell(layerResult(0.82, frontier, t, "es", null))).toBe(18);
    expect(findingPercentCell(layerResult(0.977, deforestation, t, "es", null))).toBe(97.7);
    expect(findingPercentCell(layerResult(0.000015, deforestation, t, "es", null))).toBe(
      0.0015
    );
  });

  it("never writes a flagged finding as 0", async () => {
    const t = await tFor("es");
    const zeroThreshold = makeCategory({ thresholdPercentage: 0 });
    const tiny = layerResult(0.0000004, zeroThreshold, t, "es", null);
    expect(tiny.resultClass).toBe("flagged");
    expect(findingPercentCell(tiny)).toBe(0.00004);
    expect(
      findingPercentCell(layerResult(0.0000001, zeroThreshold, t, "es", null))
    ).toBe(0.00001);
  });

  it("is No data, as text, without a result", async () => {
    const t = await tFor("en");
    expect(findingPercentCell(layerResult(null, deforestation, t, "en", null))).toBe(
      "No data"
    );
  });
});
