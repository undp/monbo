import { describe, expect, it } from "vitest";
import { makeCategory, makeFrontierCategory, makeMap } from "@/test/factories";
import { categoryRule, classifyResult } from "./layerResults";
import {
  plotVerdict,
  verdictLayerName,
  verdictPeriod,
  type PlotVerdictLayer,
} from "./plotVerdict";

const deforestation = makeCategory({ thresholdPercentage: 0 });
const frontier = makeFrontierCategory();

const layer = (
  value: number | null,
  category: typeof deforestation | null = deforestation,
  id = 1
): PlotVerdictLayer => ({
  map: makeMap({ id, alias: `L${id}` }),
  category,
  resultClass: classifyResult(value, category && categoryRule(category)),
});

const verdictOf = (values: (number | null)[]) =>
  plotVerdict(values.map((value, index) => layer(value, deforestation, index + 1)))
    ?.resultClass;

describe("plotVerdict", () => {
  it("is ok when every temporal layer is ok", () => {
    expect(verdictOf([0, 0])).toBe("ok");
  });

  it("flags any loss, however small, and layers that disagree", () => {
    expect(verdictOf([0.000001])).toBe("flagged");
    expect(verdictOf([0, 0.002])).toBe("flagged");
    expect(verdictOf([0.591, 0.373])).toBe("flagged");
  });

  it("is unknown with missing data and no loss, and flagged with loss", () => {
    expect(verdictOf([null, 0])).toBe("unknown");
    expect(verdictOf([null, 0.05])).toBe("flagged");
  });

  it("ignores the layers of a non-temporal category", () => {
    const verdict = plotVerdict([
      layer(0, deforestation, 1),
      layer(0, deforestation, 2),
      layer(0.2, frontier, 3),
    ]);
    expect(verdict?.resultClass).toBe("ok");
    expect(verdict?.layers.map(({ map }) => map.id)).toEqual([1, 2]);
  });

  it("is unknown when a layer's category is unknown, even next to ok layers", () => {
    expect(plotVerdict([layer(0, deforestation, 1), layer(0, null, 2)])?.resultClass).toBe(
      "unknown"
    );
  });

  it("has no verdict without a temporal or unknown-category layer", () => {
    expect(plotVerdict([layer(0, frontier)])).toBeNull();
    expect(plotVerdict([])).toBeNull();
  });
});

describe("verdictPeriod", () => {
  const covering = (periodStart: string | null, periodEnd: string | null) => ({
    map: makeMap({ periodStart, periodEnd }),
  });

  it("is one range when every layer covers the same years", () => {
    expect(
      verdictPeriod([
        covering("2021-01-01", "2023-12-31"),
        covering("2021-06-30", "2023-01-01"),
      ])
    ).toEqual({ periods: ["2021–2023", "2021–2023"], same: true });
  });

  it("keeps each layer's range when they differ", () => {
    expect(
      verdictPeriod([
        covering("2021-01-01", "2023-12-31"),
        covering("2021-01-01", "2024-12-31"),
      ])
    ).toEqual({ periods: ["2021–2023", "2021–2024"], same: false });
  });

  it("gives null, never a year, to a layer without a period", () => {
    expect(
      verdictPeriod([covering("2021-01-01", null), covering("2021-01-01", "2023-12-31")])
    ).toEqual({ periods: [null, "2021–2023"], same: false });
  });
});

describe("verdictLayerName", () => {
  const nameOf = (alias: string, name = "Name") =>
    verdictLayerName(makeMap({ alias, name }));

  it("drops the alias's trailing year range", () => {
    expect(nameOf("GFW 2020-2023")).toBe("GFW");
    expect(nameOf("IDEAM 2020–2023")).toBe("IDEAM");
  });

  it("keeps a label without one, or that is only a range", () => {
    expect(nameOf("GFW")).toBe("GFW");
    expect(nameOf("2020-2023")).toBe("2020-2023");
  });
});
