import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { makeDataContext } from "@/test/renderWithData";
import { router, setParams, setPathname } from "@/test/navigation";
import { NavigateHomepageWhenEmptyData } from "./NavigateHomepageWhenEmptyData";
import { RequireCountry } from "./RequireCountry";

const renderRequireCountry = (overrides: Partial<DataContextValue> = {}) =>
  render(
    <DataContext.Provider
      value={makeDataContext({ countryHydrated: true, ...overrides })}
    >
      <RequireCountry>content</RequireCountry>
    </DataContext.Provider>
  );

describe("RequireCountry", () => {
  it("sends the user to the English start page from an English page", () => {
    setParams({ locale: "en" });

    renderRequireCountry();

    expect(router.replace).toHaveBeenCalledWith("/en");
  });

  it("sends the user to the start page from a Spanish page", () => {
    setParams({ locale: "es" });

    renderRequireCountry();

    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("falls back to the default language without a locale param", () => {
    renderRequireCountry();

    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it.each([
    ["/en/territorial-analysis/upload-data", "/territorial-analysis/upload-data"],
    ["/polygons-validation", "/polygons-validation"],
  ])("asks for the country, resuming %s, along with the redirect", (pathname, path) => {
    const setCountryPrompt = vi.fn();
    setPathname(pathname);

    renderRequireCountry({ setCountryPrompt });

    expect(setCountryPrompt).toHaveBeenCalledExactlyOnceWith({ type: "navigate", path });
    expect(router.replace).toHaveBeenCalled();
  });

  it("neither redirects nor asks before the stored country is read", () => {
    const setCountryPrompt = vi.fn();

    renderRequireCountry({ countryHydrated: false, setCountryPrompt });

    expect(setCountryPrompt).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("neither redirects nor asks with a country", () => {
    const setCountryPrompt = vi.fn();

    renderRequireCountry({ selectedCountry: "CO", setCountryPrompt });

    expect(setCountryPrompt).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("NavigateHomepageWhenEmptyData", () => {
  const renderRedirect = () =>
    render(
      <DataContext.Provider value={makeDataContext({ farmsData: null })}>
        <NavigateHomepageWhenEmptyData />
      </DataContext.Provider>
    );

  it("sends the user to the English start page from an English page", () => {
    setParams({ locale: "en" });

    renderRedirect();

    expect(router.push).toHaveBeenCalledWith("/en");
  });

  it("sends the user to the start page from a Spanish page", () => {
    setParams({ locale: "es" });

    renderRedirect();

    expect(router.push).toHaveBeenCalledWith("/");
  });
});
