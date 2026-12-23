import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { makeCustomField } from "@/test/factories";
import { toFile } from "@/test/files";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { defaultUploadFields } from "@/test/uploadFields";
import { loadExcelFileFarmsData, validateData, validateRows } from "./excel";

// The upload's mandatory attributes (excel.ts keeps them private).
const MANDATORY = [
  "producerName",
  "productionDate",
  "productionQuantity",
  "productionQuantityUnit",
  "coordinatesFormat",
  "geometryType",
  "farmCoordinates",
  "cropType",
];

const POLYGON = "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]";

type Row = Record<string, string | number | null>;

const validRow = (overrides: Row = {}): Row => ({
  producerName: "Ana Pérez",
  productionDate: "2024-11-25T00:00:00.000Z",
  productionQuantity: 48.5,
  productionQuantityUnit: "kg",
  coordinatesFormat: "GeoJSON",
  geometryType: "Polygon",
  farmCoordinates: POLYGON,
  cropType: "Café",
  ...overrides,
});

const validate = async (data: Row[], language: TestLocale = "es") => {
  const { t } = await createTestI18n(language);
  return validateData({ data, mandatoryHeaders: MANDATORY, t, language });
};

describe("validateData", () => {
  it("accepts complete rows in every supported format", async () => {
    expect(
      await validate([
        validRow(),
        validRow({ geometryType: "Point", farmCoordinates: "[-84.3, 10.1]" }),
        validRow({ coordinatesFormat: "WKT", farmCoordinates: "POLYGON ((-84.37 10.14, -84.36 10.14, -84.36 10.15, -84.37 10.14))" }),
        validRow({ coordinatesFormat: "WKT", geometryType: "Point", farmCoordinates: "point(-84.3 10.1)" }),
      ])
    ).toEqual([]);
  });

  it("names the coordinates column as the template prints it when its cell is empty", async () => {
    const [message] = await validate([validRow({ farmCoordinates: "" })], "es");

    expect(message).toContain("coordenadas parcela");
    expect(message).not.toContain("coordenadas finca");
  });

  it("names the missing header and the template row, in each language", async () => {
    expect(await validate([validRow({ producerName: null })], "es")).toEqual([
      "Falta dato obligatorio (nombre productor) en la fila 4",
    ]);
    expect(await validate([validRow(), validRow({ cropType: "" })], "en")).toEqual([
      "Missing mandatory data (crop type) in row 5",
    ]);
  });

  it("rejects an unknown coordinates format", async () => {
    expect(await validate([validRow({ coordinatesFormat: "KML" })])).toContain(
      "Formato de coordenadas inválido en la fila 4"
    );
  });

  it("rejects an unknown geometry type", async () => {
    expect(await validate([validRow({ geometryType: "LineString" })], "en")).toContain(
      "Invalid geometry type in row 4"
    );
  });

  // A farm of several parts, with a hole in its first one
  const MULTIPOLYGON = JSON.stringify([
    [
      [[-84.37, 10.14], [-84.36, 10.14], [-84.36, 10.15], [-84.37, 10.14]],
      [[-84.368, 10.142], [-84.365, 10.142], [-84.365, 10.145], [-84.368, 10.142]],
    ],
    [[[-84.3, 10.1], [-84.29, 10.1], [-84.29, 10.11], [-84.3, 10.1]]],
  ]);

  it.each(["Polygon", "MultiPolygon"])(
    "accepts holes and several parts declared as %s",
    async (geometryType) => {
      expect(
        await validate([
          validRow({ geometryType, farmCoordinates: MULTIPOLYGON }),
          validRow({ geometryType }),
          validRow({
            geometryType,
            coordinatesFormat: "WKT",
            farmCoordinates:
              "MULTIPOLYGON (((-84.37 10.14, -84.36 10.14, -84.36 10.15, -84.37 10.14)), ((-84.3 10.1, -84.29 10.1, -84.29 10.11, -84.3 10.1)))",
          }),
        ])
      ).toEqual([]);
    }
  );

  it.each([
    ["WKT that isn't a point or polygon", { coordinatesFormat: "WKT", farmCoordinates: "LINESTRING (-84.3 10.1, -84.2 10.2)" }],
    ["a GeoJSON point out of range", { geometryType: "Point", farmCoordinates: "[-200, 10]" }],
    ["a GeoJSON point that isn't a pair", { geometryType: "Point", farmCoordinates: "[-84.3]" }],
    ["a GeoJSON polygon ring with fewer than 4 points", { farmCoordinates: "[[[-84.37,10.14],[-84.36,10.14],[-84.37,10.14]]]" }],
    ["a GeoJSON polygon without rings", { farmCoordinates: "[]" }],
    ["coordinates that aren't JSON", { farmCoordinates: "not json" }],
  ])("rejects %s", async (_, overrides) => {
    expect(await validate([validRow(overrides)])).toEqual([
      "Coordenadas inválidas en la fila 4",
    ]);
  });
});

describe("validateRows", () => {
  const rows = async (data: Row[]) => {
    const { t } = await createTestI18n("es");
    return validateRows({ data, mandatoryHeaders: MANDATORY, t, language: "es" });
  };

  it("returns one array per row, empty for a valid row, in the order of the input", async () => {
    expect(await rows([validRow(), validRow({ producerName: null }), validRow()])).toEqual([
      [],
      ["Falta dato obligatorio (nombre productor) en la fila 5"],
      [],
    ]);
  });

  it("flattens to what validateData reports", async () => {
    const data = [validRow({ cropType: null }), validRow({ coordinatesFormat: "KML" })];
    expect((await rows(data)).flat()).toEqual(await validate(data));
  });

  it("reports an unreadable end date with its row", async () => {
    expect(await rows([validRow({ productionDateEnd: "13/13/2024" })])).toEqual([
      [
        "Fecha de fin de producción inválida (13/13/2024) en la fila 4. Usa dd/mm/aaaa o aaaa-mm-dd",
      ],
    ]);
  });

  it("reports an end date before the start date", async () => {
    expect(
      await rows([
        validRow({ productionDate: "2024-06-30", productionDateEnd: "2024-01-01" }),
      ])
    ).toEqual([
      ["La fecha de fin de producción es anterior a la de inicio en la fila 4"],
    ]);
  });

  it("accepts an end date on the start date", async () => {
    expect(
      await rows([
        validRow({ productionDate: "2024-06-30", productionDateEnd: "2024-06-30" }),
      ])
    ).toEqual([[]]);
  });
});

describe("loadExcelFileFarmsData and the coordinates header", () => {
  const readWith = async (coordinatesHeader: string) => {
    const headers = [
      "ID",
      "Nombre productor",
      "Fecha producción",
      "Cantidad producción",
      "Unidad cantidad producción",
      "Formato coordenadas",
      "Tipo geometría",
      coordinatesHeader,
      "Tipo de cultivo",
    ];
    const farm = [
      "F1",
      "Ana Pérez",
      new Date(2024, 10, 25),
      48.5,
      "kg",
      "GeoJSON",
      "Polygon",
      POLYGON,
      "Café",
    ];
    const sheet = XLSX.utils.aoa_to_sheet(
      [headers.map(() => "OBLIGATORIO"), headers, headers.map(() => "ejemplo"), farm],
      { cellDates: true }
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const { t } = await createTestI18n("es");
    return loadExcelFileFarmsData(toFile(bytes, "datos.xlsx"), t, "es", "CO", {
      fields: defaultUploadFields,
    });
  };

  it("reads a file with 'Coordenadas parcela' like one with 'Coordenadas finca'", async () => {
    const current = await readWith("Coordenadas parcela");
    const legacy = await readWith("Coordenadas finca");

    expect(current.errorMessages).toEqual([]);
    expect(current.fileErrors).toEqual([]);
    expect(current.data).toHaveLength(1);
    expect(current.data[0].farmCoordinates).toBe(POLYGON);
    expect(current.data).toEqual(legacy.data);
    expect(legacy.errorMessages).toEqual([]);
  });
});

describe("loadExcelFileFarmsData after a field was deleted", () => {
  const headers = [
    "ID",
    "Nombre productor",
    "Fecha producción",
    "Cantidad producción",
    "Unidad cantidad producción",
    "Formato coordenadas",
    "Tipo geometría",
    "Coordenadas finca",
    "Tipo de cultivo",
    "Certificación RFA",
  ];
  const farmRow = [
    "F1",
    "Ana Pérez",
    new Date(2024, 10, 25),
    48.5,
    "kg",
    "GeoJSON",
    "Polygon",
    POLYGON,
    "Café",
    "RFA-123",
  ];

  const templateFile = () => {
    const sheet = XLSX.utils.aoa_to_sheet(
      [headers.map(() => "OBLIGATORIO"), headers, headers.map(() => "ejemplo"), farmRow],
      { cellDates: true }
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    return toFile(bytes, "datos.xlsx");
  };

  const read = async (fields: typeof defaultUploadFields) => {
    const { t } = await createTestI18n("es");
    return loadExcelFileFarmsData(templateFile(), t, "es", "CO", { fields });
  };

  it("reads the column while the country still has the field", async () => {
    const { data } = await read([...defaultUploadFields, makeCustomField()]);
    expect(data[0].attributes).toEqual({ certificac: "RFA-123" });
  });

  it("ignores the column of a field the country no longer has, without an error", async () => {
    const { data, errorMessages, fileErrors } = await read(defaultUploadFields);
    expect(errorMessages).toEqual([]);
    expect(fileErrors).toEqual([]);
    expect(data).toHaveLength(1);
    expect(data[0]).not.toHaveProperty("attributes");
    expect(data[0]).not.toHaveProperty("Certificación RFA");
  });
});

describe("loadExcelFileFarmsData and the example row", () => {
  const headers = [
    "ID",
    "Nombre productor",
    "Fecha producción",
    "Cantidad producción",
    "Unidad cantidad producción",
    "Formato coordenadas",
    "Tipo geometría",
    "Coordenadas finca",
    "Tipo de cultivo",
  ];
  const farm = (id: string, coordinates = POLYGON, date: unknown = new Date(2024, 10, 25)) => [
    id,
    "Ana Pérez",
    date,
    48.5,
    "kg",
    "GeoJSON",
    "Polygon",
    coordinates,
    "Café",
  ];
  const blank = headers.map(() => null);
  const TEMPLATE_EXAMPLE = headers.map(() => "dd/mm/aaaa\n25/11/2024");

  // Row 1 is the group title, row 2 the headers, row 3 the example, then the farms
  const fileWith = (rows: unknown[][]) => {
    const sheet = XLSX.utils.aoa_to_sheet(
      [headers.map(() => "OBLIGATORIO"), headers, ...rows],
      { cellDates: true }
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    return toFile(bytes, "datos.xlsx");
  };
  const read = async (rows: unknown[][]) => {
    const { t } = await createTestI18n("es");
    return loadExcelFileFarmsData(fileWith(rows), t, "es", "CO", {
      fields: defaultUploadFields,
    });
  };
  const NOTICE =
    "La fila 3 es la del ejemplo y no se lee. Si es una parcela, muévela a la fila 4 o más abajo.";

  it("reads the farms of rows 4 to 6 when row 3 is empty", async () => {
    const { data, rowNumbers, errorMessages } = await read([
      blank,
      farm("QA-301"),
      farm("QA-302", "[[malformed"),
      farm("QA-303"),
    ]);

    expect(data.map((row) => row.id)).toEqual(["QA-301", "QA-302", "QA-303"]);
    expect(rowNumbers).toEqual([4, 5, 6]);
    expect(errorMessages).toEqual(["Coordenadas inválidas en la fila 5"]);
  });

  it.each<[string, unknown, string]>([
    ["a negative quantity", -3, "-3"],
    ["a text of 400 nines", "9".repeat(400), `${"9".repeat(40)}…`],
  ])("marks %s of a farm as out of range, naming its row", async (_label, value, shown) => {
    const row = farm("QA-1");
    row[3] = value;
    const { data, rowNumbers, errorMessages } = await read([blank, row]);

    expect(rowNumbers).toEqual([4]);
    expect(data).toHaveLength(1);
    expect(errorMessages).toEqual([
      `«Cantidad producción» (${shown}) en la fila 4 debe ser un número positivo y finito.`,
    ]);
  });

  it("does not mark a quantity of 0 as out of range", async () => {
    const row = farm("QA-1");
    row[3] = 0;
    const { errorMessages } = await read([blank, row]);

    expect(errorMessages.join("\n")).not.toContain("positivo y finito");
  });

  it("numbers a farm after a blank row by its row in the file", async () => {
    const { data, rowNumbers, errorMessages } = await read([
      TEMPLATE_EXAMPLE,
      farm("QA-1"),
      blank,
      farm("QA-2", "[[malformed"),
    ]);

    expect(data).toHaveLength(2);
    expect(rowNumbers).toEqual([4, 6]);
    expect(errorMessages).toEqual(["Coordenadas inválidas en la fila 6"]);
  });

  it("numbers a missing required field by the file row", async () => {
    const { t } = await createTestI18n("es");
    const sheet = XLSX.utils.aoa_to_sheet(
      [
        [...headers, "x"].map(() => "OBLIGATORIO"),
        [...headers, "Asociación"],
        [...TEMPLATE_EXAMPLE, "ejemplo"],
        [...farm("QA-1"), "Cooperativa del Sur"],
        blank,
        [...farm("QA-2"), null],
      ],
      { cellDates: true }
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const fields = defaultUploadFields.map((field) =>
      field.id === "association" ? { ...field, required: true } : field
    );

    const { errorMessages } = await loadExcelFileFarmsData(
      toFile(bytes, "datos.xlsx"),
      t,
      "es",
      "CO",
      { fields }
    );

    expect(errorMessages).toEqual(["Falta dato obligatorio (Asociación) en la fila 6"]);
  });

  it("numbers a custom field's problem by the file row", async () => {
    const { t } = await createTestI18n("es");
    const withCustom = (row: unknown[], value: unknown) => [...row, value];
    const sheet = XLSX.utils.aoa_to_sheet(
      [
        [...headers, "x"].map(() => "OBLIGATORIO"),
        [...headers, "Certificación RFA"],
        [...TEMPLATE_EXAMPLE, "ejemplo"],
        withCustom(farm("QA-1"), "RFA-1"),
        blank,
        withCustom(farm("QA-2"), null),
      ],
      { cellDates: true }
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });

    const { errorMessages } = await loadExcelFileFarmsData(
      toFile(bytes, "datos.xlsx"),
      t,
      "es",
      "CO",
      { fields: [...defaultUploadFields, makeCustomField({ required: true })] }
    );

    expect(errorMessages).toEqual(["Falta dato obligatorio (Certificación RFA) en la fila 6"]);
  });

  it("doesn't read a farm on row 3 and warns about it", async () => {
    const { data, notices } = await read([
      farm("QA-1", POLYGON, new Date(2025, 1, 10)),
      farm("QA-2"),
    ]);

    expect(data.map((row) => row.id)).toEqual(["QA-2"]);
    expect(notices).toEqual([NOTICE]);
  });

  it("doesn't warn when row 3 is the template's example", async () => {
    const { data, notices } = await read([TEMPLATE_EXAMPLE, farm("QA-1")]);

    expect(data).toHaveLength(1);
    expect(notices).toEqual([]);
  });

  it("doesn't warn when row 3 is empty", async () => {
    const { notices } = await read([blank, farm("QA-1")]);

    expect(notices).toEqual([]);
  });
  describe("without a production date column", () => {
    const noDate = (row: unknown[]) => row.filter((_, idx) => idx !== 2);
    const noDateHeaders = noDate(headers);
    const noDateFields = defaultUploadFields.map((field) =>
      field.id === "productionDate"
        ? { ...field, enabled: false, required: false }
        : field
    );
    const readNoDate = async (rows: unknown[][]) => {
      const { t } = await createTestI18n("es");
      const sheet = XLSX.utils.aoa_to_sheet(
        [
          noDateHeaders.map(() => "OBLIGATORIO"),
          noDateHeaders,
          ...rows.map(noDate),
        ],
        { cellDates: true }
      );
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, "Plantilla");
      const bytes: ArrayBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
      return loadExcelFileFarmsData(toFile(bytes, "datos.xlsx"), t, "es", "CO", {
        fields: noDateFields,
      });
    };

    it("warns about a farm on row 3 by its ID", async () => {
      const { data, notices } = await readNoDate([farm("QA-1"), farm("QA-2")]);

      expect(data.map((row) => row.id)).toEqual(["QA-2"]);
      expect(notices).toEqual([NOTICE]);
    });

    it("doesn't warn when row 3 is the template's example", async () => {
      const example = TEMPLATE_EXAMPLE.map((cell, idx) =>
        idx === 0 ? "Ejemplo \n(no borrar esta fila)" : cell
      );
      const { notices } = await readNoDate([example, farm("QA-1")]);

      expect(notices).toEqual([]);
    });

    it("doesn't warn when row 3 is the geo template's example", async () => {
      const example = TEMPLATE_EXAMPLE.map((cell, idx) =>
        idx === 0 ? "F-001\n(ejemplo: no borrar esta fila)" : cell
      );
      const { notices } = await readNoDate([example, farm("QA-1")]);

      expect(notices).toEqual([]);
    });

    it("doesn't warn when row 3 has no ID", async () => {
      const { notices } = await readNoDate([blank, farm("QA-1")]);

      expect(notices).toEqual([]);
    });
  });
});
