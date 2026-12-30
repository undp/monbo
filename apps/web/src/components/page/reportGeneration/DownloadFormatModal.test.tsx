import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { ReportContext } from "@/context/ReportContext";
import { useReportDownload } from "@/hooks/useReportDownload";
import { useGeoJsonDownload } from "@/hooks/useGeoJsonDownload";
import { useReportShare } from "@/hooks/useReportShare";
import { stubViewportWidth } from "@/test/viewport";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import {
  makeCategory,
  makeCustomField,
  makeFarm,
  makeMap,
  makeMapResults,
} from "@/test/factories";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import type { FarmData } from "@/interfaces/Farm";
import { DownloadFormatModal } from "./DownloadFormatModal";

vi.mock("@/hooks/useReportDownload", () => ({ useReportDownload: vi.fn() }));
vi.mock("@/hooks/useGeoJsonDownload", () => ({ useGeoJsonDownload: vi.fn() }));
vi.mock("@/hooks/useReportShare", () => ({ useReportShare: vi.fn() }));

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
  isOpen?: boolean;
  overrides?: Partial<DataContextValue>;
}> = ({ selectedFarms, isLarge, comments, isOpen = true, overrides = {} }) => {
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
        uploadReports: [
          makeReport([...defaultUploadFields, makeCustomField({ id: "cert_rfa" })]),
        ],
        resultComments: comments,
        reportGenerationParams: params,
        setReportGenerationParams: setParams,
        ...overrides,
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
          isOpen={isOpen}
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
  comments: Record<string, string> = {},
  overrides: Partial<DataContextValue> = {}
) => {
  const i18n = await createTestI18n("es");
  const ui = (props: { isOpen?: boolean; isLarge?: boolean } = {}) => (
    <I18nextProvider i18n={i18n}>
      <Harness selectedFarms={selectedFarms} isLarge={isLarge} comments={comments} overrides={overrides} {...props} />
    </I18nextProvider>
  );
  const { rerender } = render(ui());
  /** Closes the modal and opens it again, over the same flow state. */
  const reopen = async (props: { isLarge?: boolean } = {}) => {
    rerender(ui({ isOpen: false }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    rerender(ui(props));
  };
  return { reopen };
};

const button = (name: string) => screen.getByRole("button", { name });

const share = vi.fn();

beforeEach(() => {
  vi.mocked(useReportShare).mockReturnValue({ status: "off", share });
  vi.mocked(useReportDownload).mockReturnValue(download);
  vi.mocked(useGeoJsonDownload).mockReturnValue(saveGeoJson);
});

/** The modal's only list, as "title+description", with the chosen one. */
const options = () => {
  const radios = within(screen.getByRole("radiogroup")).getAllByRole("radio");
  return {
    radios,
    texts: radios.map((radio) => radio.textContent),
    checked: radios
      .filter((radio) => radio.getAttribute("aria-checked") === "true")
      .map((radio) => radio.textContent),
  };
};
const ALL_IN_ONE = "Un PDF con todoUn archivo con todos los polígonos.";
const PER_POLYGON = "Un PDF por polígonoSe descargan en un .zip.";
const GEOJSON = "GeoJSONLos polígonos con sus resultados, para abrir en un SIG.";

describe("DownloadFormatModal", () => {
  it("offers the three downloads in one list, with one Descargar button", async () => {
    await renderModal();

    expect(screen.getByRole("dialog", { name: "Formato" })).toBeTruthy();
    expect(options().texts).toEqual([ALL_IN_ONE, PER_POLYGON, GEOJSON]);
    expect(options().checked).toEqual([ALL_IN_ONE]);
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

  it("saves the GeoJSON once, without a PDF, and closes", async () => {
    await renderModal();

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));

    expect(options().checked).toEqual([GEOJSON]);
    fireEvent.click(button("Descargar"));

    expect(saveGeoJson).toHaveBeenCalledOnce();
    expect(download.downloadCompleteReport).not.toHaveBeenCalled();
    expect(download.downloadSeparatedReports).not.toHaveBeenCalled();
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it("moves the choice, and the focus, with the arrow keys through the whole list", async () => {
    await renderModal();
    const { radios } = options();
    const [combined, separated, geojson] = radios;
    expect(radios.map(({ tabIndex }) => tabIndex)).toEqual([0, -1, -1]);

    fireEvent.keyDown(combined, { key: "ArrowDown" });
    expect(options().checked).toEqual([PER_POLYGON]);
    expect(document.activeElement).toBe(separated);

    fireEvent.keyDown(separated, { key: "ArrowDown" });
    expect(options().checked).toEqual([GEOJSON]);
    expect(radios.map(({ tabIndex }) => tabIndex)).toEqual([-1, -1, 0]);
    expect(document.activeElement).toBe(geojson);

    fireEvent.keyDown(geojson, { key: "ArrowDown" });
    expect(options().checked).toEqual([ALL_IN_ONE]);
    expect(document.activeElement).toBe(combined);
  });

  it("opens again on the last PDF option, never on GeoJSON", async () => {
    const { reopen } = await renderModal();

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    await reopen();
    expect(options().checked).toEqual([ALL_IN_ONE]);

    fireEvent.click(screen.getByRole("radio", { name: /Un PDF por polígono/ }));
    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    await reopen();
    expect(options().checked).toEqual([PER_POLYGON]);
  });

  it("keeps the option of several polygons when a large report's only PDF is chosen", async () => {
    const { reopen } = await renderModal(farms, true);

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Un PDF por polígono/ }));
    await reopen({ isLarge: false });

    expect(options().checked).toEqual([ALL_IN_ONE]);
  });

  it("offers one PDF and the GeoJSON for one polygon", async () => {
    await renderModal([farms[0]]);

    expect(options().texts).toEqual(["Un PDFEl reporte del polígono F01.", GEOJSON]);
    expect(options().checked).toEqual(["Un PDFEl reporte del polígono F01."]);

    await act(async () => fireEvent.click(button("Descargar")));
    expect(download.downloadCompleteReport).toHaveBeenCalledOnce();
  });

  it("offers the ZIP, and why it is the only PDF, and the GeoJSON for a large report", async () => {
    await renderModal(farms, true);

    expect(options().texts).toEqual([
      expect.stringMatching(/^Un PDF por polígono.*demasiado grande para un solo PDF/),
      GEOJSON,
    ]);
    expect(options().checked).toEqual([options().texts[0]]);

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

  it("saves the GeoJSON with the fields of the report the farms were parsed with", async () => {
    const organico = makeReport(
      [...defaultUploadFields, makeCustomField({ id: "cert_org" })],
      { id: "organico", builtin: false }
    );
    await renderModal(farms, false, {}, {
      uploadReports: [makeReport(defaultUploadFields), organico],
      farmsReportId: "organico",
      selectedReportId: "eudr",
    });

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    fireEvent.click(button("Descargar"));

    const [geoJson] = saveGeoJson.mock.calls[0];
    expect(geoJson.features[0].properties).toHaveProperty("cert_org");
  });

  it("adds a ticked polygon's comment to the GeoJSON, and none to a polygon without one", async () => {
    await renderModal(farms, false, { F01: "Acta reservada" });

    fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
    fireEvent.click(button("Descargar"));

    const [geoJson] = saveGeoJson.mock.calls[0];
    expect(geoJson.features[0].properties.Justificación).toBe("Acta reservada");
    expect(geoJson.features[1].properties).not.toHaveProperty("Justificación");
  });

  describe("Compartir", () => {
    const lastEnabled = () =>
      vi.mocked(useReportShare).mock.calls.at(-1)?.[0].enabled;

    afterEach(() => vi.unstubAllGlobals());

    it("is offered beside Descargar on a touch screen with a PDF chosen", async () => {
      stubViewportWidth(375, { touch: true });
      vi.mocked(useReportShare).mockReturnValue({ status: "ready", share });
      await renderModal();

      expect(lastEnabled()).toBe(true);
      fireEvent.click(button("Compartir"));

      expect(share).toHaveBeenCalledOnce();
      expect(screen.getAllByRole("button", { name: "Descargar" })).toHaveLength(1);
    });

    it("is not enabled on a computer", async () => {
      stubViewportWidth(1280);
      await renderModal();

      expect(lastEnabled()).toBe(false);
    });

    it("is not enabled for a ZIP, a large report or the GeoJSON", async () => {
      stubViewportWidth(375, { touch: true });
      await renderModal();

      fireEvent.click(screen.getByRole("radio", { name: /Un PDF por polígono/ }));
      expect(lastEnabled()).toBe(false);
      fireEvent.click(screen.getByRole("radio", { name: /GeoJSON/ }));
      expect(lastEnabled()).toBe(false);
      fireEvent.click(screen.getByRole("radio", { name: /Un PDF con todo/ }));
      expect(lastEnabled()).toBe(true);

      cleanup();
      await renderModal(farms, true);
      expect(lastEnabled()).toBe(false);
    });

    it("reads Preparando… and is disabled while the file is prepared", async () => {
      stubViewportWidth(375, { touch: true });
      vi.mocked(useReportShare).mockReturnValue({ status: "preparing", share });
      await renderModal();

      expect((button("Preparando…") as HTMLButtonElement).disabled).toBe(true);
      expect(screen.queryByRole("button", { name: "Compartir" })).toBeNull();
    });

    it("is hidden when the hook is off", async () => {
      stubViewportWidth(375, { touch: true });
      await renderModal();

      expect(screen.queryByRole("button", { name: "Compartir" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Preparando…" })).toBeNull();
    });
  });
});
