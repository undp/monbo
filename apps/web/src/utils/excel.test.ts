import { describe, expect, it } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { validateData, validateRows } from "./excel";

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
