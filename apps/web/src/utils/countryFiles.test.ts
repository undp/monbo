import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import type { UploadField } from "@/interfaces/UploadField";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { buildCountryFile, type CountryFile } from "./countryFiles";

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

const generate = async (
  file: CountryFile,
  fields: UploadField[] = defaultUploadFields,
  locale: TestLocale = "es"
) => {
  const { t } = await createTestI18n(locale);
  const { blob, name } = await buildCountryFile(file, {
    fields,
    country: "CO",
    t,
    language: locale,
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
    expect(headers).not.toContain("Coordenadas finca");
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

  it("gives every farm a document when the field is required", async () => {
    const { farms } = await generate(
      "example",
      makeRequired("documents", defaultUploadFields)
    );
    expect(
      farms.every((farm) => String(farm["Enlace documento 1"]).startsWith("https://"))
    ).toBe(true);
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

    it("falls back to the fixed text for an example over 500 characters", async () => {
      const long = "x".repeat(600);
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
      "ejemplo-fincas-con-coordenadas-co.xlsx"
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
