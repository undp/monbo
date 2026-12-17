import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { saveAs } from "file-saver";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarContext } from "@/context/SnackbarContext";
import { createTestI18n } from "@/test/i18n";
import {
  GeoJsonData,
  TRACES_MAX_FILE_BYTES,
  useGeoJsonDownload,
} from "./useGeoJsonDownload";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const openSnackbar = vi.fn();

const renderDownload = async (language: "es" | "en" = "en") => {
  const i18n = await createTestI18n(language);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <SnackbarContext.Provider value={{ openSnackbar }}>
        {children}
      </SnackbarContext.Provider>
    </I18nextProvider>
  );
  return renderHook(() => useGeoJsonDownload(), { wrapper });
};

const geoJsonWith = (note: string): GeoJsonData => ({
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { note },
      geometry: { type: "Point", coordinates: [-84.3, 10.1] },
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useGeoJsonDownload", () => {
  it("saves the file and warns when it passes the TRACES limit", async () => {
    const { result } = await renderDownload();
    await act(() =>
      result.current(geoJsonWith("x".repeat(26_000_000)), "big.geojson")
    );
    const blob = vi.mocked(saveAs).mock.calls[0][0] as Blob;
    expect(blob.size).toBeGreaterThan(TRACES_MAX_FILE_BYTES);
    expect(saveAs).toHaveBeenCalledWith(blob, "big.geojson");
    expect(openSnackbar).toHaveBeenCalledExactlyOnceWith({
      type: "warning",
      message: expect.stringMatching(/^The GeoJSON is 26\.\d MB\. TRACES accepts up to 25 MB/),
    });
  });

  it("saves a small file with no warning", async () => {
    const { result } = await renderDownload();
    await act(() => result.current(geoJsonWith("small"), "small.geojson"));
    expect(saveAs).toHaveBeenCalledOnce();
    expect(openSnackbar).not.toHaveBeenCalled();
  });

  it("writes compact JSON, without indentation", async () => {
    const data = geoJsonWith("small");
    const { result } = await renderDownload();
    await act(() => result.current(data, "small.geojson"));
    const blob = vi.mocked(saveAs).mock.calls[0][0] as Blob;
    expect(blob.size).toBe(JSON.stringify(data).length);
  });
});
