import { describe, expect, it } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { makeCategory, makeFrontierCategory, makeMap } from "@/test/factories";
import { categoryRule, classifyResult } from "./layerResults";
import {
  notAssessableGroups,
  plotVerdict,
  verdictLayerNames,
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
  resultClass: classifyResult(value, category && categoryRule(category), null),
  notAssessableAt: null,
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
  const periodsOf = async (...layers: ReturnType<typeof covering>[]) => {
    const i18n = await createTestI18n("es");
    return verdictPeriod(layers, i18n.t);
  };

  it("is one range when every layer covers the same years", async () => {
    expect(
      await periodsOf(
        covering("2021-01-01", "2023-12-31"),
        covering("2021-06-30", "2023-01-01")
      )
    ).toEqual({ periods: ["2021–2023", "2021–2023"], same: true });
  });

  it("keeps each layer's range when they differ", async () => {
    expect(
      await periodsOf(
        covering("2021-01-01", "2023-12-31"),
        covering("2021-01-01", "2024-12-31")
      )
    ).toEqual({ periods: ["2021–2023", "2021–2024"], same: false });
  });

  it("words a layer with only one end as in lower case for a sentence", async () => {
    expect(
      await periodsOf(
        covering("2021-01-01", null),
        covering(null, "2023-12-31"),
        covering("2021-01-01", "2023-12-31")
      )
    ).toEqual({
      periods: ["desde 2021", "hasta 2023", "2021–2023"],
      same: false,
    });
  });

  it("says the period is not reported, never a year, to a layer without a coverage period", async () => {
    expect(
      await periodsOf(
        covering(null, null),
        { map: makeMap({ baseline: null, comparedAgainst: null, contentDate: "2024-05-01" }) },
        covering("2021-01-01", "2023-12-31")
      )
    ).toEqual({
      periods: ["período no informado por la fuente", "período no informado por la fuente", "2021–2023"],
      same: false,
    });
  });
});

describe("verdictLayerNames", () => {
  const namesOf = (...aliases: string[]) =>
    verdictLayerNames(
      aliases.map((alias, i) => ({ map: makeMap({ id: i + 1, alias, name: "Name" }) }))
    );

  it("drops the alias's trailing year range", () => {
    expect(namesOf("GFW 2020-2023")).toEqual(["GFW"]);
    expect(namesOf("IDEAM 2020–2023")).toEqual(["IDEAM"]);
  });

  it("keeps a label without one, or that is only a range", () => {
    expect(namesOf("GFW")).toEqual(["GFW"]);
    expect(namesOf("2020-2023")).toEqual(["2020-2023"]);
  });

  it("keeps the full alias of layers that would share a name", () => {
    expect(namesOf("MAATE 2020-2022", "MAATE 2020-2023")).toEqual([
      "MAATE 2020-2022",
      "MAATE 2020-2023",
    ]);
    expect(namesOf("GFW 2020-2023", "MAATE 2020-2022", "MAATE 2020-2023")).toEqual([
      "GFW",
      "MAATE 2020-2022",
      "MAATE 2020-2023",
    ]);
  });

  it("strips the years of the layers whose name stays unique", () => {
    expect(namesOf("GFW 2020-2023", "MAATE 2020-2022")).toEqual(["GFW", "MAATE"]);
  });
});

describe("notAssessableGroups", () => {
  const notAssessable = (
    id: number,
    alias: string,
    size: number | null
  ): PlotVerdictLayer => ({
    ...layer(0, deforestation, id),
    map: makeMap({ id, alias }),
    notAssessableAt: size,
  });

  it("groups the layers of the same pixel size, by name", () => {
    expect(
      notAssessableGroups([
        notAssessable(1, "GFW", 30),
        notAssessable(2, "TMF", 30),
      ])
    ).toEqual([{ size: 30, names: ["GFW", "TMF"] }]);
  });

  it("lists the smaller pixel size first", () => {
    expect(
      notAssessableGroups([
        notAssessable(1, "GFW", 30),
        notAssessable(2, "TMF", 10),
      ])
    ).toEqual([
      { size: 10, names: ["TMF"] },
      { size: 30, names: ["GFW"] },
    ]);
  });

  it("is empty when no layer is not assessable", () => {
    expect(notAssessableGroups([notAssessable(1, "GFW", null)])).toEqual([]);
  });
});
