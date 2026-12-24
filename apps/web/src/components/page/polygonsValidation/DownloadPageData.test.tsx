import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import type { GeoJsonData } from "@/hooks/useGeoJsonDownload";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import { makeCustomField, makeFarm, makeValidationResults } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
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

const context = makeDataContext({
  farmsData: [makeFarm({ id: "F01", attributes: { cert_rfa: "RA-123" } })],
  polygonsValidationResults: makeValidationResults({
    F01: FarmValidationStatus.VALID,
  }),
  uploadReports: [
    makeReport([...defaultUploadFields, makeCustomField({ id: "cert_rfa" })]),
  ],
});

const download = async (format: "Excel" | "GeoJSON") => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={context}>
        <DownloadPageData />
      </DataContext.Provider>
    </I18nextProvider>
  );
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(await screen.findByRole("menuitem", { name: format }));
};

describe("DownloadPageData of the polygon validation", () => {
  it("writes the country's custom field in the Excel and in the GeoJSON", async () => {
    await download("Excel");
    await waitFor(() => expect(downloads.excel).toHaveBeenCalledOnce());
    const sheets = downloads.excel.mock.calls[0][0] as Record<string, SheetData>;
    const [, headers, , farm] = sheets["Polígonos válidos"].rows;
    expect(farm[headers.indexOf("Certificación RFA")]).toBe("RA-123");

    cleanup();
    await download("GeoJSON");
    await waitFor(() => expect(downloads.geoJson).toHaveBeenCalledOnce());
    const data = downloads.geoJson.mock.calls[0][0] as GeoJsonData;
    expect(data.features[0].properties).toMatchObject({
      cert_rfa: "RA-123",
      status: "VALID",
    });
  });
});
