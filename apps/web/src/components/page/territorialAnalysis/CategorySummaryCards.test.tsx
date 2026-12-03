import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { DataContext } from "@/context/DataContext";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { SENTINEL_RGB, themeWithResultColor } from "@/test/resultTheme";
import { makeDataContext } from "@/test/renderWithData";
import { CategorySummaryCards } from "./CategorySummaryCards";

const frontier = makeFrontierCategory();

describe("CategorySummaryCards", () => {
  it("summarises each category from all its layers", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider
          value={makeDataContext({
            farmsData: ["A", "B", "C"].map((id) => makeFarm({ id })),
            territorialAnalysisParams: {
              polygonsSubset: "all",
              excludedFarms: [],
              countryAlerts: [],
              selectedMaps: [
                makeMap({ id: 1 }),
                makeMap({ id: 2 }),
                makeMap({ id: 5, categoryId: frontier.id }),
              ],
            },
            territorialAnalysisResults: [
              makeMapResults(1, { A: 0, B: 0, C: 0 }),
              makeMapResults(2, { A: 0, B: 0.3, C: null }),
              makeMapResults(5, { A: 1, B: 0.82, C: 0.96 }),
            ],
            availableCategories: [makeCategory({ thresholdPercentage: 2 }), frontier],
          })}
        >
          <CategorySummaryCards />
        </DataContext.Provider>
      </I18nextProvider>
    );

    const deforestation = screen.getByRole("listitem", { name: "Deforestación" });
    expect(within(deforestation).getByText("2 capas")).toBeTruthy();
    expect(within(deforestation).getByText("1 de 3")).toBeTruthy();
    expect(within(deforestation).getByText("Libre de deforestación")).toBeTruthy();
    expect(within(deforestation).getByText("1 con observaciones")).toBeTruthy();
    const noData = within(deforestation).getByRole("button", { name: "1 sin dato" });
    fireEvent.mouseOver(noData);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toContain(
      "Una finca queda sin dato en esta categoría cuando ninguna de sus capas la marca y al menos una no tiene resultado para ella."
    );
    expect(tooltip.textContent).toContain("Fincas: C");

    // 18 % of B is outside the frontier: it has findings in that category.
    const frontierCard = screen.getByRole("listitem", { name: "Frontera agrícola" });
    expect(within(frontierCard).getByText("1 capa")).toBeTruthy();
    expect(within(frontierCard).getByText("2 de 3")).toBeTruthy();
    expect(within(frontierCard).getByText("1 con observaciones")).toBeTruthy();
    expect(within(frontierCard).getByText("0 sin dato")).toBeTruthy();
    expect(within(frontierCard).queryByRole("button")).toBeNull();
  });

  it("lists at most 10 farms without data in the tooltip", async () => {
    const i18n = await createTestI18n("es");
    const ids = Array.from({ length: 12 }, (_, i) => `F${String(i + 1).padStart(2, "0")}`);
    ids[0] = "O'Higgins & Co";
    render(
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider
          value={makeDataContext({
            farmsData: ids.map((id) => makeFarm({ id })),
            territorialAnalysisParams: {
              polygonsSubset: "all",
              excludedFarms: [],
              countryAlerts: [],
              selectedMaps: [makeMap({ id: 1 })],
            },
            territorialAnalysisResults: [
              makeMapResults(1, Object.fromEntries(ids.map((id) => [id, null]))),
            ],
            availableCategories: [makeCategory({ thresholdPercentage: 2 })],
          })}
        >
          <CategorySummaryCards />
        </DataContext.Provider>
      </I18nextProvider>
    );

    fireEvent.mouseOver(screen.getByRole("button", { name: "12 sin dato" }));
    const text = (await screen.findByRole("tooltip")).textContent!;
    expect(text).toContain(`Fincas: ${ids.slice(0, 10).join(", ")}`);
    expect(text).not.toContain("F11");
    expect(text).toContain("y 2 más");
  });

  it("paints the meter's flagged and no-data segments with the theme's result colors", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider
          theme={themeWithResultColor("meterFlagged")}
        >
          <DataContext.Provider
            value={makeDataContext({
              farmsData: [makeFarm({ id: "A" })],
              territorialAnalysisParams: {
                polygonsSubset: "all",
                excludedFarms: [],
                countryAlerts: [],
                selectedMaps: [makeMap({ id: 1 })],
              },
              territorialAnalysisResults: [makeMapResults(1, { A: 0.5 })],
              availableCategories: [makeCategory({ thresholdPercentage: 2 })],
            })}
          >
            <CategorySummaryCards />
          </DataContext.Provider>
        </ThemeProvider>
      </I18nextProvider>
    );

    const segment = (resultClass: string) =>
      getComputedStyle(
        document.querySelector(`[data-result-class="${resultClass}"]`)!
      ).backgroundColor;
    expect(segment("flagged")).toBe(SENTINEL_RGB);
    expect(segment("unknown")).toBe("rgb(199, 211, 223)");
  });
});
