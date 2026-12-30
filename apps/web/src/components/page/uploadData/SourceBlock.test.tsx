import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import { DataContext } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { rulesOf } from "@/test/injectedRules";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import {
  ExcelSource,
  GeoSource,
  ManualSource,
  sourceErrors,
} from "@/utils/uploadSources";
import { SourceBlock } from "./SourceBlock";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const row = (id: string): FarmRow => ({
  id,
  producerName: "Ana",
  cropType: "Cacao",
  productionQuantity: 48.5,
  productionQuantityUnit: "kg",
  geometryType: "Polygon",
  farmCoordinates: "POINT (0 0)",
  documents: [],
});

const excel = (overrides: Partial<ExcelSource> = {}): ExcelSource => ({
  kind: "excel",
  key: "excel-1",
  removedRows: [],
  name: "fincas.xlsx",
  file: new File([""], "fincas.xlsx"),
  readFor: "CO",
  readWith: null,
  rows: [],
  errorMessages: [],
  missingColumnErrors: [],
  rowProblems: [],
  withoutCoordinates: false,
  repeatedIdText: () => "",
  notices: [],
  ...overrides,
});

const withRowErrors = (count: number): ExcelSource =>
  excel({
    rows: Array.from({ length: count }, (_, index) => row(`F${index + 1}`)),
    rowProblems: Array.from({ length: count }, (_, index) => ({
      otherCountry: null,
      errors: [`Error ${index + 1}`],
      missing: [],
    })),
  });

const MISSING = "Falta la columna obligatoria «Certificación RFA».";

const manual = (id: string): ManualSource => ({
  kind: "manual",
  key: `manual-${id}`,
  row: row(id),
  readWith: null,
  problems: NO_ROW_PROBLEMS,
});

const renderBlock = async (props: React.ComponentProps<typeof SourceBlock>) => {
  const i18n = await createTestI18n("es");
  const openSnackbar = vi.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <SnackbarContext.Provider value={{ openSnackbar }}>
        <DataContext.Provider
          value={makeDataContext({
            selectedCountry: "CO",
            uploadFields: defaultFields as UploadField[],
          })}
        >
          <SourceBlock {...props} />
        </DataContext.Provider>
      </SnackbarContext.Provider>
    </I18nextProvider>
  );
  return { openSnackbar };
};

const fileBlock = (source: ExcelSource | GeoSource) => ({
  kind: "file" as const,
  source,
  onRemove: vi.fn(),
  onAttachExcel: vi.fn(),
  onDetachExcel: vi.fn(),
  onRemoveRow: vi.fn(),
  onEdit: vi.fn(),
});

beforeEach(() => {
  vi.mocked(saveAs).mockClear();
});

describe("SourceBlock's errors panel", () => {
  it("opens the file's errors in its block, not in notices", async () => {
    const source = withRowErrors(3);
    const { openSnackbar } = await renderBlock(fileBlock(source));

    const toggle = screen.getByRole("button", { name: "Ver errores (3): fincas.xlsx" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("list", { name: "Errores de fincas.xlsx" })).toBeNull();

    fireEvent.click(toggle);
    const open = screen.getByRole("button", { name: "Ocultar errores: fincas.xlsx" });
    expect(open.getAttribute("aria-expanded")).toBe("true");
    const items = within(
      screen.getByRole("list", { name: "Errores de fincas.xlsx" })
    ).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(sourceErrors(source));
    expect(items).toHaveLength(3);
    expect(openSnackbar).not.toHaveBeenCalled();

    fireEvent.click(open);
    expect(screen.queryByRole("list", { name: "Errores de fincas.xlsx" })).toBeNull();
  });

  it("shows no empty panel once the file's errors are fixed", async () => {
    const source = withRowErrors(1);
    const props = fileBlock(source);
    const i18n = await createTestI18n("es");
    const tree = (current: ExcelSource) => (
      <I18nextProvider i18n={i18n}>
        <SnackbarContext.Provider value={{ openSnackbar: vi.fn() }}>
          <DataContext.Provider
            value={makeDataContext({
              selectedCountry: "CO",
              uploadFields: defaultFields as UploadField[],
            })}
          >
            <SourceBlock {...props} source={current} />
          </DataContext.Provider>
        </SnackbarContext.Provider>
      </I18nextProvider>
    );
    const { rerender } = render(tree(source));
    fireEvent.click(screen.getByRole("button", { name: /^Ver errores \(1\)/ }));
    expect(screen.getByRole("list", { name: "Errores de fincas.xlsx" })).toBeTruthy();

    rerender(tree({ ...source, removedRows: [0] }));

    expect(screen.queryByRole("list", { name: "Errores de fincas.xlsx" })).toBeNull();
  });

  it("lists up to 100 problems and counts the rest", async () => {
    await renderBlock(fileBlock(withRowErrors(150)));

    fireEvent.click(screen.getByRole("button", { name: /^Ver errores \(150\)/ }));

    const items = within(
      screen.getByRole("list", { name: "Errores de fincas.xlsx" })
    ).getAllByRole("listitem");
    expect(items).toHaveLength(101);
    expect(items[100].textContent).toBe("Y 50 problemas más");
  });
});

describe("SourceBlock's place in the page", () => {
  it("leaves room for the sticky header when it is scrolled to", async () => {
    await renderBlock(fileBlock(withRowErrors(1)));

    expect(rulesOf(screen.getByRole("group", { name: "fincas.xlsx" }))).toContain(
      "scroll-margin-top:80px"
    );
  });
});

describe("SourceBlock's missing column", () => {
  const missing = excel({ errorMessages: [MISSING], missingColumnErrors: [MISSING] });

  it("offers the template next to a missing column", async () => {
    await renderBlock(fileBlock(missing));

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(MISSING);
    expect(alert.textContent).not.toContain("paso de carga");
    fireEvent.click(within(alert).getByRole("button", { name: "Descargar plantilla" }));
    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe("m1-upload-file-template-co-es.xlsx");

    fireEvent.click(screen.getByRole("button", { name: /^Ver errores \(1\)/ }));
    const panel = screen.getByRole("list", { name: "Errores de fincas.xlsx" });
    expect(within(panel).getByRole("button", { name: "Descargar plantilla" })).toBeTruthy();
  });

  it("offers the geo variant of the template for an Excel joined to a geo file", async () => {
    const geo: GeoSource = {
      kind: "geo",
      key: "geo-1",
      removedRows: [],
      name: "lotes.geojson",
      file: new File([""], "lotes.geojson"),
      readFor: "CO",
      readWith: null,
      geoFile: { format: "geojson", features: [] },
      attributeRows: [],
      attributeErrors: [],
      attributeProblems: [],
      repeatedIdText: () => "",
      excel: {
        name: "datos.xlsx",
        file: new File([""], "datos.xlsx"),
        rows: [],
        errorMessages: [MISSING],
        missingColumnErrors: [MISSING],
        unmatchedIds: 0,
        notices: [],
      },
    };
    await renderBlock(fileBlock(geo));

    fireEvent.click(screen.getByRole("button", { name: "Descargar plantilla" }));
    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
      "m1-upload-file-template-geo-co-es.xlsx"
    );
  });
});

describe("SourceBlock's notices", () => {
  it("shows a file's notice in its block, without errors or an alert", async () => {
    const notice =
      "La fila 3 es la del ejemplo y no se lee. Si es una parcela, muévela a la fila 4 o más abajo.";
    await renderBlock(
      fileBlock(excel({ rows: [row("F1")], rowProblems: [NO_ROW_PROBLEMS], notices: [notice] }))
    );

    expect(screen.getByText(notice)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ver errores/ })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("SourceBlock's drawn farms", () => {
  it("is a block of its own, with its count, its state and an edit button per farm", async () => {
    await renderBlock({
      kind: "drawn",
      sources: [manual("M1"), manual("M2")],
      onRemoveRow: vi.fn(),
      onEdit: vi.fn(),
    });

    const block = screen.getByRole("group", { name: "Dibujo" });
    expect(within(block).getByText("2 parcelas", { exact: false })).toBeTruthy();
    const table = within(block).getByRole("table", { name: "Parcelas dibujadas" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    rows.forEach((tr) => expect(within(tr).getByText("Cargada")).toBeTruthy());
    expect(within(table).getAllByRole("button", { name: /^Editar/ })).toHaveLength(2);
  });
});
