import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeFarm } from "@/test/factories";
import { router } from "@/test/navigation";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { useModuleRouter } from "./useModuleRouter";

describe("useModuleRouter", () => {
  it("does nothing without a path", async () => {
    const { result } = await renderHookWithData(() => useModuleRouter());

    act(() => result.current());

    expect(router.push).not.toHaveBeenCalled();
  });

  it.each(["/"])("goes to %s directly", async (path) => {
    const { result } = await renderHookWithData(() => useModuleRouter(path));

    act(() => result.current());

    expect(router.push).toHaveBeenCalledWith(path);
  });

  it("sends a module without data to its upload page", async () => {
    const { result } = await renderHookWithData(() => useModuleRouter("/polygons-validation"));

    act(() => result.current());

    expect(router.push).toHaveBeenCalledWith("/polygons-validation/upload-data");
  });

  it("goes to the module when farms are loaded", async () => {
    const { result } = await renderHookWithData(() => useModuleRouter("/polygons-validation"), {
      context: makeDataContext({ farmsData: [makeFarm()] }),
    });

    act(() => result.current());

    expect(router.push).toHaveBeenCalledWith("/polygons-validation");
  });

  describe("in English", () => {
    it("goes to the start page in English", async () => {
      const { result } = await renderHookWithData(() => useModuleRouter("/"), {
        locale: "en",
      });

      act(() => result.current());

      expect(router.push).toHaveBeenCalledWith("/en");
    });

    it("sends a module without data to its English upload page", async () => {
      const { result } = await renderHookWithData(
        () => useModuleRouter("/polygons-validation"),
        { locale: "en" }
      );

      act(() => result.current());

      expect(router.push).toHaveBeenCalledWith("/en/polygons-validation/upload-data");
    });

    it("goes to the English module when farms are loaded", async () => {
      const { result } = await renderHookWithData(
        () => useModuleRouter("/polygons-validation"),
        { locale: "en", context: makeDataContext({ farmsData: [makeFarm()] }) }
      );

      act(() => result.current());

      expect(router.push).toHaveBeenCalledWith("/en/polygons-validation");
    });
  });

  it("uses the farms loaded after the first render", async () => {
    const rendered = await renderHookWithData(() =>
      useModuleRouter("/territorial-analysis")
    );
    rendered.setContext(makeDataContext({ farmsData: [makeFarm()] }));
    rendered.rerender(undefined);

    act(() => rendered.result.current());

    expect(router.push).toHaveBeenCalledWith("/territorial-analysis");
  });
});
