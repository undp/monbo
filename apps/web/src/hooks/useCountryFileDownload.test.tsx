import { act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { makeReport } from "@/test/uploadFields";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import type { UploadField } from "@/interfaces/UploadField";
import { useCountryFileDownload } from "./useCountryFileDownload";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const fields = defaultFields as UploadField[];

describe("useCountryFileDownload", () => {
  beforeEach(() => vi.clearAllMocks());

  it("has no country once the tab has been read", async () => {
    const { result } = await renderHookWithData(() =>
      useCountryFileDownload("template")
    );
    expect(result.current.status).toBe("noCountry");
  });

  it("is still loading before the country has been read", async () => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      { context: makeDataContext({ countryHydrated: false }) }
    );
    expect(result.current.status).toBe("loading");
  });

  it("is loading while the fields are null without an error", async () => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      { context: makeDataContext({ selectedCountry: "CO" }) }
    );
    expect(result.current.status).toBe("loading");
  });

  it("is unavailable when the fields failed", async () => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      {
        context: makeDataContext({
          selectedCountry: "CO",
          uploadFieldsError: true,
        }),
      }
    );
    expect(result.current.status).toBe("unavailable");
  });

  it("is ready with the fields", async () => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      {
        context: makeDataContext({
          selectedCountry: "CO",
          uploadFields: fields,
        }),
      }
    );
    expect(result.current.status).toBe("ready");
  });

  it.each([
    ["template", "m1-upload-file-template-co-es.xlsx"],
    ["templateGeo", "m1-upload-file-template-geo-co-es.xlsx"],
    ["example", "ejemplo-parcelas-con-coordenadas-co.xlsx"],
    ["exampleGeo", "ejemplo-datos-produccion-por-id-co.xlsx"],
  ] as const)("saves the %s file", async (file, name) => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload(file),
      {
        context: makeDataContext({
          selectedCountry: "CO",
          uploadFields: fields,
        }),
      }
    );

    await act(() => result.current.download());

    expect(saveAs).toHaveBeenCalledTimes(1);
    const [blob, fileName] = vi.mocked(saveAs).mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(fileName).toBe(name);
  });

  it.each([
    ["organico", "m1-upload-file-template-co-organico-es.xlsx"],
    ["eudr", "m1-upload-file-template-co-es.xlsx"],
  ])("names the template after the chosen report %s", async (chosen, name) => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      {
        context: makeDataContext({
          selectedCountry: "CO",
          uploadFields: fields,
          uploadReports: [
            makeReport(fields),
            makeReport(fields, { id: "organico", builtin: false }),
          ],
          selectedReportId: chosen,
        }),
      }
    );

    await act(() => result.current.download());

    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(name);
  });

  it("saves nothing when the fields are not there", async () => {
    const { result } = await renderHookWithData(
      () => useCountryFileDownload("template"),
      { context: makeDataContext({ selectedCountry: "CO" }) }
    );
    await act(() => result.current.download());
    expect(saveAs).not.toHaveBeenCalled();
  });
});
