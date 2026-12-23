import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import type { UploadField } from "@/interfaces/UploadField";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { TEXT_MAX_LENGTH } from "./fieldValues";
import {
  buildCountryFile,
  shapefileExampleUploads,
  type CountryFile,
} from "./countryFiles";

const custom = (
  type: "text" | "number" | "date" | "link",
  overrides: Partial<UploadField> = {}
): UploadField =>
  ({
    kind: "custom",
    id: `c_${type}`,
    type,
    label: { es: `Campo ${type}`, en: `Field ${type}` },
    example: null,
    enabled: true,
    required: true,
    inReport: true,
    ...overrides,
  }) as UploadField;

const makeRequired = (id: string, fields: UploadField[]): UploadField[] =>
  fields.map((field) =>
    field.id === id ? ({ ...field, required: true } as UploadField) : field
  );

const withoutProduction = (): UploadField[] =>
  defaultUploadFields.map((field) =>
    ["productionDate", "production", "cropType"].includes(field.id)
      ? ({ ...field, enabled: false, required: false } as UploadField)
      : field
  );

const generate = async (
  file: CountryFile,
  fields: UploadField[] = defaultUploadFields,
  locale: TestLocale = "es",
  country = "CO"
) => {
  const { t } = await createTestI18n(locale);
  const { blob, name } = await buildCountryFile(file, {
    fields,
    country,
    t,
    language: locale,
    report: null,
  });
  const workbook = XLSX.read(await blob.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
  });
  const headers = table[1] as string[];
  const farms = table.slice(3, 8).map((row) =>
    Object.fromEntries(headers.map((header, idx) => [header, row[idx] ?? null]))
  );
  return { name, headers, farms, table };
};

describe("buildCountryFile examples", () => {
  it("fills the default option 1 example like the static one", async () => {
    const { farms, headers } = await generate("example");

    expect(farms).toHaveLength(5);
    expect(farms.map((farm) => farm["ID"])).toEqual([
      "E1-001",
      "E1-002",
      "E1-003",
      "E1-004",
      "E1-005",
    ]);
    expect(headers).toContain("Formato coordenadas");
    expect(farms[0]["Fecha producción"]).toBe("14/02/2025");
    expect(farms[0]["Cantidad producción"]).toBe(1850);
    expect(farms.map((farm) => farm["Enlace documento 1"])).toEqual([
      "https://www.example.org/E1-001.pdf",
      null,
      null,
      null,
      null,
    ]);
    expect(farms.map((farm) => farm["Asociación"] === null)).toEqual([
      false,
      false,
      true,
      false,
      true,
    ]);
  });

  it("has no coordinate columns in the option 3 example", async () => {
    const { farms, headers } = await generate("exampleGeo");

    expect(headers).not.toContain("Formato coordenadas");
    expect(headers).not.toContain("Coordenadas parcela");
    expect(farms.map((farm) => farm["ID"])).toEqual([
      "E3-001",
      "E3-002",
      "E3-003",
      "E3-004",
      "E3-005",
    ]);
  });

  it("gives every farm an association when the field is required", async () => {
    const { farms } = await generate(
      "example",
      makeRequired("association", defaultUploadFields)
    );
    expect(farms.every((farm) => typeof farm["Asociación"] === "string")).toBe(true);
  });

  it("doesn't give every farm a document, which is never required", async () => {
    const { farms } = await generate(
      "example",
      makeRequired("documents", defaultUploadFields)
    );
    expect(
      farms.every((farm) => String(farm["Enlace documento 1"]).startsWith("https://"))
    ).toBe(false);
  });

  it("has no production or crop type columns when they are disabled", async () => {
    const { headers } = await generate("example", withoutProduction());
    expect(headers).not.toContain("Fecha producción");
    expect(headers).not.toContain("Cantidad producción");
    expect(headers).not.toContain("Unidad cantidad producción");
    expect(headers).not.toContain("Tipo de cultivo");
    expect(headers).toContain("Nombre productor");
  });

  describe("custom fields", () => {
    const withCustom = (...added: UploadField[]) => [
      ...defaultUploadFields,
      ...added,
    ];

    it("uses a text example in its language, else the fixed text", async () => {
      const fields = withCustom(
        custom("text", { example: { es: " RFA-1 ", en: "" } } as Partial<UploadField>)
      );
      const es = await generate("example", fields, "es");
      const en = await generate("example", fields, "en");

      expect(es.farms[0]["Campo text"]).toBe("RFA-1");
      expect(en.farms[0]["Field text"]).toBe("Example text");
    });

    it("falls back to the fixed text for an example over the text limit", async () => {
      const long = "x".repeat(TEXT_MAX_LENGTH + 1);
      const { farms } = await generate(
        "example",
        withCustom(custom("text", { example: { es: long, en: long } } as Partial<UploadField>))
      );
      expect(farms[0]["Campo text"]).toBe("Texto de ejemplo");
    });

    it("fills number, date and link fields on every farm", async () => {
      const { farms } = await generate(
        "example",
        withCustom(custom("number"), custom("date"), custom("link"))
      );

      expect(farms.map((farm) => farm["Campo number"])).toEqual(Array(5).fill(100));
      expect(farms[0]["Campo date"]).toBe("14/02/2025");
      expect(farms[1]["Campo date"]).toBe("03/03/2025");
      expect(farms[0]["Campo link"]).toBe("https://www.example.org/E1-001");
    });

    it("has no column for a disabled custom field", async () => {
      const { headers } = await generate(
        "example",
        withCustom(custom("number", { enabled: false, required: false }))
      );
      expect(headers).not.toContain("Campo number");
    });
  });

  it("names the files after the country", async () => {
    expect((await generate("example")).name).toBe(
      "ejemplo-parcelas-con-coordenadas-co.xlsx"
    );
    expect((await generate("exampleGeo", defaultUploadFields, "en")).name).toBe(
      "example-production-data-by-id-co.xlsx"
    );
    expect((await generate("templateGeo")).name).toBe(
      "m1-upload-file-template-geo-co-es.xlsx"
    );
  });

  it("makes a template without example farms", async () => {
    const { table } = await generate("template");
    expect(table.slice(3).every((row) => row.every((cell) => cell === null))).toBe(true);
  });
});

interface GeoFeature {
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown };
}

const generateGeojson = async (
  fields: UploadField[] = defaultUploadFields,
  locale: TestLocale = "es",
  country = "CO"
) => {
  const { t } = await createTestI18n(locale);
  const { blob, name } = await buildCountryFile("exampleGeojson", {
    fields,
    country,
    t,
    language: locale,
    report: null,
  });
  const text = await blob.text();
  const collection = JSON.parse(text) as {
    type: string;
    features: GeoFeature[];
  };
  return { name, blob, text, collection, features: collection.features };
};

describe("buildCountryFile GeoJSON example", () => {
  it("names the file after a non-built-in report", async () => {
    const { t } = await createTestI18n("es");
    const { name } = await buildCountryFile("exampleGeojson", {
      fields: defaultUploadFields,
      country: "CO",
      t,
      language: "es",
      report: "organico",
    });
    expect(name).toBe("ejemplo-parcelas-con-datos-co-organico.geojson");
  });

  it("has the five farms with today's property names and no custom one", async () => {
    const { features, collection, blob } = await generateGeojson();

    expect(blob.type).toBe("application/geo+json");
    expect(collection.type).toBe("FeatureCollection");
    expect(features).toHaveLength(5);
    expect(features.map((feature) => feature.geometry.type)).toEqual([
      "Polygon",
      "Polygon",
      "Polygon",
      "Polygon",
      "Point",
    ]);
    expect(Object.keys(features[0].properties)).toEqual([
      "id",
      "ProducerName",
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
      "cropType",
      "Area",
      "region",
      "association",
    ]);
    expect(features.map((feature) => feature.properties.id)).toEqual([
      "E2-001",
      "E2-002",
      "E2-003",
      "E2-004",
      "E2-005",
    ]);
    expect(features.map((feature) => feature.properties.Area)).toEqual([
      null,
      null,
      null,
      null,
      2.5,
    ]);
    expect(features.map((feature) => feature.properties.association === null)).toEqual([
      false,
      false,
      true,
      false,
      true,
    ]);
    expect(features[0].properties.productionDate).toBe("2025-02-14");
    expect(features[0].properties.productionQuantity).toBe(1850);
  });

  it("is serialized with two spaces and a final newline", async () => {
    const { text, collection } = await generateGeojson();
    expect(text).toBe(`${JSON.stringify(collection, null, 2)}\n`);
  });

  it("has no region property when region is disabled", async () => {
    const fields = defaultUploadFields.map((field) =>
      field.id === "region"
        ? ({ ...field, enabled: false, required: false } as UploadField)
        : field
    );
    const { features } = await generateGeojson(fields);
    expect(features.every((feature) => !("region" in feature.properties))).toBe(true);
  });

  it("gives every feature an association when it is required", async () => {
    const { features } = await generateGeojson(
      makeRequired("association", defaultUploadFields)
    );
    expect(
      features.every((feature) => typeof feature.properties.association === "string")
    ).toBe(true);
  });

  it("has no production or crop type properties when they are disabled", async () => {
    const { features } = await generateGeojson(withoutProduction());

    for (const feature of features) {
      expect(feature.properties).not.toHaveProperty("productionDate");
      expect(feature.properties).not.toHaveProperty("productionQuantity");
      expect(feature.properties).not.toHaveProperty("productionQuantityUnit");
      expect(feature.properties).not.toHaveProperty("cropType");
      expect(feature.properties).toHaveProperty("ProducerName");
    }
  });

  it("leaves out only the production property of a disabled production date", async () => {
    const { features } = await generateGeojson(
      defaultUploadFields.map((field) =>
        field.id === "productionDate"
          ? ({ ...field, enabled: false, required: false } as UploadField)
          : field
      )
    );

    expect(features[0].properties).not.toHaveProperty("productionDate");
    expect(features[0].properties).toHaveProperty("productionQuantity");
    expect(features[0].properties).toHaveProperty("cropType");
  });

  it("never gives every feature a document", async () => {
    const { features } = await generateGeojson(
      makeRequired("documents", defaultUploadFields)
    );
    expect(features.every((feature) => !("documentUrl1" in feature.properties))).toBe(true);
  });

  it("has no document property by default", async () => {
    const { features } = await generateGeojson();
    expect(features.every((feature) => !("documentUrl1" in feature.properties))).toBe(true);
  });

  it("writes custom fields under their key, typed", async () => {
    const { features } = await generateGeojson([
      ...defaultUploadFields,
      custom("number"),
      custom("date"),
      custom("link"),
      custom("text", { example: { es: "RFA-1", en: "" } } as Partial<UploadField>),
      custom("text", { id: "off", enabled: false, required: false }),
    ]);

    expect(features.map((feature) => feature.properties.c_number)).toEqual(
      Array(5).fill(100)
    );
    expect(features[0].properties.c_date).toBe("2025-02-14");
    expect(features[1].properties.c_date).toBe("2025-03-03");
    expect(features[0].properties.c_link).toBe("https://www.example.org/E2-001");
    expect(features[0].properties.c_text).toBe("RFA-1");
    expect("off" in features[0].properties).toBe(false);
  });

  it("names the file after the country and the language", async () => {
    expect((await generateGeojson()).name).toBe("ejemplo-parcelas-con-datos-co.geojson");
    expect((await generateGeojson(defaultUploadFields, "en")).name).toBe(
      "example-farms-with-data-co.geojson"
    );
  });
});

describe("shapefileExampleUploads", () => {
  const withCustom = (...added: UploadField[]) => [...defaultUploadFields, ...added];

  it("is true with the default fields", () => {
    expect(shapefileExampleUploads(defaultUploadFields)).toBe(true);
  });

  it("is true with a required region and an optional custom field", () => {
    expect(
      shapefileExampleUploads(
        makeRequired("region", withCustom(custom("text", { required: false })))
      )
    ).toBe(true);
  });

  it("is false when association or a custom field is required", () => {
    expect(shapefileExampleUploads(makeRequired("association", defaultUploadFields))).toBe(
      false
    );
    expect(shapefileExampleUploads(makeRequired("documents", defaultUploadFields))).toBe(
      true
    );
    expect(shapefileExampleUploads(withCustom(custom("text")))).toBe(false);
  });
});

describe("example farms in the selected country", () => {
  const decimals = (value: number) => (String(value).split(".")[1] ?? "").length;

  it("places card 1's CO example in Caldas", async () => {
    const { farms } = await generate("example", defaultUploadFields, "es", "CO");

    expect(farms.map((farm) => farm["Región"])).toEqual(Array(5).fill("Caldas"));
    const polygon = JSON.parse(String(farms[0]["Coordenadas parcela"]));
    expect(polygon[0][0]).toEqual([-75.61, 4.985]);
    expect(JSON.parse(String(farms[4]["Coordenadas parcela"]))).toEqual([-75.593, 4.984]);
    expect(String(farms[2]["Coordenadas parcela"])).toMatch(/^POLYGON \(\(-75\./);
  });

  it("places card 2's EC example in Zamora Chinchipe with short decimals", async () => {
    const { features } = await generateGeojson(
      defaultUploadFields,
      "es",
      "EC"
    );

    expect(features.map((feature) => feature.properties.region)).toEqual(
      Array(5).fill("Zamora Chinchipe")
    );
    const first = features[0].geometry.coordinates as number[][][];
    expect(first[0][0]).toEqual([-78.96, -4.07]);
    const numbers = JSON.stringify(features.map((f) => f.geometry.coordinates))
      .match(/-?\d+\.\d+/g)!;
    expect(numbers.every((value) => decimals(Number(value)) <= 4)).toBe(true);
  });

  it("keeps Costa Rica's farms for CR and for a country without places", async () => {
    for (const country of ["CR", "PE"]) {
      const { farms } = await generate("example", defaultUploadFields, "es", country);
      expect(farms.map((farm) => farm["Región"])).toEqual(Array(5).fill("Heredia"));
      expect(JSON.parse(String(farms[0]["Coordenadas parcela"]))[0][0]).toEqual([
        -84.126, 10.042,
      ]);

      const { features } = await generateGeojson(defaultUploadFields, "es", country);
      expect(features.map((feature) => feature.properties.region)).toEqual(
        Array(5).fill("Alajuela")
      );
      expect((features[0].geometry.coordinates as number[][][])[0][0]).toEqual([
        -84.39, 10.095,
      ]);
    }
  });

  it("keeps Heredia in card 3's Excel example for CO", async () => {
    const { farms } = await generate("exampleGeo", defaultUploadFields, "es", "CO");
    expect(farms.map((farm) => farm["Región"])).toEqual(Array(5).fill("Heredia"));
  });
});
