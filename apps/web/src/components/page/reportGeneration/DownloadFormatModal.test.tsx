import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { ReportContext } from "@/context/ReportContext";
import { useReportDownload } from "@/hooks/useReportDownload";
import { useGeoJsonDownload } from "@/hooks/useGeoJsonDownload";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import {
  makeCategory,
  makeCustomField,
  makeFarm,
  makeMap,
  makeMapResults,
} from "@/test/factories";
import { defaultUploadFields } from "@/test/uploadFields";
import type { FarmData } from "@/interfaces/Farm";
import { DownloadFormatModal } from "./DownloadFormatModal";

vi.mock("@/hooks/useReportDownload", () => ({ useReportDownload: vi.fn() }));
vi.mock("@/hooks/useGeoJsonDownload", () => ({ useGeoJsonDownload: vi.fn() }));

const gfw = makeMap({ id: 1, alias: "GFW" });
const tmf = makeMap({ id: 2, alias: "TMF" });
const farms = ["F01", "F02", "F03"].map((id) =>
  makeFarm({ id, attributes: { cert_rfa: `RA-${id}` } })
);
const results = [
  makeMapResults(1, { F01: 0.05, F02: 0, F03: 0 }),
  makeMapResults(2, { F01: 0, F02: 0, F03: 0 }),
];

const download = {
  downloadCompleteReport: vi.fn(async () => {}),
  downloadSeparatedReports: vi.fn(async () => {}),
  downloadLargeReport: vi.fn(async () => {}),
};
const saveGeoJson = vi.fn();
const onDownloadLargeReport = vi.fn();
const handleClose = vi.fn();

/** The modal over a real `downloadType`, as the flow keeps it. */
const Harness: React.FC<{
  selectedFarms: FarmData[];
  isLarge: boolean;
  comments: Record<string, string>;
}> = ({ selectedFarms, isLarge, comments }) => {
  const [params, setParams] = useState<DataContextValue["reportGenerationParams"]>({
    seeded: true,
    selectedFarms,
    selectedMaps: [gfw],
    downloadType: null,
  });
  return (
    <DataContext.Provider
      value={makeDataContext({
        farmsData: farms,
        territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw, tmf], excludedFarms: [], countryAlerts: [] },
        territorialAnalysisResults: results,
        availableCategories: [makeCategory()],
        uploadFields: [...defaultUploadFields, makeCustomField({ id: "cert_rfa" })],
        resultComments: comments,
        reportGenerationParams: params,
        setReportGenerationParams: setParams,
      })}
    >
      <ReportContext.Provider
        value={{
          previewUrl: null,
          previewState: "idle",
          isPreviewStale: false,
          isPreviewCurrent: false,
          previewInfo: null,
          previewProgress: null,
          requestPreview: vi.fn(),
          retryPreview: vi.fn(),
          getCompleteReport: vi.fn(),
          getSeparatedReports: vi.fn(),
          isLarge,
          farmCount: selectedFarms.length,
          satelliteLimit: null,
          buildLargeReportZip: vi.fn(),
        }}
      >
        <DownloadFormatModal
          isOpen
          handleClose={handleClose}
          onDownloadLargeReport={onDownloadLargeReport}
        />
      </ReportContext.Provider>
    </DataContext.Provider>
  );
};

const renderModal = async (
  selectedFarms: FarmData[] = farms,
  isLarge = false,
  comments: Record<string, string> = {}
) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <Harness selectedFarms={selectedFarms} isLarge={isLarge} comments={comments} />
    </I18nextProvider>
  );
};

const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.mocked(useReportDownload).mockReturnValue(download);
  vi.mocked(useGeoJsonDownload).mockReturnValue(saveGeoJson);
});

const pdfOptions = () => screen.queryByRole("radiogroup", { name: "Opciones del PDF" });

describe("DownloadFormatModal", () => {
  it("asks the file type first, then the PDF's options, with one Descargar button", async () => {
    await renderModal();

    expect(screen.getByRole("dialog", { name: "Formato" })).toBeTruthy();
    const fileType = screen.getByRole("radiogroup", { name: "Tipo de archivo" });
    const types = within(fileType).getAllByRole("radio");
    expect(types.map((radio) => radio.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect(types.map((radio) => radio.textContent)).toEqual([
      "PDFEl reporte con la ficha y los mapas de cada polígono.",
      "GeoJSONLos polígonos con sus resultados, para abrir en un SIG.",
    ]);
    const options = within(pdfOptions() as HTMLElement).getAllByRole("radio");
    expect(options.map((radio) => radio.textContent)).toEqual([
      "Un PDF con todoUn archivo con todos los polígonos.",
      "Un PDF por polígonoSe descargan en un .zip.",
    ]);
    expect(options.map((radio) => radio.getAttribute("aria-checked"))).toEqual([
      "true",
      "false",
    ]);
    const buttons = within(screen.getByRole("dialog")).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).not.toContain("Descargar PDF");
    expect(buttons.map((b) => b.textContent)).not.toContain("Descargar GeoJSON");
    expect(screen.getAllByRole("button", { name: "Descargar" })).toHaveLength(1);

    await act(async () => fireEvent.click(button("Descargar")));

    expect(download.downloadCompleteReport).toHaveBeenCalledOnce();
    expect(download.downloadSeparatedReports).not.toHaveBeenCalled();
    expect(saveGeoJson).not.toHaveBeenCalled();
    expect(handleClose).toHaveBeenCalled();
  });

  it("downloads a PDF per polygon when chosen", async () => {
    await renderModal();

    fireEvent.click(screen.getByRole("radio", { name: /Un PDF por polígono/ }));
    await act(async () => fireEvent.click(button("Descargar")));

    expect(download.downloadSeparatedReports).toHaveBeenCalledOnce();
    expect(download.downloadCompleteReport).not.toHaveBeenCalled();
  });

  it("hides the PDF options with GeoJSON, saves it once and closes", async () => {
    await renderModal();

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));

    expect(pdfOptions()).toBeNull();
    fireEvent.click(button("Descargar"));

    expect(saveGeoJson).toHaveBeenCalledOnce();
    expect(download.downloadCompleteReport).not.toHaveBeenCalled();
    expect(download.downloadSeparatedReports).not.toHaveBeenCalled();
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it("moves the choice, and the focus, with the arrow keys in both groups", async () => {
    await renderModal();
    const fileType = within(screen.getByRole("radiogroup", { name: "Tipo de archivo" }));
    const [pdf, geojson] = fileType.getAllByRole("radio");
    const [combined, separated] = within(pdfOptions() as HTMLElement).getAllByRole("radio");
    expect(combined.tabIndex).toBe(0);
    expect(separated.tabIndex).toBe(-1);
    expect(pdf.tabIndex).toBe(0);
    expect(geojson.tabIndex).toBe(-1);

    fireEvent.keyDown(combined, { key: "ArrowDown" });

    expect(separated.getAttribute("aria-checked")).toBe("true");
    expect(separated.tabIndex).toBe(0);
    expect(document.activeElement).toBe(separated);

    fireEvent.keyDown(pdf, { key: "ArrowDown" });

    expect(geojson.getAttribute("aria-checked")).toBe("true");
    expect(geojson.tabIndex).toBe(0);
    expect(document.activeElement).toBe(geojson);
    expect(pdfOptions()).toBeNull();
  });

  it("starts on PDF each time it opens", async () => {
    const i18n = await createTestI18n("es");
    const ui = (isOpen: boolean) => (
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider value={makeDataContext({ reportGenerationParams: { seeded: true, selectedFarms: farms, selectedMaps: [gfw], downloadType: null } })}>
          <ReportContext.Provider
            value={{
              previewUrl: null,
              previewState: "idle",
              isPreviewStale: false,
              isPreviewCurrent: false,
              previewInfo: null,
              previewProgress: null,
              requestPreview: vi.fn(),
              retryPreview: vi.fn(),
              getCompleteReport: vi.fn(),
              getSeparatedReports: vi.fn(),
              isLarge: false,
              farmCount: farms.length,
              satelliteLimit: null,
              buildLargeReportZip: vi.fn(),
            }}
          >
            <DownloadFormatModal
              isOpen={isOpen}
              handleClose={handleClose}
              onDownloadLargeReport={onDownloadLargeReport}
            />
          </ReportContext.Provider>
        </DataContext.Provider>
      </I18nextProvider>
    );
    const { rerender } = render(ui(true));
    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    expect(pdfOptions()).toBeNull();

    rerender(ui(false));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    rerender(ui(true));

    expect(
      screen.getByRole("radio", { name: /^PDF/ }).getAttribute("aria-checked")
    ).toBe("true");
    expect(pdfOptions()).not.toBeNull();
  });

  it("has no PDF split choice for one polygon", async () => {
    await renderModal([farms[0]]);

    expect(pdfOptions()).toBeNull();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByText("El reporte del polígono F01.")).toBeTruthy();

    await act(async () => fireEvent.click(button("Descargar")));
    expect(download.downloadCompleteReport).toHaveBeenCalledOnce();
  });

  it("offers only the ZIP of a large report, and says why", async () => {
    await renderModal(farms, true);

    expect(pdfOptions()).toBeNull();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByText(/demasiado grande para un solo PDF/)).toBeTruthy();

    fireEvent.click(button("Descargar"));

    expect(handleClose).toHaveBeenCalled();
    expect(onDownloadLargeReport).toHaveBeenCalledOnce();
    expect(download.downloadCompleteReport).not.toHaveBeenCalled();
  });

  it.each([
    ["several polygons", farms, false],
    ["one polygon", [farms[0]], false],
    ["a large report", farms, true],
  ])("saves the GeoJSON of the ticked polygons and layers with %s", async (_, selected, large) => {
    await renderModal(selected, large);

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    fireEvent.click(button("Descargar"));

    const [geoJson, filename] = saveGeoJson.mock.calls[0];
    expect(filename).toBe("report.geojson");
    expect(geoJson.features.map((f: { properties: { id: string } }) => f.properties.id)).toEqual(
      selected.map(({ id }) => id)
    );
    // Only the ticked layer: GFW, not TMF
    const keys = Object.keys(geoJson.features[0].properties).join(" ");
    expect(keys).toContain("GFW");
    expect(keys).not.toContain("TMF");
    // The country's custom field in the report
    expect(
      geoJson.features.map((f: { properties: { cert_rfa: string } }) => f.properties.cert_rfa)
    ).toEqual(selected.map(({ id }) => `RA-${id}`));
    expect(onDownloadLargeReport).not.toHaveBeenCalled();
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it("adds a ticked polygon's comment to the GeoJSON, and none to a polygon without one", async () => {
    await renderModal(farms, false, { F01: "Acta reservada" });

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    fireEvent.click(button("Descargar"));

    const [geoJson] = saveGeoJson.mock.calls[0];
    expect(geoJson.features[0].properties.Comentario).toBe("Acta reservada");
    expect(geoJson.features[1].properties).not.toHaveProperty("Comentario");
  });
});
