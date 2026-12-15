import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DataContext } from "@/context/DataContext";
import { makeDataContext } from "@/test/renderWithData";
import { router, setParams } from "@/test/navigation";
import { NavigateHomepageWhenEmptyData } from "./NavigateHomepageWhenEmptyData";
import { RequireCountry } from "./RequireCountry";

const renderRequireCountry = () =>
  render(
    <DataContext.Provider value={makeDataContext({ countryHydrated: true })}>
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
