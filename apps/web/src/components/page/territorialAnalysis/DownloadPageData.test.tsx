import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import type { GeoJsonData } from "@/hooks/useGeoJsonDownload";
import { makeCategory, makeCustomField, makeFarm, makeMap, makeMapResults, makeRuntimeConfig} from "@/test/factories";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import { readPublicFile } from "@/test/files";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import type { SheetData } from "@/utils/excel";
import { DownloadPageData } from "./DownloadPageData";

// What each download would save: the files themselves are covered in
// utils/resultsExport.test.ts and utils/geojson.test.ts.
const downloads = vi.hoisted(() => ({ excel: vi.fn(), geoJson: vi.fn() }));
vi.mock("@/hooks/useExcelDownload", () => ({
  useExcelDownload: () => downloads.excel,
}));
vi.mock("@/hooks/useGeoJsonDownload", () => ({
  useGeoJsonDownload: () => downloads.geoJson,
}));

const gfw = makeMap({ id: 1, alias: "GFW" });
// Its category was disabled after the analysis: GET /maps no longer lists it, and
// GET /categories no longer has its category.
const runap = makeMap({ id: 3, alias: "RUNAP", categoryId: "protected_areas" });

const context = makeDataContext({
  farmsData: [makeFarm({ id: "F01", attributes: { cert_rfa: "RA-123" } })],
  resultComments: { F01: "Acta reservada" },
  territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw, runap], excludedFarms: [], countryAlerts: [] },
  territorialAnalysisResults: [
    makeMapResults(1, { F01: 0.05 }),
    makeMapResults(3, { F01: 0.5 }),
  ],
  availableMaps: [gfw],
  availableCategories: [makeCategory()],
  uploadReports: [
    makeReport([...defaultUploadFields, makeCustomField({ id: "cert_rfa" })]),
  ],
});

const download = async (
  format: "Excel" | "GeoJSON",
  value: DataContextValue = context
) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={value}>
        <DownloadPageData />
      </DataContext.Provider>
    </I18nextProvider>
  );
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(await screen.findByRole("menuitem", { name: format }));
};

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
  // The Excel export reads the upload template from public/files/, as the browser does
  vi.stubGlobal("fetch", async (url: string) => {
    const bytes = readPublicFile(url.replace(/^\//, ""));
    return { ok: true, arrayBuffer: async () => bytes.buffer };
  });
});

describe("DownloadPageData", () => {
  it("keeps in the Excel an analysed layer whose category was disabled", async () => {
    await download("Excel");
    await waitFor(() => expect(downloads.excel).toHaveBeenCalledOnce());

    const sheets = downloads.excel.mock.calls[0][0] as Record<string, SheetData>;
    const [, headers, , farm] = sheets["Análisis territorial"].rows;
    expect(headers.slice(-5, -1)).toEqual([
      "Deforestación · GFW — % hallazgo",
      "Deforestación · GFW — Resultado",
      "Sin categoría · RUNAP — % hallazgo",
      "Sin categoría · RUNAP — Resultado",
    ]);
    expect(farm.slice(-5, -1)).toEqual([5, "Con deforestación", "Sin dato", "Sin dato"]);
  });

  it("ends the Excel with the farm's comment", async () => {
    await download("Excel");
    await waitFor(() => expect(downloads.excel).toHaveBeenCalledOnce());

    const sheets = downloads.excel.mock.calls[0][0] as Record<string, SheetData>;
    const [, headers, , farm] = sheets["Análisis territorial"].rows;
    expect(headers[headers.length - 1]).toBe("Justificación");
    expect(farm[farm.length - 1]).toBe("Acta reservada");
  });

  it("writes the country's custom field in the Excel and in the GeoJSON", async () => {
    await download("Excel");
    await waitFor(() => expect(downloads.excel).toHaveBeenCalledOnce());
    const sheets = downloads.excel.mock.calls[0][0] as Record<string, SheetData>;
    const [, headers, , farm] = sheets["Análisis territorial"].rows;
    expect(farm[headers.indexOf("Certificación RFA")]).toBe("RA-123");

    cleanup();
    await download("GeoJSON");
    await waitFor(() => expect(downloads.geoJson).toHaveBeenCalledOnce());
    const data = downloads.geoJson.mock.calls[0][0] as GeoJsonData;
    expect(data.features[0].properties).toMatchObject({ cert_rfa: "RA-123" });
  });

  it("exports the fields of the report the farms were parsed with, not the one chosen after", async () => {
    const organico = makeReport(
      [...defaultUploadFields, makeCustomField({ id: "cert_org" })],
      { id: "organico", builtin: false }
    );
    await download("GeoJSON", {
      ...context,
      farmsData: [makeFarm({ id: "F01", attributes: { cert_org: "ORG-1" } })],
      uploadReports: [makeReport(defaultUploadFields), organico],
      farmsReportId: "organico",
      selectedReportId: "eudr",
    });
    await waitFor(() => expect(downloads.geoJson).toHaveBeenCalledOnce());

    const data = downloads.geoJson.mock.calls[0][0] as GeoJsonData;
    expect(data.features[0].properties).toMatchObject({ cert_org: "ORG-1" });
  });

  it("keeps it in the GeoJSON too", async () => {
    await download("GeoJSON");
    await waitFor(() => expect(downloads.geoJson).toHaveBeenCalledOnce());

    const data = downloads.geoJson.mock.calls[0][0] as GeoJsonData;
    expect(data.features[0].properties).toMatchObject({
      "Sin categoría · RUNAP — % hallazgo": "Sin dato",
      "Sin categoría · RUNAP — Resultado": "Sin dato",
    });
  });

  it("carries the farm's comment in the GeoJSON", async () => {
    await download("GeoJSON");
    await waitFor(() => expect(downloads.geoJson).toHaveBeenCalledOnce());

    const data = downloads.geoJson.mock.calls[0][0] as GeoJsonData;
    expect(data.features[0].properties.Justificación).toBe("Acta reservada");
  });
});
