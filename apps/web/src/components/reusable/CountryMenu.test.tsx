import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DataContext } from "@/context/DataContext";
import { createTestI18n } from "@/test/i18n";
import { setPathname } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { CountryMenu } from "./CountryMenu";

const renderMenu = async (selectedCountry: string | null, parentColor?: string) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider
        value={makeDataContext({
          selectedCountry,
          availableCountries: ["CO", "CR", "EC"],
          availableCountriesLoaded: true,
        })}
      >
        <div style={{ color: parentColor }}>
          <CountryMenu />
        </div>
      </DataContext.Provider>
    </I18nextProvider>
  );
};

const menuButton = () => screen.queryByRole("button", { name: "País del análisis" });

describe("CountryMenu", () => {
  it("shows the selected country on a module page", async () => {
    setPathname("/polygons-validation");
    await renderMenu("CO");

    expect(menuButton()?.textContent).toContain("Colombia");
  });

  it.each(["/", "/en"])("shows the selected country on the start page (%s)", async (pathname) => {
    setPathname(pathname);
    await renderMenu("CO");

    expect(menuButton()?.textContent).toContain("Colombia");
  });

  it("takes the colour of the header it sits in", async () => {
    setPathname("/polygons-validation");
    await renderMenu("CO", "rgb(255, 255, 255)");

    expect(getComputedStyle(menuButton() as HTMLElement).color).toBe("rgb(255, 255, 255)");
  });

  it("is hidden without a country", async () => {
    setPathname("/documentation");
    await renderMenu(null);

    expect(menuButton()).toBeNull();
  });
});
