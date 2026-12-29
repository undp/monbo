import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import { MONBO_COLORS } from "@/config/colors";
import { argb } from "./excelLook";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { readTemplateFixture } from "@/test/files";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import type { UploadField } from "@/interfaces/UploadField";
import { getHeaderKey, TEMPLATE_COLUMNS } from "./excel";
import {
  buildUploadTemplate,
  mandatoryCoreColumns,
  templateColumns,
  TEMPLATE_LAST_ROW,
  uploadTemplateFileName,
  type TemplateVariant,
} from "./uploadTemplate";

vi.setConfig({ testTimeout: 15_000 });

const LOCALES: TestLocale[] = ["es", "en"];
const VARIANTS: TemplateVariant[] = ["coordinates", "geo"];
const fields = defaultFields as UploadField[];

const MARK = { es: "OBLIGATORIO", en: "MANDATORY" };

const DEFAULT_EUDR_COLUMNS = [
  "producerName",
  "coordinatesFormat",
  "geometryType",
  "farmCoordinates",
  "productionDate",
  "productionQuantity",
  "productionQuantityUnit",
  "cropType",
];

const rfa = (overrides: Partial<UploadField> = {}): UploadField =>
  ({
    kind: "custom",
    id: "rfa",
    type: "text",
    label: { es: "Certificación RFA", en: "RFA certification" },
    example: null,
    enabled: true,
    required: true,
    eudr: false,
    inReport: true,
    ...overrides,
  }) as UploadField;

const withCustom = (custom: UploadField): UploadField[] => {
  const at = fields.findIndex((field) => field.id === "association");
  return [...fields.slice(0, at + 1), custom, ...fields.slice(at + 1)];
};

const build = async (
  list: UploadField[],
  variant: TemplateVariant,
  locale: TestLocale
) => {
  const { t } = await createTestI18n(locale);
  const columns = templateColumns(list, variant, t, locale);
  const blob = await buildUploadTemplate(columns, t, locale);
  const workbook = XLSX.read(await blob.arrayBuffer(), {
    type: "array",
    cellNF: true,
    sheetStubs: true,
  });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils
    .sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: true })
    .slice(0, 3);
  const cells = (row: number) =>
    columns.map((_, idx) => {
      const value = rows[row]?.[idx];
      return value == null ? "" : String(value);
    });
  return {
    columns,
    sheet,
    mandatory: cells(0),
    headers: cells(1),
    examples: cells(2),
  };
};

const staticRows = (locale: TestLocale, variant: TemplateVariant, width: number) => {
  const workbook = XLSX.read(readTemplateFixture(locale, variant), { type: "array" });
  return XLSX.utils
    .sheet_to_json<unknown[]>(workbook.Sheets[workbook.SheetNames[0]], {
      header: 1,
      blankrows: true,
    })
    .slice(0, 3)
    .map((row) =>
      Array.from({ length: width }, (_, idx) =>
        row[idx] == null ? "" : String(row[idx])
      )
    );
};

describe("mandatoryCoreColumns", () => {
  it("is the producer and the coordinates, or the ID without them, and no production field", () => {
    expect([...mandatoryCoreColumns("coordinates")].sort()).toEqual(
      ["coordinatesFormat", "farmCoordinates", "geometryType", "producerName"].sort()
    );
    expect([...mandatoryCoreColumns("geo")].sort()).toEqual(["id", "producerName"]);
  });
});

describe.each(LOCALES)("the %s generated upload template", (locale) => {
  it.each(VARIANTS)(
    "has the static %s template's rows 2 and 3, and its row 1 with the EUDR marks",
    async (variant) => {
      const { columns, mandatory, headers, examples } = await build(
        fields,
        variant,
        locale
      );
      const [row1, row2, row3] = staticRows(locale, variant, columns.length);

      expect(mandatory).toEqual(
        row1.map((cell, idx) =>
          DEFAULT_EUDR_COLUMNS.includes(columns[idx].key)
            ? [cell, "EUDR"].filter(Boolean).join(" · ")
            : cell
        )
      );
      expect(headers).toEqual(row2);
      expect(examples).toEqual(row3);
    }
  );

  it("gives each column its field's EUDR flag", async () => {
    const { columns } = await build(fields, "coordinates", locale);
    const flagged = columns.filter((column) => column.eudr).map((column) => column.key);
    expect([...flagged].sort()).toEqual([...DEFAULT_EUDR_COLUMNS].sort());
  });

  it("marks an optional EUDR field with EUDR only, a required one with both", async () => {
    const markAt = async (patch: Partial<UploadField>) => {
      const { columns, mandatory } = await build(
        withCustom(rfa(patch)),
        "coordinates",
        locale
      );
      return mandatory[columns.findIndex((column) => column.key === "rfa")];
    };
    expect(await markAt({ required: false, eudr: true })).toBe("EUDR");
    expect(await markAt({ required: true, eudr: true })).toBe(
      `${MARK[locale]} · EUDR`
    );
    expect(await markAt({ required: true, eudr: false })).toBe(MARK[locale]);
  });

  it("has fixed headers that the reader maps back to their own column", async () => {
    const { t } = await createTestI18n(locale);
    for (const column of TEMPLATE_COLUMNS) {
      const header = t(`common:uploadTemplate:columns:${column}`);
      expect(getHeaderKey(header), `${locale} ${column}`).toBe(column);
    }
  });

  it("adds a required custom field after its predecessor, with a hint", async () => {
    const { columns, headers, mandatory, examples } = await build(
      withCustom(rfa()),
      "coordinates",
      locale
    );
    const at = columns.findIndex((column) => column.key === "association");
    expect(columns[at + 1].key).toBe("rfa");
    expect(headers[at + 1]).toBe(
      locale === "es" ? "Certificación RFA" : "RFA certification"
    );
    expect(mandatory[at + 1]).toBe(MARK[locale]);
    expect(examples[at + 1]).toBe(locale === "es" ? "Texto" : "Text");
  });

  it("hints how to write a custom number field without an example", async () => {
    const { columns, examples } = await build(
      withCustom(rfa({ id: "peso", type: "number" } as Partial<UploadField>)),
      "coordinates",
      locale
    );
    const at = columns.findIndex((column) => column.key === "peso");
    expect(examples[at]).toBe(
      locale === "es"
        ? "Número (decimales con coma: 1,5)"
        : "Number (decimal point: 1.5)"
    );
  });

  it("uses a custom field's example when it has one", async () => {
    const { columns, examples } = await build(
      withCustom(rfa({ example: { es: "Sí", en: "Yes" } } as Partial<UploadField>)),
      "coordinates",
      locale
    );
    const at = columns.findIndex((column) => column.key === "rfa");
    expect(examples[at]).toBe(locale === "es" ? "Sí" : "Yes");
  });

  it("leaves an optional custom field unmarked", async () => {
    const { columns, mandatory } = await build(
      withCustom(rfa({ required: false })),
      "coordinates",
      locale
    );
    const at = columns.findIndex((column) => column.key === "rfa");
    expect(mandatory[at]).toBe("");
  });

  it.each(VARIANTS)("leaves no region column when it is disabled (%s)", async (variant) => {
    const disabled = fields.map((field) =>
      field.id === "region" ? { ...field, enabled: false, required: false } : field
    ) as UploadField[];
    const { columns } = await build(disabled, variant, locale);
    expect(columns.map((column) => column.key)).not.toContain("region");
  });

  it("takes a builtin's header from its label", async () => {
    const renamed = fields.map((field) =>
      field.id === "association"
        ? { ...field, label: { es: "Cooperativa", en: "Co-op" } }
        : field
    ) as UploadField[];
    const { columns, headers } = await build(renamed, "coordinates", locale);
    const at = columns.findIndex((column) => column.key === "association");
    expect(headers[at]).toBe(locale === "es" ? "Cooperativa" : "Co-op");
  });

  it("never marks the document columns, even when a field says required", async () => {
    const required = fields.map((field) =>
      field.id === "documents" ? { ...field, required: true } : field
    ) as UploadField[];
    const { columns, mandatory } = await build(required, "coordinates", locale);
    const marked = columns
      .filter((_, idx) => mandatory[idx].startsWith(MARK[locale]))
      .map((column) => column.key);
    expect(marked.filter((key) => key.startsWith("document"))).toEqual([]);
    columns.forEach((column, idx) => {
      if (column.key.startsWith("document")) {
        expect(mandatory[idx]).not.toContain("EUDR");
      }
    });
  });

  it.each(VARIANTS)(
    "marks the production fields from their flags and drops a disabled one (%s)",
    async (variant) => {
      const change = (id: string, patch: Record<string, unknown>) => (field: UploadField) =>
        field.id === id ? ({ ...field, ...patch } as UploadField) : field;
      const optional = fields
        .map(change("productionDate", { required: false }))
        .map(change("production", { required: false }))
        .map(change("cropType", { enabled: false, required: false }));
      const { columns, mandatory } = await build(optional, variant, locale);
      const keys = columns.map((column) => column.key);
      const marked = keys.filter((_, idx) => mandatory[idx].startsWith(MARK[locale]));

      expect(keys).toContain("productionDate");
      expect(keys).toContain("productionQuantity");
      expect(keys).not.toContain("cropType");
      expect(marked).not.toContain("productionDate");
      expect(marked).not.toContain("productionQuantity");
      expect(marked).not.toContain("productionQuantityUnit");
      expect(marked).toContain("producerName");
    }
  );

  it("marks both columns of a required production", async () => {
    const { columns, mandatory } = await build(fields, "coordinates", locale);
    const marked = columns
      .filter((_, idx) => mandatory[idx].startsWith(MARK[locale]))
      .map((column) => column.key);
    expect(marked).toEqual(
      expect.arrayContaining(["productionQuantity", "productionQuantityUnit"])
    );
  });

  it("gives no production columns, end date included, when they are disabled", async () => {
    const disabled = fields.map((field) =>
      ["productionDate", "production"].includes(field.id)
        ? { ...field, enabled: false, required: false }
        : field
    ) as UploadField[];
    const { columns } = await build(disabled, "coordinates", locale);
    const keys = columns.map((column) => column.key);
    for (const key of [
      "productionDate",
      "productionDateEnd",
      "productionQuantity",
      "productionQuantityUnit",
    ]) {
      expect(keys).not.toContain(key);
    }
  });

  it("drops the coordinate columns and marks the ID in the geo variant", async () => {
    const geo = await build(fields, "geo", locale);
    const keys = geo.columns.map((column) => column.key);
    for (const key of ["coordinatesFormat", "geometryType", "farmCoordinates"]) {
      expect(keys).not.toContain(key);
    }
    expect(geo.mandatory[keys.indexOf("id")]).toBe(MARK[locale]);

    const main = await build(fields, "coordinates", locale);
    expect(main.mandatory[0]).toBe("");
  });

  it("formats every date column as text from row 3 down, and no other", async () => {
    const { columns, sheet } = await build(
      withCustom(rfa({ id: "harvest", type: "date", required: false } as Partial<UploadField>)),
      "coordinates",
      locale
    );
    const letter = (key: string) =>
      XLSX.utils.encode_col(columns.findIndex((column) => column.key === key));
    for (const key of ["productionDate", "productionDateEnd", "harvest"]) {
      for (const row of [3, 4, TEMPLATE_LAST_ROW]) {
        expect(sheet[`${letter(key)}${row}`]?.z, `${key} ${row}`).toBe("@");
      }
    }
    expect(sheet[`${letter("producerName")}4`]?.z).not.toBe("@");
    expect(columns.find((column) => column.key === "harvest")?.example).toBe(
      locale === "es" ? "dd/mm/aaaa" : "dd/mm/yyyy"
    );
  });
});

describe("buildUploadTemplate rows", () => {
  it("writes the rows from row 4", async () => {
    const { t } = await createTestI18n("es");
    const columns = templateColumns(fields, "geo", t, "es");
    const row = columns.map((_, idx) => `celda ${idx}`);

    const blob = await buildUploadTemplate(columns, t, "es", [row]);

    const workbook = XLSX.read(await blob.arrayBuffer(), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    expect(rows[3]).toEqual(row);
    expect(rows[2]?.[0]).toBe(columns[0].example);
  });
});

describe("uploadTemplateFileName", () => {
  it("lowercases the country and marks the geo variant", () => {
    expect(uploadTemplateFileName("CO", "es", "geo")).toBe(
      "m1-upload-file-template-geo-co-es.xlsx"
    );
    expect(uploadTemplateFileName("CR", "en", "coordinates")).toBe(
      "m1-upload-file-template-cr-en.xlsx"
    );
  });
});

const styledSheet = async (
  list: UploadField[],
  variant: TemplateVariant,
  locale: TestLocale
) => {
  const { t } = await createTestI18n(locale);
  const columns = templateColumns(list, variant, t, locale);
  const blob = await buildUploadTemplate(columns, t, locale);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await blob.arrayBuffer());
  return { columns, sheet: workbook.worksheets[0] };
};

const fillOf = (cell: ExcelJS.Cell) =>
  (cell.fill as ExcelJS.FillPattern | undefined)?.fgColor?.argb;

describe.each(LOCALES)("the %s upload template's look", (locale) => {
  it.each(VARIANTS)("colors the %s template's rows 1 to 3", async (variant) => {
    const { columns, sheet } = await styledSheet(fields, variant, locale);
    columns.forEach((column, idx) => {
      const [one, two, three] = [1, 2, 3].map((row) =>
        sheet.getCell(row, idx + 1)
      );
      const marks = [
        column.mandatory ? MARK[locale] : null,
        column.eudr ? "EUDR" : null,
      ].filter(Boolean);
      expect(one.value ?? null).toBe(marks.length ? marks.join(" · ") : null);
      expect(fillOf(one), `row 1, ${column.key}`).toBe(argb(MONBO_COLORS.blue));
      expect(one.font?.color?.argb).toBe(argb(MONBO_COLORS.white));
      expect(fillOf(two), `row 2, ${column.key}`).toBe(
        argb(column.eudr ? MONBO_COLORS.leafLight : MONBO_COLORS.blueTint)
      );
      expect(two.font).toMatchObject({
        bold: true,
        color: {
          argb: argb(column.eudr ? MONBO_COLORS.onLeafLight : MONBO_COLORS.ink),
        },
      });
      expect(fillOf(three)).toBe(argb(MONBO_COLORS.pageBackground));
      expect(three.font).toMatchObject({
        italic: true,
        color: { argb: argb(MONBO_COLORS.muted) },
      });
    });
  });

  it("marks a country's required custom field like the other mandatory columns", async () => {
    const rfaAt = (required: boolean) =>
      styledSheet(withCustom(rfa({ required })), "coordinates", locale).then(
        ({ columns, sheet }) =>
          sheet.getCell(
            1,
            columns.findIndex((column) => column.key === "rfa") + 1
          )
      );
    const required = await rfaAt(true);
    expect(required.value).toBe(MARK[locale]);
    expect(fillOf(required)).toBe(argb(MONBO_COLORS.blue));
    const optional = await rfaAt(false);
    expect(optional.value ?? null).toBeNull();
    expect(fillOf(optional)).toBe(argb(MONBO_COLORS.blue));
  });

  it.each(VARIANTS)(
    "wraps the %s template's headers and aligns every example the same way",
    async (variant) => {
      const { columns, sheet } = await styledSheet(fields, variant, locale);
      columns.forEach((column, idx) => {
        for (const row of [2, 3]) {
          const { alignment } = sheet.getCell(row, idx + 1);
          expect(alignment, `row ${row}, ${column.key}`).toEqual({
            vertical: "middle",
            wrapText: true,
          });
        }
      });
    }
  );

  it("widens only the columns whose header doesn't fit in two lines", async () => {
    const widthsWith = async (length: number) => {
      const label = "Certificadora ".repeat(5).slice(0, length);
      const { columns, sheet } = await styledSheet(
        withCustom(rfa({ label: { es: label, en: label } })),
        "coordinates",
        locale
      );
      return Object.fromEntries(
        columns.map((column, idx) => [column.key, sheet.getColumn(idx + 1).width])
      );
    };
    const long = await widthsWith(60);
    expect(long.rfa).toBe(42);
    expect(long).toMatchObject({ id: 21, producerName: 24, farmCoordinates: 36 });
    expect((await widthsWith(31)).rfa).toBe(42);
    expect((await widthsWith(30)).rfa).toBe(24);
  });

  it.each(VARIANTS)(
    "borders every column of the %s template on rows 1, 4 and the last",
    async (variant) => {
      const { columns, sheet } = await styledSheet(fields, variant, locale);
      const line = { style: "thin", color: { argb: argb(MONBO_COLORS.fieldLine) } };
      columns.forEach((_, idx) => {
        for (const row of [1, 4, TEMPLATE_LAST_ROW]) {
          expect(sheet.getCell(row, idx + 1).border).toEqual({
            left: line,
            right: line,
            top: line,
            bottom: line,
          });
        }
      });
    }
  );
});
