import { useContext, type ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { importGeoFile } from "@/api/farms";
import { getCountries } from "@/api/countries";
import { getUploadReports } from "@/api/uploadReports";
import { getLayerCategories } from "@/api/layerCategories";
import { getMaps } from "@/api/layerAnalysis";
import { SnackbarContext, type SnackbarType } from "@/context/SnackbarContext";
import DataProvider, {
  DataContext,
  resetDataStoreForTests,
} from "@/context/DataContext";
import { createTestI18n } from "@/test/i18n";
import type { ImportedFile } from "@/interfaces/Farm";
import { deferred } from "@/test/deferred";
import { readTemplateFixture, toFile } from "@/test/files";
import { renderHookWithData } from "@/test/renderWithData";
import type { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import type { UploadReport } from "@/interfaces/UploadReport";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import {
  canAttachExcel,
  isUploadable,
  rereadSources,
  sourceErrors,
  sourceListedRows,
  sourceNotices,
} from "@/utils/uploadSources";
import { useUploadSources } from "./useUploadSources";

vi.mock("@/api/countries", () => ({ getCountries: vi.fn() }));
vi.mock("@/api/uploadReports", () => ({ getUploadReports: vi.fn() }));
vi.mock("@/api/layerCategories", () => ({ getLayerCategories: vi.fn() }));
vi.mock("@/api/layerAnalysis", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/layerAnalysis")>()),
  getMaps: vi.fn(),
}));
vi.mock("@/api/farms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/farms")>()),
  importGeoFile: vi.fn(),
}));

// rereadSources is spied so a test can hold the country change's re-read open
vi.mock("@/utils/uploadSources", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/utils/uploadSources")>();
  return { ...actual, rereadSources: vi.fn(actual.rereadSources) };
});
const { rereadSources: actualRereadSources } = await vi.importActual<
  typeof import("@/utils/uploadSources")
>("@/utils/uploadSources");

/** Holds the next re-read until the test releases it. */
const holdNextReread = () => {
  const gate = deferred<void>();
  vi.mocked(rereadSources).mockImplementationOnce(async (sources, context) => {
    await gate.promise;
    return actualRereadSources(sources, context);
  });
  return gate;
};

const MANUAL_ROW: FarmRow = {
  id: "F-9",
  producerName: "José Mora",
  productionDate: "2025-03-15",
  productionQuantity: 300,
  productionQuantityUnit: "kg",
  cropType: "Cacao",
  coordinatesFormat: "GeoJSON",
  geometryType: "Polygon",
  farmCoordinates: "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]",
  documents: [],
};

// A GeoJSON whose farm declares Colombia, as /farms/import reads it
const COLOMBIAN_FARM: ImportedFile = {
  format: "geojson",
  features: [
    {
      position: 1,
      properties: {
        id: "F-1",
        ProducerCountry: "CO",
        producerName: "María Muñoz",
        productionDate: "2025-03-15",
        productionQuantity: 1200,
        productionQuantityUnit: "kg",
        cropType: "Café",
      },
      geometryType: "Polygon",
      farmCoordinates:
        "POLYGON ((-74.1 4.6, -74.09 4.6, -74.09 4.61, -74.1 4.6))",
      errors: [],
    },
  ],
};

// A KMZ whose placemark declares Colombia and carries no data: its Excel brings it
const COLOMBIAN_PLACEMARK: ImportedFile = {
  format: "kmz",
  features: [
    {
      position: 1,
      properties: { Name: "F-1", PAIS: "CO" },
      geometryType: "Polygon",
      farmCoordinates:
        "POLYGON ((-74.1 4.6, -74.09 4.6, -74.09 4.61, -74.1 4.6))",
      errors: [],
    },
  ],
};

/** The production Excel (option 3's template) with one row, F-1. */
const productionExcel = () => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  XLSX.utils.sheet_add_aoa(
    sheet,
    [["F-1", "Ana Pérez", new Date(2024, 10, 25), null, 48.5, "kg", "Alajuela", null, null, null, 6.71, "Café"]],
    { origin: "A4", cellDates: true }
  );
  return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), "datos.xlsx");
};

/** An Excel of two farms: the first has malformed coordinates, the second is valid. */
const invalidThenValidExcel = () => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const row = (id: string, coordinates: string) => [
    id, "Ana Pérez", new Date(2024, 10, 25), null, 48.5, "kg", "Alajuela",
    "GeoJSON", "Polygon", coordinates, 6.71, "Café",
  ];
  XLSX.utils.sheet_add_aoa(
    sheet,
    [
      row("F-1", "[[malformed"),
      row("F-2", "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]"),
    ],
    { origin: "A4", cellDates: true }
  );
  return workbook;
};

const OTHER_COUNTRY =
  "Este archivo tiene parcelas en Colombia. Monbo analiza un país a la vez: sube solo las parcelas de Costa Rica, o elige otro país.";

/** The Excel template with a farm (not the example) on its row 3 and F-2 on row 4. */
const farmOnRowThreeExcel = () => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const row = (id: string) => [
    id, "Ana Pérez", new Date(2025, 1, 10), null, 48.5, "kg", "Alajuela",
    "GeoJSON", "Polygon", "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]",
    6.71, "Café",
  ];
  XLSX.utils.sheet_add_aoa(sheet, [row("F-1"), row("F-2")], {
    origin: "A3",
    cellDates: true,
  });
  return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), "datos.xlsx");
};

/** The production Excel with a farm on its row 3 and F-1 on row 4. */
const farmOnRowThreeProductionExcel = () => {
  const bytes = readTemplateFixture("es");
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const row = (id: string) => [
    id, "Ana Pérez", new Date(2025, 1, 10), null, 48.5, "kg", "Alajuela",
    null, null, null, 6.71, "Café",
  ];
  XLSX.utils.sheet_add_aoa(sheet, [row("F-0"), row("F-1")], {
    origin: "A3",
    cellDates: true,
  });
  return toFile(XLSX.write(workbook, { type: "array", bookType: "xlsx" }), "datos.xlsx");
};

const renderUpload = (country: string | null) =>
  renderHookWithData(
    ({ selectedCountry }: { selectedCountry: string | null }) =>
      useUploadSources(selectedCountry),
    { initialProps: { selectedCountry: country } }
  );

beforeEach(() => {
  vi.mocked(getUploadReports).mockResolvedValue([makeReport([])]);
  vi.mocked(importGeoFile).mockReset();
});

describe("useUploadSources notices", () => {
  type OpenParams = { message: string; type: SnackbarType; autoClose?: boolean };
  const ROW_THREE_NOTICE =
    "La fila 3 es la del ejemplo y no se lee. Si es una parcela, muévela a la fila 4 o más abajo.";

  const renderWithSnackbar = (
    openSnackbar: (params: OpenParams) => void,
    country = "CR"
  ) =>
    renderHookWithData(
      ({ selectedCountry }: { selectedCountry: string | null }) =>
        useUploadSources(selectedCountry),
      {
        initialProps: { selectedCountry: country },
        wrapper: ({ children }) => (
          <SnackbarContext.Provider value={{ openSnackbar }}>
            {children}
          </SnackbarContext.Provider>
        ),
      }
    );

  it("opens one self-closing summary notice for a file added with errors", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const { result } = await renderWithSnackbar(openSnackbar);
    const file = toFile(
      XLSX.write(invalidThenValidExcel(), { type: "array", bookType: "xlsx" }),
      "datos.xlsx"
    );

    await act(() => result.current.addExcelFiles([file]));

    expect(openSnackbar).toHaveBeenCalledTimes(1);
    expect(openSnackbar).toHaveBeenCalledWith({
      message: "1 error en datos.xlsx",
      type: "error",
      autoClose: true,
    });
  });

  it("opens no notice when the listed files are read again after a country change", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_FARM);
    const { result, rerender } = await renderWithSnackbar(openSnackbar, "CO");
    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "fincas.geojson")])
    );
    expect(openSnackbar).not.toHaveBeenCalled();

    rerender({ selectedCountry: "CR" });
    await waitFor(() =>
      expect(isUploadable(result.current.sources[0])).toBe(false)
    );
    await waitFor(() => expect(result.current.reading).toBe(false));

    expect(openSnackbar).not.toHaveBeenCalled();
  });

  it("lists a damaged and a blank Excel with their error, and stops reading", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const { result } = await renderWithSnackbar(openSnackbar);
    const template = readTemplateFixture("es");
    const blank = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(blank, XLSX.utils.aoa_to_sheet([]), "Hoja1");

    await act(() =>
      result.current.addExcelFiles([
        toFile(template.slice(0, template.length / 2), "cortado.xlsx"),
        toFile(XLSX.write(blank, { type: "array", bookType: "xlsx" }), "blanco.xlsx"),
      ])
    );

    expect(result.current.reading).toBe(false);
    expect(result.current.sources.map(sourceErrors)).toEqual([
      ["No se pudo leer el archivo. Revisa que sea un Excel (.xlsx o .xls) válido y sin contraseña"],
      ["El archivo está vacío"],
    ]);
    expect(openSnackbar.mock.calls.map(([{ message }]) => message)).toEqual([
      "1 error en cortado.xlsx",
      "1 error en blanco.xlsx",
    ]);
    consoleError.mockRestore();
  });

  it("opens no notice for a geo file whose only problem is missing data", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_PLACEMARK);
    const { result } = await renderWithSnackbar(openSnackbar, "CO");

    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "poligonos.kmz")])
    );

    expect(sourceErrors(result.current.sources[0]).length).toBeGreaterThan(0);
    expect(openSnackbar).not.toHaveBeenCalled();
  });

  it("opens a notice for a geo file with missing data and another blocking error", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const [placemark] = COLOMBIAN_PLACEMARK.features;
    vi.mocked(importGeoFile).mockResolvedValue({
      ...COLOMBIAN_PLACEMARK,
      features: [
        placemark,
        { ...placemark, position: 2, properties: { Name: "F-2", PAIS: "PE" } },
      ],
    });
    const { result } = await renderWithSnackbar(openSnackbar, "CO");

    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "poligonos.kmz")])
    );

    const count = sourceErrors(result.current.sources[0]).length;
    expect(openSnackbar).toHaveBeenCalledTimes(1);
    expect(openSnackbar).toHaveBeenCalledWith({
      message: `${count} errores en poligonos.kmz`,
      type: "error",
      autoClose: true,
    });
  });

  it("keeps the row 3 notice with the file instead of opening a warning", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const { result } = await renderWithSnackbar(openSnackbar);

    await act(() => result.current.addExcelFiles([farmOnRowThreeExcel()]));

    expect(openSnackbar).not.toHaveBeenCalled();
    expect(sourceNotices(result.current.sources[0])).toEqual([ROW_THREE_NOTICE]);
    expect(sourceListedRows(result.current.sources[0]).map(({ row }) => row.id)).toEqual(
      ["F-2"]
    );
  });

  it("keeps the row 3 notice with the file when an Excel is attached to a geo file", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_PLACEMARK);
    const { result } = await renderWithSnackbar(openSnackbar, "CO");
    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "poligonos.kmz")])
    );
    const [source] = result.current.sources;
    if (!canAttachExcel(source)) throw new Error("expected a geo source");

    await act(() => result.current.attach(source, farmOnRowThreeProductionExcel()));

    expect(openSnackbar).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "warning" })
    );
    expect(sourceNotices(result.current.sources[0])).toEqual([ROW_THREE_NOTICE]);
  });

  it("returns the keys of the files it listed, and the file it left out", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const { result } = await renderWithSnackbar(openSnackbar);
    const production = productionExcel();

    let outcome: { added: string[]; withoutCoordinates: File[] } = {
      added: [],
      withoutCoordinates: [],
    };
    await act(async () => {
      outcome = await result.current.addExcelFiles([farmOnRowThreeExcel(), production]);
    });

    expect(result.current.sources).toHaveLength(1);
    expect(outcome).toEqual({
      added: [result.current.sources[0].key],
      withoutCoordinates: [production],
    });
  });

  it("opens one short notice that closes by itself for an Excel without coordinates, and returns the file", async () => {
    const openSnackbar = vi.fn<(params: OpenParams) => void>();
    const { result } = await renderWithSnackbar(openSnackbar);
    const production = productionExcel();

    let outcome: { added: string[]; withoutCoordinates: File[] } | undefined;
    await act(async () => {
      outcome = await result.current.addExcelFiles([production]);
    });

    expect(result.current.sources).toEqual([]);
    expect(openSnackbar).toHaveBeenCalledTimes(1);
    expect(openSnackbar).toHaveBeenCalledWith({
      message: "datos.xlsx no tiene coordenadas",
      type: "error",
      autoClose: true,
    });
    expect(outcome?.added).toEqual([]);
    expect(outcome?.withoutCoordinates).toHaveLength(1);
    expect(outcome?.withoutCoordinates[0]).toBe(production);
  });
});

describe("useUploadSources", () => {
  it("reads the listed files again when the selected country changes", async () => {
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_FARM);
    const { result, rerender } = await renderUpload("CO");

    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "fincas.geojson")])
    );
    expect(result.current.sources).toHaveLength(1);
    expect(isUploadable(result.current.sources[0])).toBe(true);

    // The user picks Costa Rica in the header: the file's farms are in Colombia
    rerender({ selectedCountry: "CR" });

    await waitFor(() =>
      expect(isUploadable(result.current.sources[0])).toBe(false)
    );
    expect(sourceErrors(result.current.sources[0])).toEqual([OTHER_COUNTRY]);
    expect(result.current.reading).toBe(false);

    // And back
    rerender({ selectedCountry: "CO" });
    await waitFor(() =>
      expect(isUploadable(result.current.sources[0])).toBe(true)
    );
  });

  it("checks a file whose read ends after the country changed against the new country", async () => {
    const imported = deferred<ImportedFile>();
    vi.mocked(importGeoFile).mockReturnValue(imported.promise);
    const { result, rerender } = await renderUpload("CO");

    // The file is still being read by the API when the user picks Costa Rica
    let adding!: Promise<string[]>;
    act(() => {
      adding = result.current.addGeoFiles([
        toFile(new Uint8Array([1]), "fincas.geojson"),
      ]);
    });
    expect(result.current.reading).toBe(true);
    rerender({ selectedCountry: "CR" });
    await act(async () => {
      imported.resolve(COLOMBIAN_FARM);
      await adding;
    });

    expect(result.current.sources).toHaveLength(1);
    expect(isUploadable(result.current.sources[0])).toBe(false);
    expect(sourceErrors(result.current.sources[0])).toEqual([OTHER_COUNTRY]);
    expect(result.current.reading).toBe(false);
  });

  it("checks an Excel attached while the country changed against the new country", async () => {
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_PLACEMARK);
    const { result, rerender } = await renderUpload("CO");
    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "poligonos.kmz")])
    );
    const [source] = result.current.sources;
    if (!canAttachExcel(source)) throw new Error("expected a geo source");

    // The Excel is being read when the user picks Costa Rica
    let attaching!: Promise<void>;
    act(() => {
      attaching = result.current.attach(source, productionExcel());
    });
    rerender({ selectedCountry: "CR" });
    await act(() => attaching);

    const [joined] = result.current.sources;
    expect(canAttachExcel(joined) && joined.excel?.name).toBe("datos.xlsx");
    expect(isUploadable(joined)).toBe(false);
    expect(sourceErrors(joined)).toEqual([OTHER_COUNTRY]);
  });

  it("makes a file uploadable once the row that caused its error is deleted", async () => {
    const { result } = await renderUpload("CR");
    await act(() =>
      result.current.addExcelFiles([
        toFile(
          XLSX.write(invalidThenValidExcel(), { type: "array", bookType: "xlsx" }),
          "datos.xlsx"
        ),
      ])
    );
    const [source] = result.current.sources;
    expect(sourceErrors(source)).toHaveLength(1);
    expect(isUploadable(source)).toBe(false);

    act(() => result.current.removeRow(source, 0));

    const [left] = result.current.sources;
    expect(sourceErrors(left)).toEqual([]);
    expect(isUploadable(left)).toBe(true);
  });

  it("keeps an Excel detached while its geo file is being read again", async () => {
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_PLACEMARK);
    const { result, rerender } = await renderUpload("CO");
    await act(() =>
      result.current.addGeoFileWithExcel(
        toFile(new Uint8Array([1]), "poligonos.kmz"),
        productionExcel()
      )
    );
    const [joined] = result.current.sources;
    if (!canAttachExcel(joined)) throw new Error("expected a geo source");
    expect(isUploadable(joined)).toBe(true);

    // The user removes the Excel while the file is being read again for CR
    const gate = holdNextReread();
    rerender({ selectedCountry: "CR" });
    expect(result.current.reading).toBe(true);
    act(() => result.current.detach(joined));
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.reading).toBe(false));

    const [source] = result.current.sources;
    expect(result.current.sources).toHaveLength(1);
    expect(canAttachExcel(source) && source.excel).toBeNull();
    // Without its Excel, and checked against Costa Rica
    expect(isUploadable(source)).toBe(false);
    // The country first, then the placemark's missing attributes
    const errors = sourceErrors(source);
    expect(errors[0]).toBe(OTHER_COUNTRY);
    expect(errors.slice(1)).toHaveLength(5);
    expect(
      errors.slice(1).every((message) => message.includes("Falta dato obligatorio"))
    ).toBe(true);
  });

  it("keeps a manual farm saved while the files are being read again", async () => {
    vi.mocked(importGeoFile).mockResolvedValue(COLOMBIAN_FARM);
    const { result, rerender } = await renderUpload("CO");
    await act(() =>
      result.current.addGeoFiles([toFile(new Uint8Array([1]), "fincas.geojson")])
    );
    act(() => result.current.saveManual(MANUAL_ROW));
    const manualKey = result.current.sources[1].key;

    const gate = holdNextReread();
    rerender({ selectedCountry: "CR" });
    act(() =>
      result.current.saveManual({ ...MANUAL_ROW, id: "F-9 bis" }, manualKey)
    );
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.reading).toBe(false));

    expect(result.current.sources[1]).toMatchObject({
      kind: "manual",
      row: { id: "F-9 bis" },
    });
    expect(sourceErrors(result.current.sources[0])).toEqual([OTHER_COUNTRY]);
  });
});

describe("useUploadSources, kept for the flow", () => {
  const mountKept = async (
    openSnackbar: (params: {
      message: string;
      type: SnackbarType;
      autoClose?: boolean;
    }) => void = () => {}
  ) => {
    const i18n = await createTestI18n("es");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nextProvider i18n={i18n}>
        <SnackbarContext.Provider value={{ openSnackbar }}>
          <DataProvider locale="es">{children}</DataProvider>
        </SnackbarContext.Provider>
      </I18nextProvider>
    );
    return renderHook(
      () => ({
        upload: useUploadSources("CR", { kept: true }),
        context: useContext(DataContext),
      }),
      { wrapper }
    );
  };

  beforeEach(() => {
    vi.mocked(getCountries).mockResolvedValue([]);
    resetDataStoreForTests();
  });

  it("finds the list again when the page is mounted again, until the flow starts over", async () => {
    const first = await mountKept();
    act(() => first.result.current.upload.saveManual(MANUAL_ROW));
    expect(first.result.current.upload.sources).toHaveLength(1);
    first.unmount();

    const second = await mountKept();
    expect(second.result.current.upload.sources).toHaveLength(1);

    act(() => second.result.current.context.resetAnalysis());
    expect(second.result.current.upload.sources).toEqual([]);
  });

  it("counts every change to the list, so an unchanged one can be told apart", async () => {
    const { result } = await mountKept();
    const revision = () => result.current.context.uploadSourcesRevision;
    const start = revision();

    act(() => result.current.upload.saveManual(MANUAL_ROW));
    const added = revision();
    expect(added).toBeGreaterThan(start);

    act(() =>
      result.current.upload.saveManual(
        { ...MANUAL_ROW, producerName: "Otra" },
        result.current.upload.sources[0].key
      )
    );
    const edited = revision();
    expect(edited).toBeGreaterThan(added);

    act(() =>
      result.current.upload.removeRow(result.current.upload.sources[0], 0)
    );
    expect(revision()).toBeGreaterThan(edited);

    // Nothing else moves it
    const settled = revision();
    act(() => result.current.context.setFarmsSourcesRevision(settled));
    expect(revision()).toBe(settled);
    expect(result.current.context.farmsSourcesRevision).toBe(settled);
  });

  it("deletes one farm of the list", async () => {
    const { result } = await mountKept();
    act(() => result.current.upload.saveManual(MANUAL_ROW));

    act(() =>
      result.current.upload.removeRow(result.current.upload.sources[0], 0)
    );

    expect(result.current.upload.sources).toEqual([]);
  });

  it("doesn't bring back a file whose read ends after the flow started over", async () => {
    const imported = deferred<ImportedFile>();
    vi.mocked(importGeoFile).mockReturnValue(imported.promise);
    const { result } = await mountKept();

    let adding!: Promise<string[]>;
    act(() => {
      adding = result.current.upload.addGeoFiles([
        toFile(new Uint8Array([1]), "fincas.geojson"),
      ]);
    });
    act(() => result.current.context.resetAnalysis());
    await act(async () => {
      imported.resolve(COLOMBIAN_FARM);
      await adding;
    });

    expect(result.current.upload.sources).toEqual([]);
    expect(result.current.upload.reading).toBe(false);
  });

  it("returns no key for a file whose read ends after the flow started over", async () => {
    const imported = deferred<ImportedFile>();
    vi.mocked(importGeoFile).mockReturnValue(imported.promise);
    const { result } = await mountKept();

    let adding!: Promise<string[]>;
    act(() => {
      adding = result.current.upload.addGeoFiles([
        toFile(new Uint8Array([1]), "fincas.geojson"),
      ]);
    });
    act(() => result.current.context.resetAnalysis());
    let added: string[] = ["pending"];
    await act(async () => {
      imported.resolve(COLOMBIAN_FARM);
      added = await adding;
    });

    expect(added).toEqual([]);
  });

  it("neither returns nor notifies an Excel without coordinates whose read ends after the flow started over", async () => {
    const openSnackbar = vi.fn();
    const { result } = await mountKept(openSnackbar);

    let adding!: ReturnType<typeof result.current.upload.addExcelFiles>;
    act(() => {
      adding = result.current.upload.addExcelFiles([productionExcel()]);
    });
    act(() => result.current.context.resetAnalysis());
    let outcome: Awaited<typeof adding> | undefined;
    await act(async () => {
      outcome = await adding;
    });

    expect(outcome).toEqual({ added: [], withoutCoordinates: [] });
    expect(openSnackbar).not.toHaveBeenCalled();
  });

  it("keeps the page-local list apart", async () => {
    const { result } = await mountKept();
    act(() => result.current.upload.saveManual(MANUAL_ROW));

    const local = await renderUpload("CR");
    expect(local.result.current.sources).toEqual([]);
  });
});

describe("useUploadSources and the country's upload fields", () => {
  const MISSING_RFA =
    "Falta la columna obligatoria «Certificación RFA».";
  const COLOMBIA_FIELDS: UploadField[] = [
    ...defaultUploadFields,
    {
      kind: "custom",
      id: "rfa",
      type: "text",
      label: { es: "Certificación RFA", en: "RFA certification" },
      enabled: true,
      required: true,
      inReport: true,
      example: null,
    },
  ];

  // Two valid farms in the default template, which has no "Certificación RFA" column
  const defaultTemplateExcel = () => {
    const workbook = invalidThenValidExcel();
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    XLSX.utils.sheet_add_aoa(
      sheet,
      [
        [
          "F-1", "Ana Pérez", new Date(2024, 10, 25), null, 48.5, "kg", "Alajuela",
          "GeoJSON", "Polygon", "[[[-84.37,10.14],[-84.36,10.14],[-84.36,10.15],[-84.37,10.14]]]", 6.71, "Café",
        ],
      ],
      { origin: "A4", cellDates: true }
    );
    return toFile(
      XLSX.write(workbook, { type: "array", bookType: "xlsx" }),
      "datos.xlsx"
    );
  };

  let colombia: ReturnType<typeof deferred<UploadReport[]>>;

  const mount = async () => {
    const i18n = await createTestI18n("es");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nextProvider i18n={i18n}>
        <DataProvider locale="es">{children}</DataProvider>
      </I18nextProvider>
    );
    return renderHook(
      () => {
        const context = useContext(DataContext);
        return { context, upload: useUploadSources(context.selectedCountry) };
      },
      { wrapper }
    );
  };

  beforeEach(() => {
    sessionStorage.clear();
    resetDataStoreForTests();
    vi.mocked(getCountries).mockResolvedValue([{ code: "EC" }, { code: "CO" }]);
    vi.mocked(getMaps).mockResolvedValue([]);
    vi.mocked(getLayerCategories).mockResolvedValue([]);
    colombia = deferred<UploadReport[]>();
    vi.mocked(getUploadReports).mockImplementation((country) =>
      country === "CO" ? colombia.promise : Promise.resolve([makeReport(defaultUploadFields)])
    );
  });

  it("waits for the new country's fields, then reads the file with them and keeps the deleted rows", async () => {
    const { result } = await mount();
    act(() => result.current.context.setSelectedCountry("EC"));
    await waitFor(() => expect(result.current.context.uploadFields).not.toBeNull());
    await act(() => result.current.upload.addExcelFiles([defaultTemplateExcel()]));
    act(() => result.current.upload.removeRow(result.current.upload.sources[0], 0));
    const [listed] = result.current.upload.sources;
    expect(isUploadable(listed)).toBe(true);
    expect(sourceListedRows(listed)).toHaveLength(1);
    expect(result.current.upload.reading).toBe(false);
    vi.mocked(rereadSources).mockClear();

    act(() => result.current.context.setSelectedCountry("CO"));

    // Colombia's fields haven't arrived: nothing is read again and the list can't be sent
    expect(result.current.upload.reading).toBe(true);
    expect(rereadSources).not.toHaveBeenCalled();

    await act(async () => colombia.resolve([makeReport(COLOMBIA_FIELDS)]));
    await waitFor(() => expect(result.current.upload.reading).toBe(false));

    const [reread] = result.current.upload.sources;
    expect(sourceErrors(reread)).toEqual([MISSING_RFA]);
    expect(isUploadable(reread)).toBe(false);
    expect(sourceListedRows(reread)).toHaveLength(1);
  });

  it("reads a file added while the fields load again once they arrive", async () => {
    const { result } = await mount();
    act(() => result.current.context.setSelectedCountry("CO"));
    expect(result.current.context.uploadFields).toBeNull();

    await act(() => result.current.upload.addExcelFiles([defaultTemplateExcel()]));
    expect(result.current.upload.reading).toBe(true);
    expect(sourceErrors(result.current.upload.sources[0])).toEqual([]);

    await act(async () => colombia.resolve([makeReport(COLOMBIA_FIELDS)]));
    await waitFor(() => expect(result.current.upload.reading).toBe(false));

    expect(sourceErrors(result.current.upload.sources[0])).toEqual([MISSING_RFA]);
  });

  it("is not reading while the fields load if the list is empty", async () => {
    const { result } = await mount();
    act(() => result.current.context.setSelectedCountry("CO"));

    expect(result.current.upload.reading).toBe(false);
  });
});

describe("useUploadSources and a drawn farm's fields", () => {
  const MISSING_CROP =
    "Falta «Tipo de cultivo» en esta parcela dibujada. Edítala para completarlo.";
  const OPTIONAL_CROP = defaultUploadFields.map((field) =>
    field.id === "cropType" ? { ...field, required: false } : field
  ) as UploadField[];
  const WITHOUT_CROP: FarmRow = { ...MANUAL_ROW, cropType: null };
  let colombia: ReturnType<typeof deferred<UploadReport[]>>;

  const mount = async () => {
    const i18n = await createTestI18n("es");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <I18nextProvider i18n={i18n}>
        <DataProvider locale="es">{children}</DataProvider>
      </I18nextProvider>
    );
    return renderHook(
      () => {
        const context = useContext(DataContext);
        return { context, upload: useUploadSources(context.selectedCountry) };
      },
      { wrapper }
    );
  };

  beforeEach(() => {
    sessionStorage.clear();
    resetDataStoreForTests();
    vi.mocked(getCountries).mockResolvedValue([{ code: "EC" }, { code: "CO" }]);
    vi.mocked(getMaps).mockResolvedValue([]);
    vi.mocked(getLayerCategories).mockResolvedValue([]);
    colombia = deferred<UploadReport[]>();
    vi.mocked(getUploadReports).mockImplementation((country) =>
      country === "CO"
        ? colombia.promise
        : Promise.resolve([makeReport(OPTIONAL_CROP)])
    );
  });

  const drawWithoutCrop = async () => {
    const hook = await mount();
    act(() => hook.result.current.context.setSelectedCountry("EC"));
    await waitFor(() => expect(hook.result.current.context.uploadFields).not.toBeNull());
    act(() => hook.result.current.upload.saveManual(WITHOUT_CROP));
    expect(isUploadable(hook.result.current.upload.sources[0])).toBe(true);
    return hook;
  };

  it("flags it once the new fields arrive, and keeps its last check while they load", async () => {
    const { result } = await drawWithoutCrop();

    act(() => result.current.context.setSelectedCountry("CO"));
    expect(result.current.upload.reading).toBe(false);
    expect(sourceErrors(result.current.upload.sources[0])).toEqual([]);

    await act(async () => colombia.resolve([makeReport(defaultUploadFields)]));
    await waitFor(() =>
      expect(sourceErrors(result.current.upload.sources[0])).toEqual([MISSING_CROP])
    );
    expect(isUploadable(result.current.upload.sources[0])).toBe(false);
    expect(result.current.upload.reading).toBe(false);
  });

  it("clears the problems when the farm is saved again with the datum", async () => {
    const { result } = await drawWithoutCrop();
    act(() => result.current.context.setSelectedCountry("CO"));
    await act(async () => colombia.resolve([makeReport(defaultUploadFields)]));
    await waitFor(() => expect(sourceErrors(result.current.upload.sources[0])).toHaveLength(1));
    vi.mocked(rereadSources).mockClear();

    act(() =>
      result.current.upload.saveManual(MANUAL_ROW, result.current.upload.sources[0].key)
    );

    expect(sourceErrors(result.current.upload.sources[0])).toEqual([]);
    expect(isUploadable(result.current.upload.sources[0])).toBe(true);
    expect(rereadSources).not.toHaveBeenCalled();
  });
});
