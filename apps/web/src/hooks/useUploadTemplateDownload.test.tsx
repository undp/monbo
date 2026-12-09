import { act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import type { UploadField } from "@/interfaces/UploadField";
import { useUploadTemplateDownload } from "./useUploadTemplateDownload";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const fields = defaultFields as UploadField[];

describe("useUploadTemplateDownload", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is loading without a country", async () => {
    const { result } = await renderHookWithData(() =>
      useUploadTemplateDownload("coordinates")
    );
    expect(result.current.status).toBe("loading");
  });

  it("is loading while the fields are null without an error", async () => {
    const { result } = await renderHookWithData(
      () => useUploadTemplateDownload("coordinates"),
      { context: makeDataContext({ selectedCountry: "CO" }) }
    );
    expect(result.current.status).toBe("loading");
  });

  it("is unavailable when the fields failed", async () => {
    const { result } = await renderHookWithData(
      () => useUploadTemplateDownload("coordinates"),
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
      () => useUploadTemplateDownload("coordinates"),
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
    ["coordinates", "m1-upload-file-template-co-es.xlsx"],
    ["geo", "m1-upload-file-template-geo-co-es.xlsx"],
  ] as const)("saves the %s template", async (variant, name) => {
    const { result } = await renderHookWithData(
      () => useUploadTemplateDownload(variant),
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

  it("saves nothing when the fields are not there", async () => {
    const { result } = await renderHookWithData(
      () => useUploadTemplateDownload("coordinates"),
      { context: makeDataContext({ selectedCountry: "CO" }) }
    );
    await act(() => result.current.download());
    expect(saveAs).not.toHaveBeenCalled();
  });
});
