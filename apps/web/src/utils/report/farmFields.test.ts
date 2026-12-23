import { describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { makeFarm } from "@/test/factories";
import type {
  CustomUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import {
  customFieldValues,
  printedPeriod,
  productionCoverageEnd,
  reportFieldPlan,
} from "./farmFields";

const DEFAULTS = defaultFields as UploadField[];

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

describe("reportFieldPlan", () => {
  it.each([null, undefined])("prints today's report with %s", (fields) => {
    expect(reportFieldPlan(fields, "es")).toEqual({
      region: { inReport: true, label: null },
      association: { inReport: true, label: null },
      documents: { inReport: true },
      cropType: { inReport: true },
      production: { inReport: true },
      productionDate: { inReport: true },
      productionDateEnd: { inReport: true },
      custom: [],
    });
  });

  it.each(["es", "en"])(
    "keeps the report's own names with the default fields in %s",
    (language) => {
      expect(reportFieldPlan(DEFAULTS, language)).toEqual({
        region: { inReport: true, label: null },
        association: { inReport: true, label: null },
        documents: { inReport: true },
        cropType: { inReport: true },
        production: { inReport: true },
        productionDate: { inReport: true },
        productionDateEnd: { inReport: true },
        custom: [],
      });
    }
  );

  it("leaves out a disabled builtin and one kept out of the report", () => {
    const plan = reportFieldPlan(
      withBuiltin("production", { enabled: false, inReport: false }).map(
        (field) =>
          field.id === "region" ? { ...field, inReport: false } : field
      ),
      "es"
    );
    expect(plan.region.inReport).toBe(false);
    expect(plan.production.inReport).toBe(false);
    expect(plan.association.inReport).toBe(true);
  });

  it("prints a country's own label in the report's language", () => {
    const fields = withBuiltin("region", {
      label: { es: "Departamento", en: "Department" },
    });
    expect(reportFieldPlan(fields, "es").region.label).toBe("Departamento");
    expect(reportFieldPlan(fields, "en").region.label).toBe("Department");
  });

  it.each([
    "region",
    "association",
    "cropType",
    "production",
    "productionDate",
    "productionDateEnd",
  ] as const)(
    "counts a %s missing from the list as in the report",
    (id) => {
      const plan = reportFieldPlan(
        DEFAULTS.filter((field) => field.id !== id),
        "es"
      );
      expect(plan[id].inReport).toBe(true);
    }
  );

  it("keeps the configuration's order and drops the fields out of the report", () => {
    const plan = reportFieldPlan(
      [
        ...DEFAULTS,
        custom("b", "text"),
        custom("hidden", "text", { inReport: false }),
        custom("off", "text", { enabled: false, inReport: false }),
        custom("a", "text"),
      ],
      "es"
    );
    expect(plan.custom.map(({ id }) => id)).toEqual(["b", "a"]);
  });
});

describe("the report's production fields", () => {
  it.each(["cropType", "production", "productionDate", "productionDateEnd"] as const)(
    "leaves %s out when its flag is off or it is disabled",
    (id) => {
      expect(
        reportFieldPlan(withBuiltin(id, { inReport: false }), "es")[id].inReport
      ).toBe(false);
      expect(
        reportFieldPlan(withBuiltin(id, { enabled: false }), "es")[id].inReport
      ).toBe(false);
      expect(reportFieldPlan(DEFAULTS, "es")[id].inReport).toBe(true);
    }
  );

  it("keeps the documents in the report whatever the stored flags say", () => {
    const plan = reportFieldPlan(
      withBuiltin("documents", { enabled: false, inReport: false }),
      "es"
    );
    expect(plan.documents.inReport).toBe(true);
  });
});

describe("printedPeriod", () => {
  const range = makeFarm({
    productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
  });
  const planOf = (id?: string) =>
    reportFieldPlan(id ? withBuiltin(id, { inReport: false }) : DEFAULTS, "es");

  it("is the farm's period with the default fields", () => {
    expect(printedPeriod(range, planOf())).toEqual({
      start: "2024-01-01",
      end: "2024-06-30",
    });
  });

  it("is null for a farm without a period", () => {
    const farm = makeFarm({ productionPeriod: null });
    expect(printedPeriod(farm, planOf())).toBeNull();
  });

  it("is null when the production date is out of the report", () => {
    expect(printedPeriod(range, planOf("productionDate"))).toBeNull();
  });

  it("is the start day only when the end date is out of the report", () => {
    expect(printedPeriod(range, planOf("productionDateEnd"))).toEqual({
      start: "2024-01-01",
      end: "2024-01-01",
    });
  });

  it("is null without fields only for a farm without a period", () => {
    const plan = reportFieldPlan(null, "es");
    expect(printedPeriod(range, plan)).not.toBeNull();
    expect(printedPeriod(makeFarm({ productionPeriod: null }), plan)).toBeNull();
  });
});

describe("productionCoverageEnd", () => {
  const range = makeFarm({
    productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
  });
  const planOf = (id?: string) =>
    reportFieldPlan(id ? withBuiltin(id, { inReport: false }) : DEFAULTS, "es");

  it("is the farm's real end, also when the end date is out of the report", () => {
    expect(productionCoverageEnd(range, planOf())).toBe("2024-06-30");
    expect(productionCoverageEnd(range, planOf("productionDateEnd"))).toBe(
      "2024-06-30"
    );
  });

  it("is null without a period or when the production date is out of the report", () => {
    expect(
      productionCoverageEnd(makeFarm({ productionPeriod: null }), planOf())
    ).toBeNull();
    expect(productionCoverageEnd(range, planOf("productionDate"))).toBeNull();
  });
});

describe("customFieldValues", () => {
  const values = (
    attributes: Record<string, string | number>,
    fields: CustomUploadField[],
    language = "es"
  ) =>
    customFieldValues(
      makeFarm({ attributes }),
      reportFieldPlan([...DEFAULTS, ...fields], language),
      language
    );

  it("drops a missing, a null and a blank value", () => {
    const fields = [
      custom("missing", "text"),
      custom("nul", "text"),
      custom("blank", "text"),
      custom("kept", "text"),
    ];
    const result = values(
      {
        nul: null as unknown as string,
        blank: "  ",
        kept: "x",
      },
      fields
    );
    expect(result.map(({ field }) => field.id)).toEqual(["kept"]);
  });

  it("labels each value in the report's language", () => {
    const fields = [custom("a", "text")];
    expect(values({ a: "x" }, fields, "es")[0].label).toBe("Campo a");
    expect(values({ a: "x" }, fields, "en")[0].label).toBe("Field a");
  });

  it("prints a number with the language's separators", () => {
    const fields = [custom("n", "number")];
    expect(values({ n: 1234.5 }, fields, "es")[0].value).toEqual({
      kind: "text",
      text: "1.234,5",
    });
    expect(values({ n: 1234.5 }, fields, "en")[0].value).toEqual({
      kind: "text",
      text: "1,234.5",
    });
  });

  it("prints a number that arrives as text as it is", () => {
    const fields = [custom("n", "number")];
    expect(values({ n: "1234,5 ha" }, fields, "es")[0].value).toEqual({
      kind: "text",
      text: "1234,5 ha",
    });
  });

  it("prints a date as the report's dates", () => {
    const fields = [custom("d", "date")];
    expect(values({ d: "2024-03-15" }, fields, "es")[0].value).toEqual({
      kind: "text",
      text: "15 mar 2024",
    });
    expect(values({ d: "2024-03-15" }, fields, "en")[0].value).toEqual({
      kind: "text",
      text: "15 Mar 2024",
    });
  });

  it("returns a link as its URL and a text as written", () => {
    const fields = [custom("l", "link"), custom("t", "text")];
    const [link, text] = values(
      { l: "https://example.org/a", t: "Hola" },
      fields
    );
    expect(link.value).toEqual({ kind: "link", url: "https://example.org/a" });
    expect(text.value).toEqual({ kind: "text", text: "Hola" });
  });
});
