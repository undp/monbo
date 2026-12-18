import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { makeDataContext } from "@/test/renderWithData";
import { router, setParams } from "@/test/navigation";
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

  it("asks for the country explanation along with the redirect", () => {
    const setCountryPromptOpen = vi.fn();

    renderRequireCountry({ setCountryPromptOpen });

    expect(setCountryPromptOpen).toHaveBeenCalledWith(true);
    expect(router.replace).toHaveBeenCalled();
  });

  it("neither redirects nor asks before the stored country is read", () => {
    const setCountryPromptOpen = vi.fn();

    renderRequireCountry({ countryHydrated: false, setCountryPromptOpen });

    expect(setCountryPromptOpen).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("neither redirects nor asks with a country", () => {
    const setCountryPromptOpen = vi.fn();

    renderRequireCountry({ selectedCountry: "CO", setCountryPromptOpen });

    expect(setCountryPromptOpen).not.toHaveBeenCalled();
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
