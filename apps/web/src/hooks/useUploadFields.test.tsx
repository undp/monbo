import { describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useUploadFields } from "./useUploadFields";

const fields = defaultFields as UploadField[];

describe("useUploadFields", () => {
  it("is loading while a country has no fields yet", async () => {
    const { result } = await renderHookWithData(useUploadFields, {
      context: makeDataContext({ selectedCountry: "CR" }),
    });

    expect(result.current).toEqual({ fields: null, loading: true, error: false });
  });

  it("returns the loaded fields", async () => {
    const { result } = await renderHookWithData(useUploadFields, {
      context: makeDataContext({ selectedCountry: "CR", uploadFields: fields }),
    });

    expect(result.current).toEqual({ fields, loading: false, error: false });
  });

  it("reports a failed fetch and stops loading", async () => {
    const { result } = await renderHookWithData(useUploadFields, {
      context: makeDataContext({ selectedCountry: "CR", uploadFieldsError: true }),
    });

    expect(result.current).toEqual({ fields: null, loading: false, error: true });
  });

  it("is not loading without a country", async () => {
    const { result } = await renderHookWithData(useUploadFields);

    expect(result.current).toEqual({ fields: null, loading: false, error: false });
  });
});
