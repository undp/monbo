import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { makeCategory, makeFarm, makeMap, makeMapResults } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router, setPathname } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { LayerResultsTable } from "./LayerResultsTable";
import { ResultsMapSelector } from "./ResultsMapSelector";

const deforestation = makeCategory({ thresholdPercentage: 2 });
const gfw = makeMap({ id: 1, alias: "GFW" });
const tmf = makeMap({ id: 2, alias: "TMF" });

const context: Partial<DataContextValue> = {
  farmsData: ["F01", "F02", "F03", "F04"].map((id) => makeFarm({ id })),
  territorialAnalysisParams: {
    polygonsSubset: "all",
    selectedMaps: [gfw, tmf],
    excludedFarms: [],
    countryAlerts: [],
  },
  territorialAnalysisResults: [
    makeMapResults(1, { F01: 0, F02: 0.005, F03: 0.05, F04: null }),
    makeMapResults(2, { F01: 0.05, F02: 0.05, F03: 0.05, F04: 0.05 }),
  ],
  availableCategories: [deforestation],
};

const renderWith = async (children: React.ReactNode) => {
  const i18n = await createTestI18n("es");
  return render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={makeDataContext(context)}>
        {children}
      </DataContext.Provider>
    </I18nextProvider>
  );
};

describe("ResultsMapSelector", () => {
  it("shows the closed selector's layer with its counters by result class", async () => {
    await renderWith(<ResultsMapSelector />);
    const selector = screen.getByRole("combobox");
    expect(within(selector).getByText("GFW")).toBeTruthy();
    expect(within(selector).getByLabelText("Libre de deforestación: 2")).toBeTruthy();
    expect(within(selector).getByLabelText("Con deforestación: 1")).toBeTruthy();
    expect(within(selector).getByText("1 sin dato")).toBeTruthy();
  });

  it("shows each option with its own layer's counters, the table's footer ones", async () => {
    await renderWith(
      <>
        <ResultsMapSelector />
        <LayerResultsTable />
      </>
    );
    fireEvent.mouseDown(screen.getByRole("combobox"));
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    const tmfOption = options.find((option) => within(option).queryByText("TMF"))!;
    expect(within(tmfOption).getByLabelText("Libre de deforestación: 0")).toBeTruthy();
    expect(within(tmfOption).getByLabelText("Con deforestación: 4")).toBeTruthy();
    expect(within(tmfOption).queryByText(/sin dato/)).toBeNull();
    const gfwOption = options.find((option) => within(option).queryByText("GFW"))!;
    expect(within(gfwOption).getByLabelText("Libre de deforestación: 2")).toBeTruthy();

    const footer = document.querySelector("tfoot") as HTMLElement;
    expect(within(footer).getByLabelText("Libre de deforestación: 0")).toBeTruthy();
    expect(within(footer).getByLabelText("Libre de deforestación: 2")).toBeTruthy();
  });

  describe("choosing a layer", () => {
    afterEach(() => vi.restoreAllMocks());

    it("updates the address bar in place, without the router", async () => {
      setPathname("/territorial-analysis");
      const replaceState = vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
      await renderWith(<ResultsMapSelector />);

      fireEvent.mouseDown(screen.getByRole("combobox"));
      const options = within(screen.getByRole("listbox")).getAllByRole("option");
      fireEvent.click(options.find((option) => within(option).queryByText("TMF"))!);

      expect(replaceState).toHaveBeenCalledWith(null, "", "/territorial-analysis?selectedMap=2");
      expect(router.replace).not.toHaveBeenCalled();
    });
  });
});
