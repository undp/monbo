import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { makeDataContext } from "@/test/renderWithData";
import type { UploadField } from "@/interfaces/UploadField";
import { createTestI18n } from "@/test/i18n";
import { stubViewportWidth } from "@/test/viewport";
import { FarmRow } from "@/interfaces/FarmRow";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import {
  ExcelSource,
  GeoSource,
  ManualSource,
  UploadSource,
} from "@/utils/uploadSources";
import { FarmsUploadStep } from "./FarmsUploadStep";
import { UploadSourcesState } from "./useUploadSources";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

// The drawing modal needs Google Maps; these tests only open the methods.
let modalProps: { referenceRows?: FarmRow[] } | null = null;
vi.mock("./manualFarm/ManualFarmModal", () => ({
  ManualFarmModal: (props: { referenceRows?: FarmRow[] }) => {
    modalProps = props;
    return <div data-testid="manual-farm-modal" />;
  },
}));

const row = (id: string, geometryType = "Polygon"): FarmRow => ({
  id,
  producerName: "Ana",
  cropType: "Cacao",
  productionQuantity: 48.5,
  productionQuantityUnit: "kg",
  geometryType,
  farmCoordinates: "POINT (0 0)",
  documents: [],
});

const excel = (rows: FarmRow[]): ExcelSource => ({
  kind: "excel",
  key: "excel-1",
  removedRows: [],
  name: "fincas.xlsx",
  file: new File([""], "fincas.xlsx"),
  readFor: "CO",
  readWith: null,
  rows,
  errorMessages: [],
  missingColumnErrors: [],
  rowProblems: rows.map(() => NO_ROW_PROBLEMS),
  withoutCoordinates: false,
  repeatedIdText: () => "",
  notices: [],
});

const kmzMissingData = (): GeoSource => ({
  kind: "geo",
  key: "geo-1",
  removedRows: [],
  name: "lotes.kmz",
  file: new File([""], "lotes.kmz"),
  readFor: "CO",
  readWith: null,
  geoFile: { format: "kmz", features: [] },
  attributeRows: [],
  attributeErrors: [],
  repeatedIdText: () => "",
  attributeProblems: Array.from({ length: 12 }, () => ({
    otherCountry: null,
    errors: ["Falta el productor"],
    missing: ["producerName" as const],
  })),
  excel: null,
});

const manual = (farm: FarmRow): ManualSource => ({
  kind: "manual",
  key: "manual-1",
  row: farm,
});

const uploadState = (sources: UploadSource[] = []): UploadSourcesState => ({
  sources,
  reading: false,
  addExcelFiles: vi.fn().mockResolvedValue({ added: [], withoutCoordinates: [] }),
  addGeoFiles: vi.fn().mockResolvedValue([]),
  addGeoFileWithExcel: vi.fn().mockResolvedValue([]),
  attach: vi.fn(),
  detach: vi.fn(),
  remove: vi.fn(),
  removeAll: vi.fn(),
  removeRow: vi.fn(),
  saveManual: vi.fn(),
});

const renderStep = async (
  upload: UploadSourcesState,
  props: Partial<React.ComponentProps<typeof FarmsUploadStep>> = {},
  context?: Partial<DataContextValue>,
  language: "es" | "en" = "es"
) => {
  const i18n = await createTestI18n(language);
  const onSubmit = vi.fn();
  const tree = (nextProps: typeof props) => {
    const step = (
      <FarmsUploadStep
        variant="page"
        upload={upload}
        country="CO"
        submitLabel="Validar polígonos"
        onSubmit={onSubmit}
        {...nextProps}
      />
    );
    return (
      <I18nextProvider i18n={i18n}>
        {context ? (
          <DataContext.Provider value={makeDataContext(context)}>
            {step}
          </DataContext.Provider>
        ) : (
          step
        )}
      </I18nextProvider>
    );
  };
  const { rerender } = render(tree(props));
  return {
    onSubmit,
    rerenderWith: (next: typeof props) => rerender(tree({ ...props, ...next })),
  };
};

const method = (name: RegExp) => screen.getByRole("radio", { name });
const drawArea = () =>
  screen.getByRole("button", {
    name: "Dibuja un polígono o marca un punto en el mapa",
  });

describe("FarmsUploadStep", () => {
  beforeEach(() => vi.clearAllMocks());

  describe("template downloads", () => {
    const loaded = {
      selectedCountry: "CO",
      uploadFields: defaultFields as UploadField[],
    };
    const template = () => screen.getByRole("button", { name: "Plantilla" });

    it.each([
      [/Plantilla Excel/, "m1-upload-file-template-co-es.xlsx"],
      [/Archivo geográfico \+ Excel/, "m1-upload-file-template-geo-co-es.xlsx"],
    ])("method %s saves the country's generated template", async (name, file) => {
      await renderStep(uploadState(), {}, loaded);
      fireEvent.click(method(name));

      fireEvent.click(template());

      await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
      expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(file);
      expect(document.querySelector('a[href*="/files/m1-upload-file-template"]')).toBeNull();
    }, 15_000);

    it.each([/Plantilla Excel/, /Archivo geográfico \+ Excel/])(
      "method %s is disabled with a message when the fields failed",
      async (name) => {
        await renderStep(uploadState(), {}, { selectedCountry: "CO", uploadFieldsError: true });
        fireEvent.click(method(name));

        expect((template() as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByRole("status").textContent).toContain("Colombia");
        expect(document.querySelector('a[href*="/files/m1-upload-file-template"]')).toBeNull();
      }
    );
  });

  describe("example downloads", () => {
    const loaded = {
      selectedCountry: "CO",
      uploadFields: defaultFields as UploadField[],
    };
    const staticExcel = () => document.querySelector('a[href*="/files/examples/"][href$=".xlsx"]');

    it("saves card 1's generated example, not a static file", async () => {
      await renderStep(uploadState(), {}, loaded);

      fireEvent.click(screen.getByRole("button", { name: "Ver ejemplo" }));

      await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
      expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
        "ejemplo-parcelas-con-coordenadas-co.xlsx"
      );
      expect(staticExcel()).toBeNull();
    });

    it("saves card 3's generated Excel and keeps the KML a static link", async () => {
      await renderStep(uploadState(), {}, loaded);
      fireEvent.click(method(/Archivo geográfico \+ Excel/));

      fireEvent.click(screen.getByRole("button", { name: "Ejemplo Excel" }));

      await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
      expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
        "ejemplo-datos-produccion-por-id-co.xlsx"
      );
      expect(
        screen.getByRole("link", { name: "Ejemplo KML" }).getAttribute("href")
      ).toBe("/files/examples/es/ejemplo-parcelas-por-id.kml");
      expect(staticExcel()).toBeNull();
    });

    it("disables card 1's template and example with one message when the fields failed", async () => {
      await renderStep(uploadState(), {}, { selectedCountry: "CO", uploadFieldsError: true });

      expect(
        (screen.getByRole("button", { name: "Plantilla" }) as HTMLButtonElement).disabled
      ).toBe(true);
      expect(
        (screen.getByRole("button", { name: "Ver ejemplo" }) as HTMLButtonElement).disabled
      ).toBe(true);
      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(screen.getByRole("status").textContent).toContain("Colombia");
    });
  });

  describe("geo file examples", () => {
    const loaded = {
      selectedCountry: "CO",
      uploadFields: defaultFields as UploadField[],
    };
    const required = {
      kind: "custom",
      id: "cert_rfa",
      type: "text",
      label: { es: "Certificado RFA", en: "RFA certificate" },
      example: null,
      enabled: true,
      required: true,
      inReport: true,
    } as UploadField;
    const staticShapefile = () =>
      screen.queryByRole("link", { name: "Ejemplo Shapefile" });

    it("saves card 2's generated GeoJSON for the country", async () => {
      await renderStep(uploadState(), {}, loaded);
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      fireEvent.click(screen.getByRole("button", { name: "Ejemplo GeoJSON" }));

      await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
      expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
        "ejemplo-parcelas-con-datos-co.geojson"
      );
      expect(document.querySelector('a[href$=".geojson"]')).toBeNull();
    });

    it("links the static Shapefile with the default fields", async () => {
      await renderStep(uploadState(), {}, loaded);
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      expect(staticShapefile()?.getAttribute("href")).toBe(
        "/files/examples/es/ejemplo-parcelas-con-datos-shapefile.zip"
      );
      expect(screen.queryByText(/Usa el ejemplo GeoJSON/)).toBeNull();
    });

    it("offers no Shapefile and says so when a required field is missing from it", async () => {
      await renderStep(
        uploadState(),
        {},
        { ...loaded, uploadFields: [...(defaultFields as UploadField[]), required] }
      );
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      expect(staticShapefile()).toBeNull();
      expect(
        screen.getByText(
          "El ejemplo Shapefile no trae los campos obligatorios de Colombia. Usa el ejemplo GeoJSON."
        )
      ).toBeTruthy();
      expect(screen.getByRole("button", { name: "Ejemplo GeoJSON" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Campos aceptados" })).toBeTruthy();
    });

    it("offers no Shapefile, with the GeoJSON disabled, when the fields failed", async () => {
      await renderStep(uploadState(), {}, { selectedCountry: "CO", uploadFieldsError: true });
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      expect(staticShapefile()).toBeNull();
      expect(screen.queryByText(/Usa el ejemplo GeoJSON/)).toBeNull();
      expect(
        (screen.getByRole("button", { name: "Ejemplo GeoJSON" }) as HTMLButtonElement)
          .disabled
      ).toBe(true);
    });

    it("offers no Shapefile and no note while the fields load", async () => {
      await renderStep(uploadState(), {}, { selectedCountry: "CO" });
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      expect(staticShapefile()).toBeNull();
      expect(screen.queryByText(/Usa el ejemplo GeoJSON/)).toBeNull();
    });
  });

  it("hands the drawing map the listed farms, but not the one being edited", async () => {
    const drawn = manual({ ...row("M1"), producerName: "José" });
    await renderStep(
      uploadState([excel([row("F1"), row("F2"), row("F3")]), drawn])
    );
    fireEvent.click(method(/Dibujar en el mapa/));

    fireEvent.click(drawArea());
    expect(modalProps?.referenceRows?.map((farm) => farm.id)).toEqual([
      "F1",
      "F2",
      "F3",
      "M1",
    ]);

    fireEvent.click(screen.getByRole("button", { name: /^Editar/ }));
    expect(modalProps?.referenceRows?.map((farm) => farm.id)).toEqual([
      "F1",
      "F2",
      "F3",
    ]);
  });

  it("draws the area without the forest photo", async () => {
    await renderStep(uploadState());
    fireEvent.click(method(/Dibujar en el mapa/));

    const area = drawArea();
    const rules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          Array.from(area.classList).some((name) =>
            rule.selectorText.includes(`.${name}`)
          )
      );
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(rule.cssText).not.toContain("aerial-river-rainforest.jpg");
    }
  });

  it("shows one method at a time, with its steps and its control", async () => {
    await renderStep(uploadState());

    expect(method(/Plantilla Excel/).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Descarga la plantilla.")).toBeTruthy();
    expect(screen.getByText(".xlsx o .xls")).toBeTruthy();

    fireEvent.click(method(/Dibujar en el mapa/));

    expect(method(/Plantilla Excel/).getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Descarga la plantilla.")).toBeNull();
    fireEvent.click(drawArea());
    expect(screen.getByTestId("manual-farm-modal")).toBeTruthy();
  });

  it("moves between methods with the arrow keys", async () => {
    const upload = uploadState([excel([row("F1")])]);
    await renderStep(upload);
    const group = screen.getByRole("radiogroup", {
      name: "¿Cómo tienes tus polígonos o puntos?",
    });

    fireEvent.keyDown(method(/Plantilla Excel/), { key: "ArrowRight" });

    const geo = method(/^Archivo geográfico(?! \+)/);
    expect(geo.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(geo);
    expect(screen.getByText(/^Sube el archivo \(el Shapefile/)).toBeTruthy();

    fireEvent.keyDown(group, { key: "ArrowLeft" });
    fireEvent.keyDown(group, { key: "ArrowLeft" });

    const drawing = method(/Dibujar en el mapa/);
    expect(drawing.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(drawing);
    expect(method(/Plantilla Excel/).getAttribute("tabindex")).toBe("-1");
    expect(upload.remove).not.toHaveBeenCalled();
    expect(upload.removeAll).not.toHaveBeenCalled();
  });

  describe("on a phone", () => {
    let setWidth: (next: number) => void;
    beforeEach(() => {
      setWidth = stubViewportWidth(390);
    });
    afterEach(() => vi.unstubAllGlobals());

    const titles = () =>
      screen
        .getAllByRole("radio")
        .map((radio) => /^(Dibujar en el mapa|Plantilla Excel|Archivo geográfico \+ Excel|Archivo geográfico)/.exec(
          radio.textContent ?? ""
        )?.[1]);

    it("puts drawing first and selected, and keeps the other three after it", async () => {
      await renderStep(uploadState());

      expect(titles()).toEqual([
        "Dibujar en el mapa",
        "Plantilla Excel",
        "Archivo geográfico",
        "Archivo geográfico + Excel",
      ]);
      expect(method(/Dibujar en el mapa/).getAttribute("aria-checked")).toBe("true");
      expect(drawArea()).toBeTruthy();
    });

    it("moves with the arrow keys in the order on screen", async () => {
      await renderStep(uploadState());

      fireEvent.keyDown(method(/Dibujar en el mapa/), { key: "ArrowRight" });

      const excelMethod = method(/Plantilla Excel/);
      expect(excelMethod.getAttribute("aria-checked")).toBe("true");
      expect(document.activeElement).toBe(excelMethod);
    });

    it("focuses method 3 from an Excel without coordinates", async () => {
      const upload = uploadState([]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: [],
        withoutCoordinates: [new File(["x"], "fincas.xlsx")],
      });
      await renderStep(upload);
      fireEvent.click(method(/Plantilla Excel/));

      await act(async () => {
        fireEvent.change(document.querySelector("input[type=file]")!, {
          target: { files: [new File(["x"], "fincas.xlsx")] },
        });
      });
      fireEvent.click(
        await screen.findByRole("button", { name: "Usarlo en «Archivo geográfico + Excel»" })
      );

      const geoExcel = method(/^Archivo geográfico \+ Excel/);
      expect(geoExcel.getAttribute("aria-checked")).toBe("true");
      expect(document.activeElement).toBe(geoExcel);
    });

    it("keeps a chosen method when the width changes", async () => {
      await renderStep(uploadState());
      fireEvent.click(method(/^Archivo geográfico(?! \+)/));

      setWidth(844);

      expect(method(/^Archivo geográfico(?! \+)/).getAttribute("aria-checked")).toBe("true");
      expect(titles()[0]).toBe("Plantilla Excel");
    });

    it("keeps drawing selected once its map was opened", async () => {
      await renderStep(uploadState());
      fireEvent.click(drawArea());

      setWidth(844);

      expect(method(/Dibujar en el mapa/).getAttribute("aria-checked")).toBe("true");
    });

    it("keeps the Excel template selected once a file was dropped on it", async () => {
      setWidth(844);
      const upload = uploadState();
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: [],
        withoutCoordinates: [new File(["x"], "fincas.xlsx")],
      });
      await renderStep(upload);
      await act(async () => {
        fireEvent.change(document.querySelector("input[type=file]")!, {
          target: { files: [new File(["x"], "fincas.xlsx")] },
        });
      });
      const offer = { name: "Usarlo en «Archivo geográfico + Excel»" };
      await screen.findByRole("button", offer);

      setWidth(390);

      expect(method(/Plantilla Excel/).getAttribute("aria-checked")).toBe("true");
      expect(screen.getByRole("button", offer)).toBeTruthy();
    });

    it("follows the width while nothing is chosen", async () => {
      await renderStep(uploadState());
      setWidth(844);

      expect(titles()).toEqual([
        "Plantilla Excel",
        "Archivo geográfico",
        "Archivo geográfico + Excel",
        "Dibujar en el mapa",
      ]);
      expect(method(/Plantilla Excel/).getAttribute("aria-checked")).toBe("true");
    });

    it("lists each block's farms as cards on a phone", async () => {
      const source = excel([row("F1"), row("F2", "Point")]);
      const upload = uploadState([source, manual({ ...row("F4"), producerName: "José" })]);
      await renderStep(upload);

      expect(screen.queryByRole("table", { name: /^Parcelas/ })).toBeNull();
      const fileList = screen.getByRole("list", { name: "Parcelas de fincas.xlsx" });
      expect(fileList.children).toHaveLength(2);
      expect(screen.getByRole("list", { name: "Parcelas dibujadas" }).children).toHaveLength(1);

      fireEvent.click(
        within(fileList as HTMLElement).getByRole("button", { name: "Quitar F2 de la lista" })
      );
      expect(upload.removeRow).toHaveBeenCalledWith(source, 1);
    });
  });

  it("starts on a wide page with the Excel template, in the order of today", async () => {
    await renderStep(uploadState());

    expect(method(/Plantilla Excel/).getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-checked"))
    ).toEqual(["true", "false", "false", "false"]);
  });

  it("says one method is chosen and another can be added afterwards", async () => {
    await renderStep(uploadState());

    expect(screen.getByText("Elige cómo cargarlos. Después puedes sumar otro método.")).toBeTruthy();
    expect(screen.queryByText(/Puedes usar varios/)).toBeNull();
  });

  it("opens the map from anywhere in the drawing area, also with the keyboard", async () => {
    await renderStep(uploadState());
    fireEvent.click(method(/Dibujar en el mapa/));

    const area = drawArea();
    // One native button, so Enter and Space open it, and nothing nested inside
    expect(area.tagName).toBe("BUTTON");
    expect(within(area).queryByRole("button")).toBeNull();
    area.focus();
    expect(document.activeElement).toBe(area);
    fireEvent.click(within(area).getByText("Abrir mapa"));

    expect(screen.getByTestId("manual-farm-modal")).toBeTruthy();
  });

  it("opens the accepted fields from the geo file method", async () => {
    await renderStep(uploadState());

    fireEvent.click(method(/^Archivo geográfico(?! \+)/));

    expect(screen.getByText(".geojson, .kml, .kmz o .zip (Shapefile)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Campos aceptados" })).toBeTruthy();
  });

  it("starts with an empty list", async () => {
    await renderStep(uploadState());

    const list = screen.getByRole("region", { name: "Polígonos y puntos cargados" });
    expect(within(list).getByText("Aún no hay elementos.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Quitar todos" })).toBeNull();
  });

  it("shows the footer on an empty list, with the reason the button is off", async () => {
    await renderStep(uploadState());

    const footer = screen.getByRole("region", { name: "Avance de la etapa" });
    expect(within(footer).getByText("Sube o dibuja al menos una parcela.")).toBeTruthy();
    const submit = within(footer).getByRole("button", { name: "Validar polígonos" });
    expect(submit).toHaveProperty("disabled", true);
    expect(
      document.getElementById(submit.getAttribute("aria-describedby")!)?.textContent
    ).toBe("Sube o dibuja al menos una parcela.");
  });

  it("counts only the valid farms of a rejected file", async () => {
    const rejected: ExcelSource = {
      ...excel([row("F1"), row("F2"), row("F3"), row("F4"), row("F5")]),
      errorMessages: ["Hay un error"],
      rowProblems: [
        NO_ROW_PROBLEMS,
        { otherCountry: null, errors: ["Hay un error"], missing: [] },
        NO_ROW_PROBLEMS,
        NO_ROW_PROBLEMS,
        NO_ROW_PROBLEMS,
      ],
    };
    await renderStep(uploadState([rejected]));

    expect(within(method(/Plantilla Excel/)).getByText("0 de 5 cargadas")).toBeTruthy();

    const valid: ExcelSource = {
      ...excel([row("G1"), row("G2"), row("G3")]),
      key: "excel-2",
      name: "otras.xlsx",
    };
    cleanup();
    await renderStep(uploadState([rejected, valid]));

    expect(within(method(/Plantilla Excel/)).getByText("3 de 8 cargadas")).toBeTruthy();
    expect(
      screen.getByText("3 parcelas: 3 polígonos · 1 fuente con problemas")
    ).toBeTruthy();
  });

  it("counts what each method loaded and submits every row", async () => {
    const upload = uploadState([
      excel([row("F1"), row("F2"), row("F3", "Point")]),
      manual(row("F4")),
    ]);
    const { onSubmit } = await renderStep(upload);

    expect(within(method(/Plantilla Excel/)).getByText("3 cargadas")).toBeTruthy();
    expect(within(method(/Dibujar en el mapa/)).getByText("1 cargada")).toBeTruthy();
    expect(within(method(/Archivo geográfico \+ Excel/)).queryByText(/cargad/)).toBeNull();
    expect(screen.getByText("4 parcelas: 3 polígonos y 1 punto")).toBeTruthy();

    const footer = screen.getByRole("region", { name: "Avance de la etapa" });
    fireEvent.click(within(footer).getByRole("button", { name: /Validar polígonos/ }));
    const excelOrigin = { method: "excel", fileName: "fincas.xlsx" };
    expect(onSubmit).toHaveBeenCalledWith([
      { ...row("F1"), origin: excelOrigin },
      { ...row("F2"), origin: excelOrigin },
      { ...row("F3", "Point"), origin: excelOrigin },
      { ...row("F4"), origin: { method: "manual", fileName: null } },
    ]);
  });

  it("asks before removing several sources, and removes them only when confirmed", async () => {
    const upload = uploadState([excel([row("F1"), row("F2")]), manual(row("F4"))]);
    await renderStep(upload);

    fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));
    const dialog = screen.getByRole("dialog", { name: "¿Quitar todos?" });
    expect(dialog.textContent).toContain("Se quitan las 2 fuentes");
    expect(upload.removeAll).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(upload.removeAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "¿Quitar todos?" })).getByRole("button", {
        name: "Quitar todos",
      })
    );
    expect(upload.removeAll).toHaveBeenCalledOnce();
  });

  it("removes a single source at once, without asking", async () => {
    const upload = uploadState([kmzMissingData()]);
    await renderStep(upload);

    fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));
    expect(upload.removeAll).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  describe("a drop", () => {
    const scrollIntoView = vi.fn();
    const original = Element.prototype.scrollIntoView;
    beforeEach(() => {
      Element.prototype.scrollIntoView = scrollIntoView;
    });
    afterEach(() => {
      Element.prototype.scrollIntoView = original;
    });

    const zone = () => within(document.querySelector("input[type=file]")!.parentElement!);

    const dropExcel = async (upload: UploadSourcesState) => {
      const input = document.querySelector<HTMLInputElement>("input[type=file]");
      await act(async () => {
        fireEvent.change(input!, {
          target: { files: [new File(["x"], "fincas.xlsx")] },
        });
      });
      await waitFor(() => expect(upload.addExcelFiles).toHaveBeenCalled());
    };

    it("summarizes a drop in its drop zone and scrolls to the file", async () => {
      const upload = uploadState([excel([row("F1"), row("F2"), row("F3")])]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: ["excel-1"],
        withoutCoordinates: [],
      });
      await renderStep(upload);
      expect(zone().queryByText("fincas.xlsx · 3 parcelas")).toBeNull();

      await dropExcel(upload);

      await zone().findByText("fincas.xlsx · 3 parcelas");
      expect(scrollIntoView).toHaveBeenCalledOnce();
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
      expect(scrollIntoView.mock.contexts[0]).toBe(
        document.getElementById("upload-source-excel-1")
      );

      fireEvent.click(method(/^Archivo geográfico(?! \+)/));
      expect(zone().queryByText("fincas.xlsx · 3 parcelas")).toBeNull();
    });

    it("says how many farms of a dropped file are valid", async () => {
      const rejected: ExcelSource = {
        ...excel([row("F1"), row("F2"), row("F3")]),
        errorMessages: ["Hay un error"],
        rowProblems: [
          NO_ROW_PROBLEMS,
          { otherCountry: null, errors: ["Hay un error"], missing: [] },
          NO_ROW_PROBLEMS,
        ],
      };
      const upload = uploadState([rejected]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: ["excel-1"],
        withoutCoordinates: [],
      });
      await renderStep(upload);

      await dropExcel(upload);

      await zone().findByText("fincas.xlsx · 0 de 3 cargadas");
    });

    it("counts the files of a drop of several", async () => {
      const other: ExcelSource = { ...excel([row("G1")]), key: "excel-2", name: "otras.xlsx" };
      const upload = uploadState([excel([row("F1"), row("F2")]), other]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: ["excel-1", "excel-2"],
        withoutCoordinates: [],
      });
      await renderStep(upload);

      await dropExcel(upload);

      await zone().findByText("2 archivos · 3 parcelas");
    });

    it("summarizes a drop of method 3 under its two zones, once both files are there", async () => {
      const rows = [row("F1"), row("F2")];
      const pair: GeoSource = {
        ...kmzMissingData(),
        attributeRows: rows,
        attributeProblems: rows.map(() => NO_ROW_PROBLEMS),
      };
      const upload = uploadState([pair]);
      vi.mocked(upload.addGeoFileWithExcel).mockResolvedValue(["geo-1"]);
      await renderStep(upload);
      fireEvent.click(method(/^Archivo geográfico \+ Excel/));
      const inputs = () =>
        document.querySelectorAll<HTMLInputElement>("input[type=file]");
      const geo = new File(["x"], "lotes.geojson");
      const sheet = new File(["x"], "datos.xlsx");

      await act(async () => {
        fireEvent.change(inputs()[0], { target: { files: [geo] } });
      });

      expect(
        screen.getByText(/Falta el Excel de producción para agregar los polígonos/)
      ).toBeTruthy();
      expect(screen.queryByText(/ · 2 parcelas/)).toBeNull();
      expect(upload.addGeoFileWithExcel).not.toHaveBeenCalled();

      await act(async () => {
        fireEvent.change(inputs()[0], { target: { files: [sheet] } });
      });

      await waitFor(() =>
        expect(upload.addGeoFileWithExcel).toHaveBeenCalledWith(geo, sheet)
      );
      await screen.findByText("lotes.kmz · 2 parcelas");
      expect(screen.queryByText(/Falta el/)).toBeNull();
      expect(scrollIntoView.mock.contexts[0]).toBe(
        document.getElementById("upload-source-geo-1")
      );
    });

    it("doesn't scroll or summarize a list it opens with", async () => {
      await renderStep(uploadState([excel([row("F1"), row("F2"), row("F3")])]));

      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(zone().queryByText(/· 3 parcelas/)).toBeNull();
    });

    const NO_COORDINATES = "Usarlo en «Archivo geográfico + Excel»";
    const inputs = () => document.querySelectorAll<HTMLInputElement>("input[type=file]");
    const drop = async (input: HTMLInputElement, file: File) => {
      await act(async () => {
        fireEvent.change(input, { target: { files: [file] } });
      });
    };

    it("offers method 3 for an Excel without coordinates", async () => {
      const upload = uploadState([]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: [],
        withoutCoordinates: [new File(["x"], "fincas.xlsx")],
      });
      await renderStep(upload);

      await dropExcel(upload);

      await screen.findByText("fincas.xlsx no tiene coordenadas.");
      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(zone().queryByRole("button", { name: NO_COORDINATES })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: NO_COORDINATES }));

      const geoExcel = method(/^Archivo geográfico \+ Excel/);
      expect(geoExcel.getAttribute("aria-checked")).toBe("true");
      expect(document.activeElement).toBe(geoExcel);
      expect(screen.getByText("fincas.xlsx")).toBeTruthy();
      expect(
        screen.getByText(
          "Falta el archivo geográfico para agregar los polígonos a la lista"
        )
      ).toBeTruthy();
      expect(upload.addGeoFileWithExcel).not.toHaveBeenCalled();

      fireEvent.click(method(/^Plantilla Excel/));
      expect(screen.queryByText("fincas.xlsx no tiene coordenadas.")).toBeNull();
    });

    it("joins the Excel at once when method 3 has its geo file, and replaces an Excel waiting there", async () => {
      const sheet = new File(["x"], "fincas.xlsx");
      const withoutCoordinates = () => {
        const upload = uploadState([]);
        vi.mocked(upload.addExcelFiles).mockResolvedValue({
          added: [],
          withoutCoordinates: [sheet],
        });
        return upload;
      };

      const first = withoutCoordinates();
      await renderStep(first);
      fireEvent.click(method(/^Archivo geográfico \+ Excel/));
      const geo = new File(["x"], "lotes.geojson");
      await drop(inputs()[0], geo);
      fireEvent.click(method(/^Plantilla Excel/));
      await dropExcel(first);
      fireEvent.click(await screen.findByRole("button", { name: NO_COORDINATES }));

      await waitFor(() =>
        expect(first.addGeoFileWithExcel).toHaveBeenCalledWith(geo, sheet)
      );
      cleanup();

      const second = withoutCoordinates();
      await renderStep(second);
      fireEvent.click(method(/^Archivo geográfico \+ Excel/));
      await drop(inputs()[1], new File(["x"], "datos.xlsx"));
      expect(screen.getByText("datos.xlsx")).toBeTruthy();
      fireEvent.click(method(/^Plantilla Excel/));
      await dropExcel(second);
      fireEvent.click(await screen.findByRole("button", { name: NO_COORDINATES }));

      expect(screen.getByText("fincas.xlsx")).toBeTruthy();
      expect(screen.queryByText("datos.xlsx")).toBeNull();
    });

    it("keeps one line per file left out until the next drop on method 1", async () => {
      const upload = uploadState([excel([row("F1")])]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: [],
        withoutCoordinates: [new File(["x"], "a.xlsx"), new File(["x"], "b.xlsx")],
      });
      await renderStep(upload);

      await dropExcel(upload);

      await screen.findByText("a.xlsx no tiene coordenadas.");
      expect(screen.getByText("b.xlsx no tiene coordenadas.")).toBeTruthy();
      expect(screen.getAllByRole("button", { name: NO_COORDINATES })).toHaveLength(2);
      expect(zone().queryByText(/parcela/)).toBeNull();

      fireEvent.click(screen.getAllByRole("button", { name: NO_COORDINATES })[1]);
      fireEvent.click(method(/^Plantilla Excel/));
      expect(screen.getByText("a.xlsx no tiene coordenadas.")).toBeTruthy();
      expect(screen.queryByText("b.xlsx no tiene coordenadas.")).toBeNull();

      fireEvent.click(method(/^Archivo geográfico(?! \+)/));
      expect(screen.queryByText("a.xlsx no tiene coordenadas.")).toBeNull();
      fireEvent.click(method(/^Plantilla Excel/));
      expect(screen.getByText("a.xlsx no tiene coordenadas.")).toBeTruthy();

      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: ["excel-1"],
        withoutCoordinates: [],
      });
      await act(async () => {
        fireEvent.change(inputs()[0], {
          target: { files: [new File(["x"], "fincas.xlsx")] },
        });
      });

      await zone().findByText("fincas.xlsx · 1 parcela");
      expect(screen.queryByText("a.xlsx no tiene coordenadas.")).toBeNull();
    });

    it("offers method 3 in English", async () => {
      const upload = uploadState([]);
      vi.mocked(upload.addExcelFiles).mockResolvedValue({
        added: [],
        withoutCoordinates: [new File(["x"], "farms.xlsx")],
      });
      await renderStep(upload, {}, undefined, "en");

      await dropExcel(upload);

      await screen.findByText("farms.xlsx has no coordinates.");
      expect(
        screen.getByRole("button", { name: "Use it in “Geo file + Excel”" })
      ).toBeTruthy();
    });

    describe("the lines after the list is emptied or the country changes", () => {
      const LINE = "fincas.xlsx no tiene coordenadas.";
      const withLine = async (sources: UploadSource[]) => {
        const upload = uploadState(sources);
        vi.mocked(upload.addExcelFiles).mockResolvedValue({
          added: [],
          withoutCoordinates: [new File(["x"], "fincas.xlsx")],
        });
        const view = await renderStep(upload);
        await dropExcel(upload);
        await screen.findByText(LINE);
        return { upload, ...view };
      };

      it("drops them when several sources are removed and the dialog is confirmed", async () => {
        const { upload } = await withLine([
          excel([row("F1")]),
          manual(row("F4")),
        ]);

        fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));
        fireEvent.click(
          within(screen.getByRole("dialog", { name: "¿Quitar todos?" })).getByRole(
            "button",
            { name: "Quitar todos" }
          )
        );

        expect(upload.removeAll).toHaveBeenCalledOnce();
        expect(screen.queryByText(LINE)).toBeNull();
        expect(screen.queryByRole("button", { name: NO_COORDINATES })).toBeNull();
      });

      it("drops them when a single source is removed at once", async () => {
        const { upload } = await withLine([kmzMissingData()]);

        fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));

        expect(upload.removeAll).toHaveBeenCalledOnce();
        expect(screen.queryByText(LINE)).toBeNull();
      });

      it("keeps them when the dialog is cancelled", async () => {
        const { upload } = await withLine([excel([row("F1")]), manual(row("F4"))]);

        fireEvent.click(screen.getByRole("button", { name: "Quitar todos" }));
        fireEvent.click(
          within(screen.getByRole("dialog", { name: "¿Quitar todos?" })).getByRole(
            "button",
            { name: "Cancelar" }
          )
        );
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(upload.removeAll).not.toHaveBeenCalled();
        expect(screen.getByText(LINE)).toBeTruthy();
      });

      it("drops them when the country changes", async () => {
        const { rerenderWith } = await withLine([]);

        rerenderWith({ country: "EC" });

        expect(screen.queryByText(LINE)).toBeNull();
      });

      it("keeps them while the country stays the same", async () => {
        const { rerenderWith } = await withLine([]);

        rerenderWith({ country: "CO" });

        expect(screen.getByText(LINE)).toBeTruthy();
      });
    });

    it("doesn't scroll when the drop listed nothing", async () => {
      const upload = uploadState([]);
      await renderStep(upload);

      await dropExcel(upload);

      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  describe("the EUDR warning", () => {
    const optionalDate = defaultFields.map((field) =>
      field.id === "productionDate" ? { ...field, required: false } : field
    ) as UploadField[];
    const loaded = { selectedCountry: "CO", uploadFields: optionalDate };
    const warning = () => screen.queryByText(/sin datos necesarios para la EUDR/);

    it("warns about farms without EUDR data and doesn't block", async () => {
      const { onSubmit } = await renderStep(
        uploadState([excel([row("F1"), row("F2")])]),
        {},
        loaded
      );

      expect(warning()?.textContent).toContain(
        "2 parcelas sin datos necesarios para la EUDR: Fecha producción (2)."
      );
      expect(screen.getByRole("status", { name: "" })).toBeTruthy();
      const footer = screen.getByRole("region", { name: "Avance de la etapa" });
      const submit = within(footer).getByRole("button", { name: /Validar polígonos/ });
      expect((submit as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(submit);
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("leaves out sources that can't be uploaded", async () => {
      const rejected: ExcelSource = {
        ...excel([row("F1"), row("F2")]),
        errorMessages: ["Hay un error"],
      };
      await renderStep(uploadState([rejected]), {}, loaded);

      expect(warning()).toBeNull();
    });

    it("says nothing while the country's fields are not loaded", async () => {
      await renderStep(uploadState([excel([row("F1")])]), {}, {
        selectedCountry: "CO",
        uploadFields: null,
      });

      expect(warning()).toBeNull();
    });

    it("shows on a phone too", async () => {
      stubViewportWidth(375);
      await renderStep(uploadState([excel([row("F1")])]), {}, loaded);

      expect(warning()?.textContent).toContain("1 parcela sin datos necesarios");
      vi.unstubAllGlobals();
    });
  });

  it("groups the rows by file, with their state and a delete button", async () => {
    const source = excel([row("F1"), row("F2", "Point")]);
    const drawn = manual({ ...row("F4"), producerName: "José" });
    const upload = uploadState([source, drawn]);
    await renderStep(upload);

    const cells = (table: HTMLElement) =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((tr) =>
          within(tr)
            .getAllByRole("cell")
            .slice(0, 6)
            .map((td) => td.textContent)
        );
    const fileTable = screen.getByRole("table", { name: "Parcelas de fincas.xlsx" });
    expect(cells(fileTable)).toEqual([
      ["F1", "Ana", "Cacao", "48,5 kg", "Polígono", "Cargada"],
      ["F2", "Ana", "Cacao", "48,5 kg", "Punto", "Cargada"],
    ]);
    const drawnTable = screen.getByRole("table", { name: "Parcelas dibujadas" });
    expect(cells(drawnTable)).toEqual([
      ["F4", "José", "Cacao", "48,5 kg", "Polígono", "Cargada"],
    ]);
    expect(screen.queryByRole("columnheader", { name: "Origen" })).toBeNull();
    expect(within(fileTable).getByRole("columnheader", { name: "Estado" })).toBeTruthy();
    // Only the drawn farm can be edited
    expect(within(fileTable).queryByRole("button", { name: /^Editar/ })).toBeNull();
    expect(within(drawnTable).getAllByRole("button", { name: /^Editar/ })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Quitar F2 de la lista" }));
    expect(upload.removeRow).toHaveBeenCalledWith(source, 1);
  });

  it("puts only the rows in view in the page when the list is long", async () => {
    // jsdom lays nothing out: a 520 px frame, and rows of one line each
    const frame = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(520);
    const line = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(53);
    const rows = Array.from({ length: 2000 }, (_, index) => row(`F${index + 1}`));
    await renderStep(uploadState([excel(rows)]));
    frame.mockRestore();
    line.mockRestore();

    const table = screen.getByRole("table", { name: "Parcelas de fincas.xlsx" });
    const shown = within(table)
      .getAllByRole("row")
      .filter((tr) => tr.getAttribute("aria-rowindex") && tr.closest("tbody"));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(100);
    expect(within(shown[0]).getByText("F1")).toBeTruthy();
    // Screen readers still hear how many there are
    expect(table.getAttribute("aria-rowcount")).toBe("2001");
  });

  it("shows a file's problem and its actions in its block", async () => {
    const upload = uploadState([kmzMissingData()]);
    await renderStep(upload);

    const removeAll = screen.getByRole("button", { name: "Quitar todos" });
    expect(getComputedStyle(removeAll).color).toBe("rgb(184, 50, 39)");
    expect(removeAll.querySelector("svg")).not.toBeNull();

    expect(
      screen.getByRole("button", { name: "Ver errores (12): lotes.kmz" }).getAttribute("aria-expanded")
    ).toBe("false");
    const notice = screen.getByRole("alert");
    expect(notice.textContent).toContain("lotes.kmz");
    expect(notice.textContent).toContain("12");
    const removeFile = within(notice).getByRole("button", { name: "Quitar archivo: lotes.kmz" });
    expect(getComputedStyle(removeFile).color).toBe("rgb(184, 50, 39)");
    expect(removeFile.querySelector("svg")).not.toBeNull();
    fireEvent.click(removeFile);
    expect(upload.remove).toHaveBeenCalledOnce();
    expect(within(notice).getByRole("button", { name: "Adjuntar Excel de producción: lotes.kmz" })).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
