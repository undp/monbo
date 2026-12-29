import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { sendUsageEvent } from "@/api/usageEvents";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { setParams, setPathname, setSearchParams } from "@/test/navigation";
import { stubObjectUrls } from "@/test/objectUrls";
import { stubViewportWidth } from "@/test/viewport";
import { makeAnalysisRun, makeCategory, makeFarm, makeFrontierCategory, makeMap, makeMapResults, makeRuntimeConfig } from "@/test/factories";
import { fetchFarmImages, fetchLayerImages, type LayerImageBlob } from "@/utils/layerImages";
import { deferred } from "@/test/deferred";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import type { FarmData } from "@/interfaces/Farm";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { STEP_FOOTER_HEIGHT } from "@/components/page/flow/flowLayoutSizes";
import { ReportPageContent } from "./ReportPageContent";
import { PREVIEW_PANEL_HEIGHT } from "./ReportPreviewPanel";

const client = vi.hoisted(() => ({ render: vi.fn(), terminate: vi.fn() }));
vi.mock("@/workers/reportPdfClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/workers/reportPdfClient")>()),
  ReportPdfClient: class {
    render = client.render;
    terminate = client.terminate;
  },
}));
vi.mock("@/utils/layerImages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/layerImages")>()),
  fetchLayerImages: vi.fn(),
  fetchFarmImages: vi.fn(),
}));
vi.mock("@/api/usageEvents", () => ({ sendUsageEvent: vi.fn() }));

const deforestation = makeCategory({ thresholdPercentage: 1 });
const gfw = makeMap({ id: 1, name: "Global Forest Watch", alias: "GFW" });
const tmf = makeMap({ id: 2, name: "Tropical Moist Forests", alias: "TMF" });
const f1 = makeFarm({ id: "F01", producer: "Ana Pérez" });
const f2 = makeFarm({ id: "F02", producer: "Bruno Soto" });

type ReportParams = DataContextValue["reportGenerationParams"];
const UNSEEDED: ReportParams = {
  seeded: false,
  selectedMaps: [],
  selectedFarms: [],
  downloadType: null,
};

/** The page over a real report choice, as the flow keeps it. */
const Harness: React.FC<{ context: Partial<DataContextValue>; initial: ReportParams }> = ({
  context,
  initial,
}) => {
  const [params, setParams] = useState(initial);
  return (
    <DataContext.Provider
      value={makeDataContext({
        ...context,
        reportGenerationParams: params,
        setReportGenerationParams: setParams,
      })}
    >
      <ReportPageContent />
    </DataContext.Provider>
  );
};

const renderPage = async ({
  farms = [f1, f2],
  maps = [gfw, tmf],
  results = [makeMapResults(1, { F01: 0.05, F02: 0 }), makeMapResults(2, { F01: 0, F02: null })],
  initial = UNSEEDED,
  categories = [deforestation],
  context = {},
}: {
  farms?: FarmData[];
  maps?: typeof gfw[];
  results?: ReturnType<typeof makeMapResults>[];
  initial?: ReportParams;
  categories?: LayerCategory[];
  context?: Partial<DataContextValue>;
} = {}) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <Harness
        initial={initial}
        context={{
          selectedCountry: "CR",
          analysisRun: makeAnalysisRun(),
          farmsData: farms,
          territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: maps, excludedFarms: [], countryAlerts: [] },
          territorialAnalysisResults: results,
          availableCategories: categories,
          ...context,
        }}
      />
    </I18nextProvider>
  );
};

const farmBox = (name: RegExp) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
const selectAll = () => farmBox(/Seleccionar todos/);
const layerBox = (name: RegExp) =>
  within(screen.getByRole("region", { name: "Capas del reporte" })).getByRole("checkbox", {
    name,
  }) as HTMLInputElement;
const footer = () => screen.getByRole("region", { name: "Acciones del reporte" });
const updateButton = () =>
  within(footer()).getByRole("button", {
    name: "Actualizar vista previa",
  }) as HTMLButtonElement;
const downloadButton = () =>
  within(footer()).getByRole("button", {
    name: "Descargar reporte",
  }) as HTMLButtonElement;
const shown = () => screen.findByTitle("Vista previa del reporte");

beforeEach(() => {
  setPathname("/report-generation");
  setParams({ locale: "es" });
  setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 0 }));
  stubObjectUrls();
  vi.mocked(fetchLayerImages).mockResolvedValue([]);
  vi.mocked(fetchFarmImages).mockResolvedValue([]);
  client.render.mockImplementation(async () => new Blob(["pdf"]));
});

describe("ReportPageContent", () => {
  it("shows the stage, the choices, the actions and the preview panel", async () => {
    await renderPage();

    expect(screen.getByText("Etapa 3 de 3")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Reporte" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Polígonos" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Capas del reporte" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Actualizar vista previa" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Descargar reporte" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Generar vista previa" })).toBeNull();
  });

  it("ticks every polygon and every analysed layer on the first visit", async () => {
    await renderPage();

    await waitFor(() => expect(selectAll().checked).toBe(true));
    expect(farmBox(/F01 Ana Pérez/).checked).toBe(true);
    expect(farmBox(/F02 Bruno Soto/).checked).toBe(true);
    expect(layerBox(/Global Forest Watch/).checked).toBe(true);
    expect(layerBox(/Tropical Moist Forests/).checked).toBe(true);
  });

  it("keeps the user's choice on the way back, even an empty one", async () => {
    await renderPage({
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [], downloadType: null },
    });

    expect(farmBox(/F01/).checked).toBe(false);
    expect(farmBox(/F02/).checked).toBe(false);
    expect(layerBox(/Tropical Moist Forests/).checked).toBe(false);
  });

  it("selects all within the search only", async () => {
    setSearchParams({ search: "Bruno" });
    await renderPage({
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [f1, f2], downloadType: null },
    });
    expect(screen.queryByRole("checkbox", { name: /F01/ })).toBeNull();

    fireEvent.click(selectAll());

    expect(farmBox(/F02/).checked).toBe(false);
    setSearchParams({});
    // The farm the search didn't list stays ticked
    expect(
      screen.getByRole("region", { name: "Polígonos" }).querySelector("p")?.textContent
    ).toBe("1 de 2 seleccionados");
  });

  it("searches the crop type", async () => {
    setSearchParams({ search: "cacao" });
    await renderPage({
      farms: [f1, makeFarm({ id: "F02", producer: "Bruno Soto", cropType: "Cacao" })],
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [f1], downloadType: null },
    });

    expect(farmBox(/F02/)).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /F01/ })).toBeNull();
  });

  it("offers only the analysed layers", async () => {
    await renderPage({ results: [makeMapResults(1, { F01: 0, F02: 0 })] });

    expect(layerBox(/Global Forest Watch/)).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Capas del reporte" })).queryByRole(
        "checkbox",
        { name: /Tropical Moist Forests/ }
      )
    ).toBeNull();
  });

  it("colours each polygon's category with its class, and lists each layer's finding", async () => {
    await renderPage();
    await waitFor(() => expect(selectAll().checked).toBe(true));

    expect(
      screen.getByRole("img", { name: /^Deforestación: Con deforestación\. GFW 5\s?%, TMF Libre/ })
    ).toBeTruthy();
    // F02: ok on GFW and no result on TMF: the category is ok
    expect(
      screen.getByRole("img", { name: /^Deforestación: Libre de deforestación\. GFW Libre de deforestación, TMF Sin dato/ })
    ).toBeTruthy();

    // The open tooltip describes the icon, and keeps its name
    const icon = screen.getByRole("img", { name: /^Deforestación: Con deforestación/ });
    fireEvent.mouseOver(icon);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toContain("Deforestación");
    expect(tooltip.textContent).not.toContain("·");
    expect(within(tooltip).getAllByRole("term").map((n) => n.textContent)).toEqual(["GFW", "TMF"]);
    const definitions = within(tooltip).getAllByRole("definition").map((n) => n.textContent ?? "");
    expect(definitions[0]).toMatch(/^5\s?%$/);
    expect(definitions[1]).toBe("Libre de deforestación");
    expect(icon.getAttribute("aria-labelledby")).toBeNull();
    expect(icon.getAttribute("aria-describedby")).toBeTruthy();

    // Without GFW, F01 is ok
    fireEvent.click(layerBox(/Global Forest Watch/));

    expect(
      screen.getByRole("img", { name: "Deforestación: Libre de deforestación. TMF Libre de deforestación" })
    ).toBeTruthy();
  });

  it("shows the share inside a layer that marks what is allowed", async () => {
    await renderPage({
      farms: [f1],
      maps: [makeMap({ id: 5, alias: "UPRA", categoryId: "agricultural_frontier" })],
      results: [makeMapResults(5, { F01: 0.82 })],
      categories: [makeFrontierCategory()],
    });
    await waitFor(() => expect(selectAll().checked).toBe(true));

    expect(
      screen.getByRole("img", {
        name: "Frontera agrícola: Fuera de la frontera agrícola. UPRA 82% dentro",
      })
    ).toBeTruthy();
  });

  it("reads a farm smaller than the layer's pixel as without data, naming the reason", async () => {
    const small = makeFarm({
      id: "F03",
      producer: "Carla Ruiz",
      polygon: { ...makeFarm().polygon, area: 40 },
    });
    await renderPage({
      farms: [small],
      maps: [gfw],
      results: [makeMapResults(1, { F03: 0 })],
    });
    await waitFor(() => expect(selectAll().checked).toBe(true));

    const icon = screen.getByRole("img", {
      name: /^Deforestación: Sin dato\. GFW No evaluable a 30 m/,
    });
    fireEvent.mouseOver(icon);
    const tooltip = await screen.findByRole("tooltip");
    expect(within(tooltip).getAllByRole("definition").map((n) => n.textContent)).toEqual([
      "No evaluable a 30 m",
    ]);
  });

  it("puts the preview and the download in the step footer", async () => {
    await renderPage({
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [f1], downloadType: null },
    });

    const bar = screen.getByRole("region", { name: "Acciones del reporte" });
    expect(within(bar).getByRole("button", { name: "Actualizar vista previa" })).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "Descargar reporte" })).toBeTruthy();
    expect(getComputedStyle(bar).position).toBe("fixed");
    expect(bar.textContent).toMatch(/1\s*polígono/);
    expect(bar.textContent).toMatch(/1\s*capa/);

    const sidebar = screen.getByRole("complementary", { name: "Opciones del reporte" });
    expect(within(sidebar).queryByRole("button", { name: "Actualizar vista previa" })).toBeNull();
    expect(within(sidebar).queryByRole("button", { name: "Descargar reporte" })).toBeNull();
  });

  it("keeps the download filled at the right in every state", async () => {
    const pending = deferred<LayerImageBlob[]>();
    vi.mocked(fetchLayerImages).mockReturnValue(pending.promise);
    await renderPage();
    await waitFor(() => expect(selectAll().checked).toBe(true));

    // Rendering: the download is on, the update is off
    await waitFor(() => expect(fetchLayerImages).toHaveBeenCalled());
    expect(downloadButton().className).toContain("MuiButton-contained");
    expect(downloadButton().disabled).toBe(false);
    expect(updateButton().className).toContain("MuiButton-outlined");
    expect(updateButton().disabled).toBe(true);

    // Shown: the update is off, saying why
    pending.resolve([]);
    await shown();
    expect(downloadButton().className).toContain("MuiButton-contained");
    expect(downloadButton().disabled).toBe(false);
    expect(updateButton().className).toContain("MuiButton-outlined");
    expect(updateButton().disabled).toBe(true);
    expect(updateButton().getAttribute("aria-describedby")).toBe("step-footer-reason");
    expect(document.getElementById("step-footer-reason")?.textContent).toBe(
      "La vista previa está al día."
    );

    // Stale: the update is on
    fireEvent.click(farmBox(/F01/));
    expect(downloadButton().className).toContain("MuiButton-contained");
    expect(downloadButton().disabled).toBe(false);
    expect(updateButton().className).toContain("MuiButton-outlined");
    expect(updateButton().disabled).toBe(false);

    // The download is the rightmost button, and nothing offers "Generar vista previa"
    const buttons = within(footer()).getAllByRole("button");
    expect(buttons[buttons.length - 1]).toBe(downloadButton());
    expect(screen.queryByRole("button", { name: "Generar vista previa" })).toBeNull();
  });

  it("keeps the preview panel's bottom edge above the step footer", () => {
    expect(PREVIEW_PANEL_HEIGHT).toContain(`${STEP_FOOTER_HEIGHT}px`);
  });

  it("turns the update button off, and says why, without polygons", async () => {
    await renderPage({
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [], downloadType: null },
    });

    expect(updateButton().disabled).toBe(true);
    expect(
      within(screen.getByRole("region", { name: "Acciones del reporte" })).getByText(
        "Elige al menos un polígono."
      )
    ).toBeTruthy();
    expect((screen.getByRole("button", { name: "Descargar reporte" }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it("announces the stale preview from a 1 px status region on a phone", async () => {
    stubViewportWidth(375);
    await renderPage();
    await waitFor(() => expect(selectAll().checked).toBe(true));
    await shown();

    fireEvent.click(layerBox(/Tropical Moist Forests/));

    const announcer = screen.getByTestId("stale-announcer");
    expect(announcer.textContent).toBe("La vista previa no refleja los últimos cambios.");
    const style = getComputedStyle(announcer);
    expect(style.width).toBe("1px");
    expect(style.height).toBe("1px");
  });

  it("renders the preview on entry, once, and marks it stale after a change", async () => {
    await renderPage();
    await waitFor(() => expect(selectAll().checked).toBe(true));

    await shown();
    expect(client.render).toHaveBeenCalledTimes(2);
    expect(client.render.mock.calls[0][0]).toMatchObject({
      kind: "complete",
      showLinks: false,
    });
    expect(sendUsageEvent).toHaveBeenCalledOnce();
    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_requested", outcome: "ok", farms: 2 },
      "CR"
    );
    expect(updateButton().disabled).toBe(true);
    expect(screen.getByText("La vista previa está al día.")).toBeTruthy();
    const renders = client.render.mock.calls.length;
    // The notice's status region is in the page, empty, before the notice
    const announcer = screen.getByTestId("stale-announcer");
    expect(announcer.textContent).toBe("");

    fireEvent.click(layerBox(/Tropical Moist Forests/));

    expect(screen.getByTestId("stale-notice")).toBeTruthy();
    // Announced through the status region that was already in the page
    expect(screen.getByTestId("stale-announcer")).toBe(announcer);
    expect(announcer.getAttribute("role")).toBe("status");
    expect(announcer.textContent).toBe("La vista previa no refleja los últimos cambios.");
    expect(screen.getByTitle("Vista previa del reporte")).toBeTruthy();
    expect(client.render).toHaveBeenCalledTimes(renders);
    expect(sendUsageEvent).toHaveBeenCalledOnce();

    // Back to the previewed choice: the notice goes, and nothing renders again
    fireEvent.click(layerBox(/Tropical Moist Forests/));

    expect(screen.queryByTestId("stale-notice")).toBeNull();
    expect(client.render).toHaveBeenCalledTimes(renders);
    expect(sendUsageEvent).toHaveBeenCalledOnce();
  });

  it("names the report type of the loaded farms in the request event", async () => {
    await renderPage({
      context: {
        uploadReports: [
          makeReport(defaultUploadFields),
          makeReport(defaultUploadFields, { id: "organico", builtin: false }),
        ],
        farmsReportId: "organico",
      },
    });
    await shown();
    expect(sendUsageEvent).toHaveBeenCalledExactlyOnceWith(
      { type: "report_requested", outcome: "ok", farms: 2, report: "organico" },
      "CR"
    );
  });

  it("leaves the report out of the request event for the built-in report", async () => {
    await renderPage({
      context: {
        uploadReports: [makeReport(defaultUploadFields)],
        farmsReportId: null,
      },
    });
    await shown();
    expect(sendUsageEvent).toHaveBeenCalledExactlyOnceWith(
      { type: "report_requested", outcome: "ok", farms: 2 },
      "CR"
    );
  });

  it("waits for a polygon and a layer, then renders", async () => {
    await renderPage({
      initial: { seeded: true, selectedMaps: [gfw], selectedFarms: [], downloadType: null },
    });

    expect(screen.getByText("Elige qué incluir")).toBeTruthy();
    expect(
      screen.getByText(
        "La vista previa se genera sola cuando eliges al menos un polígono y una capa."
      )
    ).toBeTruthy();
    expect(fetchLayerImages).not.toHaveBeenCalled();
    expect(client.render).not.toHaveBeenCalled();
    expect(sendUsageEvent).not.toHaveBeenCalled();

    fireEvent.click(farmBox(/F01/));

    await shown();
    expect(sendUsageEvent).toHaveBeenCalledOnce();
    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_requested", outcome: "ok", farms: 1 },
      "CR"
    );
    expect(client.render.mock.calls[0][0]).toMatchObject({ kind: "complete", showLinks: false });
  });

  it("shows the maps' progress, then the assembly, while the preview loads", async () => {
    const images = deferred<LayerImageBlob[]>();
    const assembly = deferred<Blob>();
    let report: (done: number, total: number) => void = () => {};
    vi.mocked(fetchLayerImages).mockImplementation(
      (_country, _maps, _farms, _results, onProgress) => {
        report = onProgress ?? report;
        onProgress?.(3, 10);
        return images.promise;
      }
    );
    client.render.mockImplementation(() => assembly.promise);
    await renderPage();

    const bar = await screen.findByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("30");
    expect(screen.getByText("Preparando los mapas: 3 de 10")).toBeTruthy();

    act(() => report(1000, 2500));
    expect(screen.getByText("Preparando los mapas: 1.000 de 2.500")).toBeTruthy();

    await act(async () => {
      report(10, 10);
      images.resolve([]);
    });
    await waitFor(() => expect(screen.getByText("Generando la vista previa…")).toBeTruthy());
    expect(screen.queryByText(/Preparando los mapas/)).toBeNull();
    expect(screen.getByRole("progressbar").hasAttribute("aria-valuenow")).toBe(false);

    await act(async () => assembly.resolve(new Blob(["pdf"])));
    await shown();
  });

  it("turns the stale notice's update off, and says why, without polygons or layers", async () => {
    await renderPage();
    await waitFor(() => expect(selectAll().checked).toBe(true));
    await shown();
    vi.mocked(sendUsageEvent).mockClear();

    // Every polygon unticked after the preview
    fireEvent.click(selectAll());

    // The stale notice, and its button, as they are now
    const notice = () => screen.getByTestId("stale-notice");
    const update = () =>
      within(notice()).getByRole("button", {
        name: "Actualizar vista previa",
      }) as HTMLButtonElement;
    expect(update().disabled).toBe(true);
    expect(within(notice()).getByText("Elige al menos un polígono.")).toBeTruthy();

    // Polygons back, every layer unticked
    fireEvent.click(selectAll());
    fireEvent.click(layerBox(/Global Forest Watch/));
    fireEvent.click(layerBox(/Tropical Moist Forests/));

    expect(update().disabled).toBe(true);
    expect(within(notice()).getByText("Elige al menos una capa.")).toBeTruthy();
    expect(sendUsageEvent).not.toHaveBeenCalled();

    // A layer back: the notice's update asks for the preview, as the sidebar's does
    fireEvent.click(layerBox(/Global Forest Watch/));
    await act(async () => fireEvent.click(update()));

    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_requested", outcome: "ok", farms: 2 },
      "CR"
    );
  });

  it("puts only the rows in view in the page", async () => {
    const farms = Array.from({ length: 1000 }, (_, i) =>
      makeFarm({ id: `F${String(i).padStart(4, "0")}` })
    );
    // jsdom lays nothing out: a full list frame
    const frame = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(392);
    await renderPage({ farms, results: [makeMapResults(1, { F0000: 0 })], maps: [gfw] });
    frame.mockRestore();

    const rows = within(screen.getByRole("group", { name: "Polígonos" })).getAllByRole(
      "checkbox"
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(100);
  });
});
