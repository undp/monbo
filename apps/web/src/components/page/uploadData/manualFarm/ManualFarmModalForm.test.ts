import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import { makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import {
  emptyValues,
  fieldLabel,
  formLayout,
  missingFields,
  positiveNumberError,
  rowToValues,
  unitChoiceOf,
  validateManualFarm,
} from "./ManualFarmModalForm";

describe.each(TIME_ZONES)("a manual farm's production dates in %s", (zone) => {
  inTimeZone(zone);

  const validate = async (dates: {
    productionDate: string;
    productionDateEnd?: string;
  }) => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    return validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
        ...dates,
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language: "es",
    });
  };

  it("is the day picked in the date input, with no end", async () => {
    const { row, fieldErrors } = await validate({
      productionDate: "2025-01-15",
    });

    expect(fieldErrors).toEqual({});
    expect(row!.productionDate).toBe("2025-01-15");
    expect(row!.productionDateEnd).toBeNull();
  });

  it("keeps both days of a range", async () => {
    const { row } = await validate({
      productionDate: "2024-01-01",
      productionDateEnd: "2024-06-30",
    });

    expect(row!.productionDate).toBe("2024-01-01");
    expect(row!.productionDateEnd).toBe("2024-06-30");
  });

  it("marks an end before the start and makes no row", async () => {
    const { row, fieldErrors } = await validate({
      productionDate: "2024-06-30",
      productionDateEnd: "2024-01-01",
    });

    expect(fieldErrors.productionDateEnd).toBe("beforeStart");
    expect(row).toBeNull();
  });

  it("loads a row's days into the form, and an ISO instant as its local day", () => {
    const base = { documents: [] } as unknown as FarmRow;
    expect(
      rowToValues(
        {
          ...base,
          productionDate: "2025-01-15",
          productionDateEnd: "2025-03-01",
        },
        "es"
      )
    ).toMatchObject({
      productionDate: "2025-01-15",
      productionDateEnd: "2025-03-01",
    });
    expect(
      rowToValues(
        { ...base, productionDate: new Date(2024, 4, 1).toISOString() },
        "es"
      )
    ).toMatchObject({ productionDate: "2024-05-01", productionDateEnd: "" });
  });
});

describe("a manual farm's numbers in the page language", () => {
  const validate = async (
    language: "es" | "en",
    patch: { productionQuantity?: string; area?: string }
  ) => {
    const t = (await createTestI18n(language)).getFixedT(language) as TFunction;
    return validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionDate: "2025-01-15",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
        ...patch,
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language,
    });
  };

  it("reads a decimal comma as the area in Spanish", async () => {
    const { row, fieldErrors } = await validate("es", { area: "3,5" });
    expect(fieldErrors).toEqual({});
    expect(row!.area).toBe(3.5);
  });

  it.each(["9".repeat(400), "0", "-3"])(
    "refuses an area of %j as not positive and finite",
    async (area) => {
      const { row, fieldErrors } = await validate("es", { area });
      expect(fieldErrors.area).toBe("positive");
      expect(row).toBeNull();
    }
  );

  it("rejects a decimal point in Spanish, saying decimals take a comma", async () => {
    const { row, fieldErrors } = await validate("es", { productionQuantity: "3.5" });
    expect(fieldErrors.productionQuantity).toBe("number");
    expect(row).toBeNull();
  });

  it("reads thousands with a comma and decimals with a point in English", async () => {
    const { row } = await validate("en", { productionQuantity: "1,234.5" });
    expect(row!.productionQuantity).toBe(1234.5);
  });

  it("shows a listed point's area in the page language", () => {
    const row = {
      geometryType: "Point",
      area: 2.5,
      documents: [],
    } as unknown as FarmRow;
    expect(rowToValues(row, "es").area).toBe("2,5");
    expect(rowToValues(row, "en").area).toBe("2.5");
  });
});

describe("positiveNumberError", () => {
  it.each([
    ["  ", "es", "required"],
    ["abc", "es", "number"],
    ["0", "es", "positive"],
    ["-3", "es", "positive"],
    ["2,5", "es", null],
    ["2.5", "en", null],
  ])("answers %j in %s with %s", (text, language, expected) => {
    expect(positiveNumberError(text, language)).toBe(expected);
  });
});

describe("missingFields", () => {
  it("lists the five mandatory fields, in order, for an empty form", () => {
    expect(missingFields(emptyValues(), false)).toEqual([
      "producerName",
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ]);
  });

  it("ends with the area for a point", () => {
    expect(missingFields(emptyValues(), true).at(-1)).toBe("area");
    expect(missingFields({ ...emptyValues(), area: "2" }, true)).not.toContain(
      "area"
    );
  });

  it("counts a field of spaces as missing", () => {
    expect(
      missingFields({ ...emptyValues(), producerName: "   " }, false)
    ).toContain("producerName");
  });

  it("leaves out the fields that are filled", () => {
    expect(
      missingFields({ ...emptyValues(), producerName: "Ana", cropType: "Café" }, false)
    ).toEqual(["productionDate", "productionQuantity", "productionQuantityUnit"]);
  });
});

describe("unitChoiceOf", () => {
  it("maps an empty unit to no choice, a listed one to itself and any other to Other", () => {
    expect(unitChoiceOf("")).toBe("");
    expect(unitChoiceOf("kg")).toBe("kg");
    expect(unitChoiceOf("qq")).toBe("qq");
    expect(unitChoiceOf("toneladas")).toBe("other");
  });
});

describe("a manual farm's document links", () => {
  const validate = async (url: string) => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    return validateManualFarm({
      values: {
        ...emptyValues(),
        producerName: "Ana Pérez",
        productionDate: "2025-01-15",
        productionQuantity: "100",
        productionQuantityUnit: "kg",
        cropType: "Café",
        area: "1",
        documents: [{ name: "Certificado", url }],
      },
      drawing: { type: "point", center: { lat: 10.1, lng: -84.3 } },
      t,
      language: "es",
    });
  };

  it("keeps an https link", async () => {
    const { row, fieldErrors } = await validate("https://example.org/cert.pdf");

    expect(fieldErrors).toEqual({});
    expect(row!.documents).toEqual([
      { name: "Certificado", url: "https://example.org/cert.pdf" },
    ]);
  });

  it.each(["javascript:alert(1)", "ftp://example.org/cert.pdf", "example.org"])(
    "rejects %s and makes no row",
    async (url) => {
      const { row, fieldErrors } = await validate(url);

      expect(fieldErrors["documentUrl.0"]).toBe("url");
      expect(row).toBeNull();
    }
  );
});

const POINT = { type: "point", center: { lat: 10.1, lng: -84.3 } } as const;
const baseValues = () => ({
  ...emptyValues(),
  producerName: "Ana Pérez",
  productionDate: "2025-01-15",
  productionQuantity: "100",
  productionQuantityUnit: "kg",
  cropType: "Café",
  area: "1",
});

const validateWith = async (
  fields: readonly UploadField[] | null,
  values = baseValues(),
  language: "es" | "en" = "es"
) => {
  const t = (await createTestI18n(language)).getFixedT(language) as TFunction;
  return validateManualFarm({ values, drawing: POINT, t, language, fields });
};

const withFields = (...changes: UploadField[]): UploadField[] => [
  ...defaultUploadFields.map(
    (field) =>
      changes.find((c) => c.kind !== "custom" && c.id === field.id) ?? field
  ),
  ...changes.filter((c) => c.kind === "custom"),
];
const named = (id: string) =>
  defaultUploadFields.find((field) => field.id === id) as UploadField;
const ids = (items: ReturnType<typeof formLayout>["mandatory"]) =>
  items.map((item) =>
    item.kind === "core"
      ? item.name
      : item.kind === "documents"
        ? "documents"
        : item.field.id
  );

describe("formLayout", () => {
  const TODAY = {
    mandatory: [
      "producerName",
      "productionDate",
      "productionDateEnd",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ],
    optional: ["id", "region", "association", "documents"],
  };

  it.each([
    ["the default fields", defaultUploadFields],
    ["no fields", null],
  ])("is today's form with %s", async (_, fields) => {
    const { mandatory, optional } = formLayout(fields, false);
    expect({ mandatory: ids(mandatory), optional: ids(optional) }).toEqual(TODAY);
    expect(ids(formLayout(fields, true).mandatory).at(-1)).toBe("area");

    const { row } = await validateWith(fields);
    expect(row).not.toHaveProperty("attributes");
    expect(row).toMatchObject({ region: null, association: null, documents: [] });
  });

  it("puts a custom field where the country's order says", () => {
    const custom = makeCustomField({ required: true });
    const fields = defaultUploadFields.flatMap((field) =>
      field.id === "cropType" ? [custom, field] : [field]
    );
    const { mandatory } = formLayout(fields, false);
    expect(ids(mandatory).slice(-2)).toEqual(["certificac", "cropType"]);
  });

  it("keeps documents last of their section and hides the disabled", () => {
    const fields = withFields(
      { ...named("association"), enabled: false } as UploadField,
      makeCustomField({ id: "zeta" })
    );
    const { optional } = formLayout(fields, false);
    expect(ids(optional)).toEqual(["id", "region", "zeta", "documents"]);
  });
});

describe("the EUDR marks in the form", () => {
  const eudrItems = (fields: UploadField[] | null, point: boolean) => {
    const { mandatory, optional } = formLayout(fields, point);
    return [...mandatory, ...optional]
      .filter((item) => item.eudr)
      .map((item) => ids([item])[0]);
  };

  it.each([
    ["the default fields", defaultUploadFields],
    ["no fields", null],
  ])("marks the EUDR items as the country does, with %s", (_, fields) => {
    expect(eudrItems(fields, true)).toEqual([
      "producerName",
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
    ]);
  });

  it("keeps an optional EUDR field optional", () => {
    const fields = withFields({ ...named("region"), eudr: true } as UploadField);
    const { mandatory, optional } = formLayout(fields, false);
    expect(mandatory.find((item) => item.kind === "builtin")).toBeUndefined();
    expect(optional.find((item) => item.kind === "builtin" && item.field.id === "region"))
      .toMatchObject({ required: false, eudr: true });
  });

  it("follows a field not marked", () => {
    const fields = withFields({ ...named("cropType"), eudr: false } as UploadField);
    const { mandatory } = formLayout(fields, false);
    expect(mandatory.find((item) => item.kind === "core" && item.name === "cropType"))
      .toMatchObject({ eudr: false });
  });

  it("marks a custom field that is marked", () => {
    const fields = withFields(makeCustomField({ id: "cert_rfa", eudr: true }));
    expect(eudrItems(fields, false)).toContain("cert_rfa");
  });
});

describe("a custom field in the form", () => {
  const required = makeCustomField({ id: "cert_rfa", required: true });
  const fields = [...defaultUploadFields, required];

  it("is required: it marks, lists and makes no row when empty", async () => {
    const { row, fieldErrors } = await validateWith(fields);
    expect(row).toBeNull();
    expect(fieldErrors["attr.cert_rfa"]).toBe("required");
    expect(missingFields(baseValues(), false, fields).at(-1)).toBe("attr.cert_rfa");
  });

  it("is sent in attributes once filled", async () => {
    const values = { ...baseValues(), attributes: { cert_rfa: " RFA-123 " } };
    const { row, fieldErrors } = await validateWith(fields, values);
    expect(fieldErrors).toEqual({});
    expect(row!.attributes).toEqual({ cert_rfa: "RFA-123" });
    expect(missingFields(values, false, fields)).toEqual([]);
  });

  it("is labelled in the page's language", async () => {
    const t = (await createTestI18n("en")).getFixedT("en") as TFunction;
    expect(fieldLabel("attr.cert_rfa", fields, t, "en")).toBe("RFA certification");
    expect(fieldLabel("attr.cert_rfa", fields, t, "es")).toBe("Certificación RFA");
  });

  describe("by its type, as the Excel reader checks it", () => {
    const optionalField = (type: "number" | "link" | "text") =>
      [...defaultUploadFields, makeCustomField({ id: "x", type })];
    const check = (type: "number" | "link" | "text", text: string) =>
      validateWith(optionalField(type), {
        ...baseValues(),
        attributes: { x: text },
      });

    it("sends a number as a number, read in the page's locale", async () => {
      expect((await check("number", "1.234,5")).row!.attributes).toEqual({
        x: 1234.5,
      });
    });

    it("reads an ambiguous number in the page's locale instead of rejecting it", async () => {
      expect((await check("number", "1.200")).row!.attributes).toEqual({ x: 1200 });
    });

    it.each([
      ["number", "abc", "number"],
      ["link", "javascript:alert(1)", "url"],
      ["text", "a".repeat(501), "tooLong"],
    ] as const)("rejects a %s of %j as %s", async (type, text, error) => {
      const { row, fieldErrors } = await check(type, text);
      expect(fieldErrors["attr.x"]).toBe(error);
      expect(row).toBeNull();
    });

    it("sends no attributes for an empty optional one", async () => {
      expect((await check("text", "  ")).row).not.toHaveProperty("attributes");
    });
  });
});

describe("the configurable builtin fields in the form", () => {
  it("requires a required region", async () => {
    const fields = withFields({ ...named("region"), required: true } as UploadField);
    const { row, fieldErrors } = await validateWith(fields);
    expect(fieldErrors.region).toBe("required");
    expect(row).toBeNull();
    expect(missingFields(baseValues(), false, fields)).toContain("region");
  });

  it("does not send a disabled association", async () => {
    const fields = withFields({ ...named("association"), enabled: false } as UploadField);
    const { row } = await validateWith(fields, {
      ...baseValues(),
      association: "Coop",
    });
    expect(row!.association).toBeNull();
  });

  it("never requires a document link, but sends the ones typed", async () => {
    const fields = withFields({ ...named("documents"), required: true } as UploadField);
    const empty = await validateWith(fields);
    expect(empty.fieldErrors).toEqual({});
    expect(missingFields(baseValues(), false, fields)).not.toContain("documents");

    const withLink = {
      ...baseValues(),
      documents: [{ name: "", url: "https://example.org/a.pdf" }],
    };
    const { row, fieldErrors } = await validateWith(fields, withLink);
    expect(fieldErrors).toEqual({});
    expect(row!.documents).toHaveLength(1);
  });

  it("labels region with the country's label", async () => {
    const t = (await createTestI18n("es")).getFixedT("es") as TFunction;
    const fields = withFields({
      ...named("region"),
      label: { es: "Departamento", en: "Department" },
    } as UploadField);
    expect(fieldLabel("region", fields, t, "es")).toBe("Departamento");
    expect(fieldLabel("region", null, t, "es")).toBe("Región");
  });
});

describe("the production fields in the form", () => {
  const change = (id: string, patch: Record<string, unknown>) =>
    ({ ...named(id), ...patch }) as UploadField;
  const noProduction = withFields(
    change("productionDate", { enabled: false, required: false }),
    change("productionDateEnd", { enabled: false, required: false }),
    change("production", { enabled: false, required: false }),
    change("cropType", { enabled: false, required: false })
  );
  const optional = withFields(
    change("productionDate", { required: false }),
    change("production", { required: false }),
    change("cropType", { required: false })
  );
  const justProducer = { ...emptyValues(), producerName: "Ana Pérez", area: "1" };

  it("has no production item when the fields are disabled", () => {
    const { mandatory, optional: others } = formLayout(noProduction, false);
    expect(ids(mandatory)).toEqual(["producerName"]);
    expect(ids(others)).toEqual(["id", "region", "association", "documents"]);
  });

  it("adds a farm of a country without production data, sent without it", async () => {
    const { row, fieldErrors } = await validateWith(noProduction, {
      ...justProducer,
      productionQuantity: "5",
      cropType: "Café",
    });

    expect(fieldErrors).toEqual({});
    expect(row).toMatchObject({
      productionDate: null,
      productionDateEnd: null,
      productionQuantity: null,
      productionQuantityUnit: null,
      cropType: null,
    });
  });

  it("puts optional production fields in the optional section, end date under the start", () => {
    const { mandatory, optional: others } = formLayout(optional, false);
    expect(ids(mandatory)).toEqual(["producerName"]);
    expect(ids(others)).toEqual([
      "id",
      "productionDate",
      "productionDateEnd",
      "productionQuantity",
      "productionQuantityUnit",
      "region",
      "cropType",
      "association",
      "documents",
    ]);
  });

  it("sends an empty optional crop type as null", async () => {
    const { row, fieldErrors } = await validateWith(optional, justProducer);

    expect(fieldErrors).toEqual({});
    expect(row).toMatchObject({
      productionDate: null,
      productionQuantity: null,
      productionQuantityUnit: null,
      cropType: null,
    });
  });

  it("requires the unit of a typed quantity even when production is optional", async () => {
    const { row, fieldErrors } = await validateWith(optional, {
      ...justProducer,
      productionQuantity: "12",
    });

    expect(fieldErrors).toEqual({ productionQuantityUnit: "required" });
    expect(row).toBeNull();
  });

  it("requires the start date of a typed end date even when the date is optional", async () => {
    const { fieldErrors } = await validateWith(optional, {
      ...justProducer,
      productionDateEnd: "2025-02-01",
    });

    expect(fieldErrors).toEqual({ productionDate: "required" });
  });

  it("checks the number of a typed quantity", async () => {
    const { fieldErrors } = await validateWith(optional, {
      ...justProducer,
      productionQuantity: "abc",
      productionQuantityUnit: "kg",
    });

    expect(fieldErrors.productionQuantity).toBe("number");
  });

  it("requires a required crop type", async () => {
    const { fieldErrors } = await validateWith(defaultUploadFields, {
      ...baseValues(),
      cropType: "",
    });

    expect(fieldErrors).toEqual({ cropType: "required" });
  });
});

describe("rowToValues with custom values", () => {
  it("round-trips the attributes through the form", async () => {
    const fields = [
      ...defaultUploadFields,
      makeCustomField({ id: "cert_rfa" }),
      makeCustomField({ id: "arboles", type: "number" }),
    ];
    const attributes = { cert_rfa: "RFA-123", arboles: 1234.5 };
    const values = rowToValues(
      {
        producerName: "Ana",
        productionQuantity: 1,
        productionQuantityUnit: "kg",
        cropType: "Café",
        productionDate: "2025-01-15",
        coordinatesFormat: "GeoJSON",
        geometryType: "Point",
        farmCoordinates: "[-84.3,10.1]",
        area: 1,
        documents: [],
        attributes,
      } as FarmRow,
      "es"
    );
    expect(values.attributes).toEqual({ cert_rfa: "RFA-123", arboles: "1234,5" });

    const { row } = await validateWith(fields, values);
    expect(row!.attributes).toEqual(attributes);
  });
});
