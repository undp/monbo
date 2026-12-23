import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import { toFile } from "@/test/files";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import {
  EXCEL_MANDATORY_HEADERS,
  GEO_FILE_EXCEL_MANDATORY_HEADERS,
  loadExcelFileFarmsData,
  mandatoryColumns,
} from "./excel";

const COUNTRY = "CO";
const POLYGON = "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]";

// The default template's columns (row 2), in order, as the Spanish and English files name them.
const HEADERS: Record<TestLocale, string[]> = {
  es: [
    "ID",
    "Nombre productor",
    "Fecha producción",
    "Fecha fin producción",
    "Cantidad producción",
    "Unidad cantidad producción",
    "Región",
    "Formato coordenadas",
    "Tipo geometría",
    "Coordenadas parcela",
    "Superficie [hectáreas]",
    "Tipo de cultivo",
    "Asociación",
    "Nombre documento 1",
    "Enlace documento 1",
    "Nombre documento 2",
    "Enlace documento 2",
    "Nombre documento 3",
    "Enlace documento 3",
  ],
  en: [
    "ID",
    "Producer name",
    "Production date",
    "Production end date",
    "Production quantity",
    "Production measurement unit",
    "Region",
    "Coordinates format",
    "Geometry type",
    "Land coordinates",
    "Area [hectares]",
    "Crop type",
    "Cooperative",
    "Document name 1",
    "Document link 1",
    "Document name 2",
    "Document link 2",
    "Document name 3",
    "Document link 3",
  ],
};

/** A farm's cells in the default columns; `extra` follows them. */
const farm = (id: string, extra: unknown[] = []): unknown[] => [
  id,
  "Ana Pérez",
  new Date(2024, 10, 25),
  null,
  48.5,
  "kg",
  "Antioquia",
  "GeoJSON",
  "Polygon",
  POLYGON,
  6.71,
  "Café",
  "Cooperativa del Sur",
  null,
  null,
  null,
  null,
  null,
  null,
  ...extra,
];

const sheetFile = (headers: string[], rows: unknown[][]) => {
  const sheet = XLSX.utils.aoa_to_sheet(
    [headers.map(() => "OBLIGATORIO"), headers, headers.map(() => "ejemplo"), ...rows],
    { cellDates: true }
  );
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
  const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  return toFile(bytes, "datos.xlsx");
};

const custom = (
  id: string,
  type: CustomUploadField["type"],
  label: string,
  required = false,
  english = label
): CustomUploadField => ({
  kind: "custom",
  id,
  type,
  label: { es: label, en: english },
  enabled: true,
  required,
  inReport: true,
  eudr: false,
  example: null,
});

const RFA = custom("rfa", "text", "Certificación RFA", true, "RFA certification");

/** The default fields with `extra` appended and `change` applied to a field by id. */
const fieldsWith = (
  extra: UploadField[] = [],
  change: Record<string, Partial<UploadField>> = {}
): UploadField[] => [
  ...defaultUploadFields.map((field) =>
    field.id in change ? ({ ...field, ...change[field.id] } as UploadField) : field
  ),
  ...extra,
];

const read = async (
  file: File,
  fields: UploadField[] | null,
  locale: TestLocale = "es",
  variant: "coordinates" | "geo" = "coordinates"
) => {
  const { t } = await createTestI18n(locale);
  return loadExcelFileFarmsData(file, t, locale, COUNTRY, { fields, variant });
};

describe("a required custom field", () => {
  const headers = [...HEADERS.es, "Certificación RFA"];

  it("is a row error naming the field and the row when it is empty", async () => {
    const file = sheetFile(headers, [farm("F1", ["RFA-123"]), farm("F2", [null])]);

    const { errorMessages, data, fileErrors } = await read(file, fieldsWith([RFA]));

    expect(fileErrors).toEqual([]);
    expect(errorMessages).toEqual([
      "Falta dato obligatorio (Certificación RFA) en la fila 5",
    ]);
    expect(data[1]).not.toHaveProperty("attributes");
  });

  it("goes to the row's attributes by key when it is filled", async () => {
    const file = sheetFile(headers, [farm("F1", ["RFA-123"]), farm("F2", ["RFA-123"])]);

    const { errorMessages, data } = await read(file, fieldsWith([RFA]));

    expect(errorMessages).toEqual([]);
    expect(data.map((row) => row.attributes)).toEqual([
      { rfa: "RFA-123" },
      { rfa: "RFA-123" },
    ]);
  });

  it("is ignored without the fields: the rows have no attributes", async () => {
    const file = sheetFile(headers, [farm("F1", ["RFA-123"])]);

    const { errorMessages, data } = await read(file, null);

    expect(errorMessages).toEqual([]);
    expect(data[0]).not.toHaveProperty("attributes");
  });
});

describe("header recognition", () => {
  const cooperativa = fieldsWith([], {
    association: { label: { es: "Cooperativa", en: "Cooperative" } },
  });
  const withHeader = (header: string) => {
    const headers = [...HEADERS.es];
    headers[12] = header;
    return sheetFile(headers, [farm("F1")]);
  };

  it.each(["COOPERATIVA ", "Asociación"])(
    "reads %j as the association when the country labels it Cooperativa",
    async (header) => {
      const { data } = await read(withHeader(header), cooperativa);

      expect(data[0].association).toBe("Cooperativa del Sur");
    }
  );

  it("ignores repeated inner spaces", async () => {
    const fields = fieldsWith([], {
      association: { label: { es: "Cooperativa del sur", en: "Southern co-op" } },
    });

    const { data } = await read(withHeader("  COOPERATIVA   DEL  SUR "), fields);

    expect(data[0].association).toBe("Cooperativa del Sur");
  });

  it("recognizes a custom field by its key and by its other-language label", async () => {
    const fields = fieldsWith([custom("rfa", "text", "Certificación RFA", false, "RFA certification")]);
    const byKey = sheetFile([...HEADERS.es, "RFA"], [farm("F1", ["A"])]);
    const byEnglish = sheetFile([...HEADERS.es, "rfa certification"], [farm("F1", ["B"])]);

    expect((await read(byKey, fields)).data[0].attributes).toEqual({ rfa: "A" });
    expect((await read(byEnglish, fields)).data[0].attributes).toEqual({ rfa: "B" });
  });

  it("lets a fixed name win over a custom label", async () => {
    const fields = fieldsWith([custom("tipo", "text", "Tipo de cultivo")]);

    const { data } = await read(sheetFile(HEADERS.es, [farm("F1")]), fields);

    expect(data[0].cropType).toBe("Café");
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("ignores a column no field claims and a disabled field's column", async () => {
    const fields = fieldsWith([], { region: { enabled: false, required: false } });
    const file = sheetFile([...HEADERS.es, "Observaciones"], [farm("F1", ["algo"])]);

    const { data, errorMessages } = await read(file, fields);

    expect(errorMessages).toEqual([]);
    expect(data[0]).not.toHaveProperty("region");
    expect(data[0]).not.toHaveProperty("Observaciones");
    expect(data[0]).not.toHaveProperty("attributes");
  });
});

describe("a sheet wider than 27 columns", () => {
  it("reads the value of the 29th column (AC)", async () => {
    const customs = Array.from({ length: 10 }, (_, index) =>
      custom(`c${index + 1}`, "text", `Campo ${index + 1}`)
    );
    const headers = [...HEADERS.es, ...customs.map((field) => field.label.es)];
    const values = customs.map((_, index) => `valor ${index + 1}`);

    const { data, errorMessages } = await read(
      sheetFile(headers, [farm("F1", values)]),
      fieldsWith(customs)
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].attributes).toMatchObject({ c10: "valor 10" });
    expect(Object.keys(data[0].attributes as object)).toHaveLength(10);
  });
});

describe.each<[TestLocale, string, string]>([
  ["es", "Certificación RFA", "Falta la columna obligatoria «Certificación RFA»."],
  ["en", "RFA certification", 'The mandatory column "RFA certification" is missing.'],
])("a missing required column in a %s page", (locale, _label, message) => {
  it("is one error of the file, not one per row", async () => {
    const file = sheetFile(HEADERS[locale], [farm("F1"), farm("F2")]);

    const { errorMessages, fileErrors, rowProblems } = await read(
      file,
      fieldsWith([RFA]),
      locale
    );

    expect(fileErrors).toEqual([message]);
    expect(errorMessages).toEqual([message]);
    expect(rowProblems.flatMap(({ errors }) => errors)).toEqual([]);
  });
});

describe("a missing core column", () => {
  it("is one error of the file naming the column", async () => {
    const headers = [...HEADERS.es];
    headers[1] = "Productor";

    const { fileErrors, errorMessages, rowProblems } = await read(
      sheetFile(headers, [farm("F1"), farm("F2")]),
      fieldsWith()
    );

    expect(fileErrors).toHaveLength(1);
    expect(fileErrors[0]).toContain("«Nombre productor»");
    expect(errorMessages).toEqual(fileErrors);
    expect(rowProblems.flatMap(({ errors }) => errors)).toEqual([]);
  });
});

describe("a required builtin field", () => {
  const fields = fieldsWith([], { association: { required: true } });

  it("is a row error naming its label when it is empty", async () => {
    const row = farm("F1");
    row[12] = null;

    const { errorMessages } = await read(sheetFile(HEADERS.es, [row]), fields);

    expect(errorMessages).toEqual(["Falta dato obligatorio (Asociación) en la fila 4"]);
  });

  it("never needs a document link, which is always optional", async () => {
    const documents = fieldsWith([], { documents: { required: true } });

    const { errorMessages } = await read(sheetFile(HEADERS.es, [farm("F1")]), documents);

    expect(errorMessages).toEqual([]);
  });
});

describe("the production fields", () => {
  const NO_PRODUCTION = {
    productionDate: { enabled: false, required: false },
    productionDateEnd: { enabled: false, required: false },
    production: { enabled: false, required: false },
    cropType: { enabled: false, required: false },
  };
  const OPTIONAL = {
    productionDate: { required: false },
    production: { required: false },
    cropType: { required: false },
  };
  const emptyProduction = (id: string) => {
    const row = farm(id);
    row[2] = null;
    row[4] = null;
    row[5] = null;
    row[11] = null;
    return row;
  };

  it("reads an Excel from the default template under a country without production", async () => {
    const { errorMessages, data } = await read(
      sheetFile(HEADERS.es, [farm("F1")]),
      fieldsWith([], NO_PRODUCTION)
    );

    expect(errorMessages).toEqual([]);
    expect(data[0]).not.toHaveProperty("productionDate");
    expect(data[0]).not.toHaveProperty("productionQuantity");
    expect(data[0]).not.toHaveProperty("productionQuantityUnit");
    expect(data[0]).not.toHaveProperty("cropType");
  });

  it("reads an Excel without the production columns under a country without production", async () => {
    const keep = (_: unknown, index: number) => ![2, 3, 4, 5, 11].includes(index);
    const { errorMessages, fileErrors } = await read(
      sheetFile(HEADERS.es.filter(keep), [farm("F1").filter(keep)]),
      fieldsWith([], NO_PRODUCTION)
    );

    expect(fileErrors).toEqual([]);
    expect(errorMessages).toEqual([]);
  });

  it("asks for the production columns when the country requires them", async () => {
    const keep = (_: unknown, index: number) => ![4, 5].includes(index);

    const { fileErrors } = await read(
      sheetFile(HEADERS.es.filter(keep), [farm("F1").filter(keep)]),
      fieldsWith()
    );

    expect(fileErrors).toHaveLength(2);
  });

  it("leaves optional production data empty without an error", async () => {
    const { errorMessages } = await read(
      sheetFile(HEADERS.es, [farm("F1"), farm("F2"), emptyProduction("F3")]),
      fieldsWith([], OPTIONAL)
    );

    expect(errorMessages).toEqual([]);
  });

  it("asks for a quantity's unit even when production is optional", async () => {
    const noUnit = farm("F3");
    noUnit[4] = 12;
    noUnit[5] = null;

    const { errorMessages } = await read(
      sheetFile(HEADERS.es, [farm("F1"), farm("F2"), noUnit]),
      fieldsWith([], OPTIONAL)
    );

    expect(errorMessages).toEqual([
      "Falta dato obligatorio (unidad cantidad producción) en la fila 6",
    ]);
  });

  it("asks for the start date of an end date even when the date is optional", async () => {
    const noStart = farm("F1");
    noStart[2] = null;
    noStart[3] = new Date(2025, 0, 10);

    const { errorMessages } = await read(
      sheetFile(HEADERS.es, [noStart]),
      fieldsWith([], OPTIONAL)
    );

    expect(errorMessages).toEqual([
      "Falta dato obligatorio (fecha producción) en la fila 4",
    ]);
  });

  it("accepts a unit without a quantity", async () => {
    const unitOnly = farm("F1");
    unitOnly[4] = null;

    const { errorMessages } = await read(
      sheetFile(HEADERS.es, [unitOnly]),
      fieldsWith([], OPTIONAL)
    );

    expect(errorMessages).toEqual([]);
  });

  it("names a required quantity once when its unit is missing too", async () => {
    const empty = emptyProduction("F1");

    const { errorMessages } = await read(sheetFile(HEADERS.es, [empty]), fieldsWith());

    expect(errorMessages).toEqual([
      "Falta dato obligatorio (fecha producción) en la fila 4",
      "Falta dato obligatorio (cantidad producción) en la fila 4",
      "Falta dato obligatorio (unidad cantidad producción) en la fila 4",
      "Falta dato obligatorio (tipo de cultivo) en la fila 4",
    ]);
  });
});

describe("custom values", () => {
  const readValue = async (
    type: CustomUploadField["type"],
    value: unknown,
    locale: TestLocale = "es"
  ) => {
    const field = custom("campo", type, "Mi campo");
    const headers = [...HEADERS[locale], "Mi campo"];
    return read(sheetFile(headers, [farm("F1", [value])]), fieldsWith([field]), locale);
  };

  it("sends a date cell as yyyy-mm-dd", async () => {
    const { data } = await readValue("date", new Date(2024, 2, 15));
    expect(data[0].attributes).toEqual({ campo: "2024-03-15" });
  });

  it("rejects a date that doesn't exist, quoting it", async () => {
    const { errorMessages, data } = await readValue("date", "31/02/2024");
    expect(errorMessages).toEqual([
      "Valor inválido en «Mi campo» (31/02/2024) en la fila 4",
    ]);
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("keeps a number cell", async () => {
    const { data } = await readValue("number", 12.5);
    expect(data[0].attributes).toEqual({ campo: 12.5 });
  });

  it.each<[TestLocale, string, boolean]>([
    ["es", "1.234,5", true],
    ["en", "1.234,5", false],
    ["en", "1,234.5", true],
    ["es", "1,234.5", false],
    ["es", "12abc", false],
  ])("reads the number text in a %s page: %j valid is %s", async (locale, text, valid) => {
    const { errorMessages, data } = await readValue("number", text, locale);

    if (valid) {
      expect(errorMessages).toEqual([]);
      expect(data[0].attributes).toEqual({ campo: text });
    } else {
      expect(errorMessages).toHaveLength(1);
      expect(errorMessages[0]).toContain("Mi campo");
      expect(errorMessages[0]).toMatch(/(fila|row) 4/);
    }
  });

  it("accepts an http link and rejects any other scheme", async () => {
    expect((await readValue("link", "https://example.org/x")).data[0].attributes).toEqual({
      campo: "https://example.org/x",
    });

    const { errorMessages } = await readValue("link", "javascript:alert(1)");
    expect(errorMessages).toEqual([
      "Valor inválido en «Mi campo» (javascript:alert(1)) en la fila 4",
    ]);
  });

  it("accepts the http links the API accepts", async () => {
    for (const link of ["http://example.org", "HTTPS://example.org/x?y=1#z"]) {
      expect((await readValue("link", link)).errorMessages).toEqual([]);
    }
  });

  it.each(["https:example.org", "http:/example.org", "https:\\\\example.org", "https:///x"])(
    "rejects %s, which the API rejects",
    async (link) => {
      const { errorMessages } = await readValue("link", link);
      expect(errorMessages).toEqual([`Valor inválido en «Mi campo» (${link}) en la fila 4`]);
    },
  );

  it("sends a number cell of a text field as its text", async () => {
    const { data } = await readValue("text", 4500);
    expect(data[0].attributes).toEqual({ campo: "4500" });
  });

  it("rejects a text of more than 500 characters once trimmed", async () => {
    expect((await readValue("text", ` ${"a".repeat(500)} `)).errorMessages).toEqual([]);

    const { errorMessages } = await readValue("text", "a".repeat(501));
    expect(errorMessages).toEqual([
      "El valor de «Mi campo» supera los 500 caracteres en la fila 4",
    ]);
  });

  it("rejects any value of more than 2048 characters", async () => {
    const { errorMessages } = await readValue("link", `https://example.org/${"a".repeat(2048)}`);
    expect(errorMessages).toEqual([
      "El valor de «Mi campo» supera los 2048 caracteres en la fila 4",
    ]);
  });
});

describe("mandatoryColumns", () => {
  it("equals the Excel's mandatory headers with the default fields", () => {
    expect(new Set(mandatoryColumns(defaultUploadFields, "coordinates"))).toEqual(
      new Set(EXCEL_MANDATORY_HEADERS)
    );
    expect(new Set(mandatoryColumns(defaultUploadFields, "geo"))).toEqual(
      new Set(GEO_FILE_EXCEL_MANDATORY_HEADERS)
    );
  });

  it("is the core columns without the fields", () => {
    expect(new Set(mandatoryColumns(null, "coordinates"))).toEqual(
      new Set(EXCEL_MANDATORY_HEADERS)
    );
  });

  it("adds each enabled required builtin and custom field, and no disabled one", () => {
    const fields = fieldsWith([RFA], {
      region: { required: true },
      association: { required: true, enabled: false },
      documents: { required: true },
    });

    expect(mandatoryColumns(fields, "coordinates")).toEqual(
      expect.arrayContaining(["region", "attr:rfa"])
    );
    expect(mandatoryColumns(fields, "coordinates")).not.toContain("association");
    expect(mandatoryColumns(fields, "coordinates")).not.toContain("documentUrl1");
  });

  it("has no production column when production is optional", () => {
    const columns = mandatoryColumns(
      fieldsWith([], {
        production: { required: false },
        productionDate: { required: false },
      }),
      "coordinates"
    );

    expect(columns).not.toContain("productionQuantity");
    expect(columns).not.toContain("productionQuantityUnit");
    expect(columns).not.toContain("productionDate");
    expect(columns).toContain("cropType");
  });

  it("has both production columns when production is required", () => {
    expect(mandatoryColumns(fieldsWith(), "coordinates")).toEqual(
      expect.arrayContaining(["productionQuantity", "productionQuantityUnit"])
    );
  });

  it("has no crop type when it is disabled", () => {
    const columns = mandatoryColumns(
      fieldsWith([], { cropType: { enabled: false, required: false } }),
      "geo"
    );

    expect(columns).not.toContain("cropType");
    expect(columns).toContain("id");
  });
});

describe("ambiguous text numbers", () => {
  const withCell = (locale: TestLocale, header: string, value: unknown) => {
    const headers = [...HEADERS[locale]];
    const row = farm("F1");
    row[headers.indexOf(header)] = value;
    return read(sheetFile(headers, [row]), null, locale);
  };

  it("rejects a production quantity written as the text 1.200, naming column, value and row", async () => {
    const { errorMessages, rowProblems } = await withCell(
      "en",
      "Production quantity",
      "1.200"
    );

    expect(errorMessages).toEqual([
      '"Production Quantity" (1.200) in row 4 can be read as a thousand or as a decimal. Write the number without a thousands separator (1200).',
    ]);
    expect(rowProblems[0].errors).toHaveLength(1);
  });

  it("rejects an area written as the text 2,500 in a Spanish page", async () => {
    const { errorMessages } = await withCell("es", "Superficie [hectáreas]", "2,500");

    expect(errorMessages).toEqual([
      "«Superficie [hectáreas]» (2,500) en la fila 4 puede leerse como mil o como decimal. Escribe el número sin separador de miles (1200).",
    ]);
  });

  it("rejects a custom number text of 1.200 as ambiguous, not invalid", async () => {
    const field = custom("campo", "number", "Mi campo");
    const headers = [...HEADERS.es, "Mi campo"];

    const { errorMessages, data } = await read(
      sheetFile(headers, [farm("F1", ["1.200"])]),
      fieldsWith([field])
    );

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("Mi campo");
    expect(errorMessages[0]).toContain("separador de miles");
    expect(errorMessages[0]).not.toContain("Valor inválido");
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("rejects the reported 3.50 area in a Spanish page, saying decimals take a comma", async () => {
    const { errorMessages, rowProblems } = await withCell(
      "es",
      "Superficie [hectáreas]",
      "3.50"
    );

    expect(errorMessages).toEqual([
      "«Superficie [hectáreas]» (3.50) en la fila 4 no es un número válido: en español los decimales se escriben con coma y, si quieres, los miles con punto (1.234,5).",
    ]);
    expect(rowProblems[0].errors).toHaveLength(1);
  });

  it("reads a decimal comma in a Spanish page and sends the text", async () => {
    const { errorMessages, data } = await withCell(
      "es",
      "Superficie [hectáreas]",
      "3,50"
    );

    expect(errorMessages).toEqual([]);
    expect(data[0].area).toBe("3,50");
  });

  it("rejects a decimal comma in an English page, saying decimals take a point", async () => {
    const { errorMessages } = await withCell("en", "Area [hectares]", "3,50");

    expect(errorMessages).toEqual([
      '"Area [hectares]" (3,50) in row 4 is not a valid number: in English, decimals are written with a point and, optionally, thousands with a comma (1,234.5).',
    ]);
  });

  it("rejects a custom number of the other language's format naming its label", async () => {
    const field = custom("campo", "number", "Mi campo");
    const headers = [...HEADERS.en, "Mi campo"];

    const { errorMessages, data } = await read(
      sheetFile(headers, [farm("F1", ["1.234,5"])]),
      fieldsWith([field]),
      "en"
    );

    expect(errorMessages).toHaveLength(1);
    expect(errorMessages[0]).toContain("Mi campo");
    expect(errorMessages[0]).toContain("is not a valid number");
    expect(data[0]).not.toHaveProperty("attributes");
  });

  it("accepts a number cell and a plain decimal text", async () => {
    const cell = await withCell("es", "Cantidad producción", 1200);
    const text = await withCell("en", "Production quantity", "1200.5");

    expect(cell.errorMessages).toEqual([]);
    expect(cell.data[0].productionQuantity).toBe(1200);
    expect(text.errorMessages).toEqual([]);
  });
});

describe("an open polygon ring", () => {
  const OPEN_ROW = "El polígono de la fila 5 no está cerrado: la última coordenada debe ser igual a la primera.";
  const withCoordinates = (format: string, type: string, coordinates: string) => {
    const cells = farm("F2");
    cells.splice(7, 3, format, type, coordinates);
    return cells;
  };
  const readRows = (...rows: unknown[][]) =>
    read(sheetFile(HEADERS.es, [farm("F1"), ...rows]), null);

  it("is an error of its row when a GeoJSON polygon has 4 positions and the last differs", async () => {
    const open = "[[[-74.0801,4.6101],[-74.0794,4.6096],[-74.0797,4.6090],[-74.0806,4.6094]]]";

    const { errorMessages } = await readRows(withCoordinates("GeoJSON", "Polygon", open));

    expect(errorMessages).toEqual([OPEN_ROW]);
  });

  it("is an error of its row when a WKT polygon is open", async () => {
    const { errorMessages } = await readRows(
      withCoordinates("WKT", "Polygon", "POLYGON ((0 0, 1 0, 1 1, 0 1))")
    );

    expect(errorMessages).toEqual([OPEN_ROW]);
  });

  it("is an error when the second polygon of a GeoJSON MultiPolygon is open", async () => {
    const multi =
      "[[[[0,0],[1,0],[1,1],[0,0]]],[[[2,2],[3,2],[3,3],[2,3]]]]";

    const { errorMessages } = await readRows(withCoordinates("GeoJSON", "MultiPolygon", multi));

    expect(errorMessages).toEqual([OPEN_ROW]);
  });

  it("is an error when a WKT MultiPolygon has an open ring", async () => {
    const wkt = "MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)), ((2 2, 3 2, 3 3, 2 3)))";

    const { errorMessages } = await readRows(withCoordinates("WKT", "MultiPolygon", wkt));

    expect(errorMessages).toEqual([OPEN_ROW]);
  });

  it("says the same in English", async () => {
    const file = sheetFile(HEADERS.en, [
      farm("F1"),
      withCoordinates("WKT", "Polygon", "POLYGON ((0 0, 1 0, 1 1, 0 1))"),
    ]);

    const { errorMessages } = await read(file, null, "en");

    expect(errorMessages).toEqual([
      "The polygon in row 5 is not closed: its last coordinate must equal the first.",
    ]);
  });

  it("gives no error to a closed GeoJSON or WKT polygon", async () => {
    const { errorMessages } = await readRows(
      withCoordinates("WKT", "Polygon", "POLYGON ((0 0, 1 0, 1 1, 0 0))"),
      withCoordinates("GeoJSON", "Polygon", "[[[0,0],[1,0],[1,1],[0,0]]]")
    );

    expect(errorMessages).toEqual([]);
  });

  it("keeps only the invalid-coordinates error for unreadable GeoJSON", async () => {
    const { errorMessages } = await readRows(withCoordinates("GeoJSON", "Polygon", "[[[0,0],[1,0"));

    expect(errorMessages).toEqual(["Coordenadas inválidas en la fila 5"]);
  });
});
