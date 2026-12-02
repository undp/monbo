import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeRuntimeConfig,
} from "@/test/factories";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { LayerResultsTable } from "./LayerResultsTable";

beforeEach(() => {
  // The global threshold differs from the categories': the cells must not use it.
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 50,
    overlapThresholdPercentage: 1,
  }));
});

const deforestation = makeCategory({ thresholdPercentage: 2 });
const frontier = makeFrontierCategory();
const gfw = makeMap({ id: 1, alias: "GFW" });
const tmf = makeMap({ id: 2, alias: "TMF" });
const upra = makeMap({ id: 5, alias: "UPRA", categoryId: frontier.id });

const renderTable = async (
  context: Partial<DataContextValue>,
  locale: TestLocale = "es"
) => {
  const i18n = await createTestI18n(locale);
  return render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={makeDataContext(context)}>
        <LayerResultsTable />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

describe("LayerResultsTable", () => {
  it("labels and counts the farms with the layer's category", async () => {
    await renderTable({
      farmsData: ["F01", "F02", "F03", "F04", "F05"].map((id) => makeFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0, F02: 0.005, F03: 0.02, F04: 0.05, F05: null }),
      ],
      availableCategories: [deforestation],
    });

    // 0.005 and 0.02 are at or below the category's threshold: ok, without a %.
    expect(screen.getAllByText("Libre de deforestación")).toHaveLength(3);
    expect(screen.getAllByText("5% · Con deforestación")).toHaveLength(1);
    expect(screen.getAllByText("Sin dato")).toHaveLength(1);
    // The footer counter agrees with the cells.
    expect(screen.getByText("3")).toBeTruthy();
    const footer = screen.getAllByRole("rowgroup").find((group) => group.tagName === "TFOOT")!;
    expect(within(footer).getByText("Total sin observaciones")).toBeTruthy();
  });

  it("groups the layer columns under their category", async () => {
    await renderTable({
      farmsData: [makeFarm({ id: "F01" })],
      territorialAnalysisParams: {
        polygonsSubset: "all",
        excludedFarms: [],
        countryAlerts: [],
        selectedMaps: [gfw, tmf, upra],
      },
      territorialAnalysisResults: [
        makeMapResults(5, { F01: 1 }),
        makeMapResults(1, { F01: 0 }),
        makeMapResults(2, { F01: 0 }),
      ],
      availableCategories: [deforestation, frontier],
    });

    const [groupRow, headerRow] = screen.getAllByRole("row");
    const groupCells = within(groupRow).getAllByRole("columnheader");
    expect(groupCells.map((cell) => cell.textContent)).toEqual([
      "Cómo leer cada capa",
      "Deforestación",
      "Frontera agrícola",
    ]);
    expect(groupCells.map((cell) => cell.getAttribute("colspan"))).toEqual([
      "2",
      "2",
      "1",
    ]);
    const howToRead = within(groupCells[0]).getByRole("link", { name: "Cómo leer cada capa" });
    expect(howToRead.getAttribute("href")).toBe("/documentation#layers");
    expect(howToRead.getAttribute("target")).toBe("_blank");
    // Layer columns follow the categories' order, then the layer ids.
    expect(
      within(headerRow)
        .getAllByRole("columnheader")
        .slice(2)
        .map((cell) => cell.textContent)
    ).toEqual(["GFW", "TMF", "UPRA"]);
  });

  it("shows the finding of a required category", async () => {
    await renderTable({
      farmsData: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(5, { F01: 0.82, F02: 0.96 })],
      availableCategories: [frontier],
    });

    expect(screen.getByText("18% · Fuera de la frontera agrícola")).toBeTruthy();
    expect(screen.getByText("Dentro de la frontera agrícola")).toBeTruthy();
  });

  it("reads a layer whose category is missing as no data", async () => {
    await renderTable({
      farmsData: [makeFarm({ id: "F01" })],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(5, { F01: 0 })],
      availableCategories: [deforestation],
    });

    expect(screen.getByText("Sin categoría")).toBeTruthy();
    // The cell and the footer counter both say "Sin dato".
    expect(screen.getAllByText("Sin dato")).toHaveLength(2);
    expect(screen.queryByText("Dentro de la frontera agrícola")).toBeNull();
  });

  it("uses the category's English texts", async () => {
    await renderTable(
      {
        farmsData: [makeFarm({ id: "F01" })],
        territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
        territorialAnalysisResults: [makeMapResults(5, { F01: 0.82 })],
        availableCategories: [frontier],
      },
      "en"
    );

    expect(screen.getByText("Agricultural frontier")).toBeTruthy();
    expect(screen.getByText("18% · Outside the agricultural frontier")).toBeTruthy();
  });

  it("shows only the ID and the producer before the layers", async () => {
    const context = {
      farmsData: [makeFarm({ id: "F01" })],
      territorialAnalysisParams: { polygonsSubset: "all" as const, selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0 })],
      availableCategories: [deforestation],
    };
    const headers = () =>
      within(screen.getAllByRole("row")[1])
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent);

    await renderTable(context);
    expect(headers()).toEqual(["ID", "Productor", "GFW"]);
    // The group row spans the farm columns shown
    expect(
      within(screen.getAllByRole("row")[0])
        .getAllByRole("columnheader")[0]
        .getAttribute("colspan")
    ).toBe("2");
  });

  it("marks an ok result with a check, and a finding without one", async () => {
    await renderTable({
      farmsData: ["F01", "F02"].map((id) => makeFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0, F02: 0.05 })],
      availableCategories: [deforestation],
    });

    const ok = screen.getByText("Libre de deforestación").closest(".MuiChip-root")!;
    const flagged = screen.getByText("5% · Con deforestación").closest(".MuiChip-root")!;
    expect(ok.querySelector("svg")).not.toBeNull();
    expect(flagged.querySelector("svg")).toBeNull();
  });

  it("reads a farm smaller than the layer's pixel as not assessable", async () => {
    await renderTable({
      farmsData: [
        makeFarm({ id: "F01", polygon: { ...makeFarm().polygon, area: 40 } }),
        makeFarm({ id: "F02" }),
      ],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0, F02: 0 })],
      availableCategories: [deforestation],
    });

    expect(screen.getAllByText("No evaluable a 30 m")).toHaveLength(1);
    expect(screen.getAllByText("Libre de deforestación")).toHaveLength(1);

    // It is without data for the filter, with its cell naming the reason.
    fireEvent.click(screen.getByRole("button", { name: "Filtrar GFW" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Libre de deforestación (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    await waitFor(() => expect(screen.queryByText("(Seleccionar todo)")).toBeNull());
    expect(screen.getAllByText("No evaluable a 30 m")).toHaveLength(1);
    expect(screen.queryByText("Libre de deforestación")).toBeNull();
  });

  it("keeps the category's label for a farm of at least one pixel", async () => {
    const fine = makeMap({ id: 1, alias: "GFW", pixelSize: 10 });
    await renderTable({
      farmsData: [makeFarm({ id: "F01", polygon: { ...makeFarm().polygon, area: 400 } })],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [fine], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0 })],
      availableCategories: [deforestation],
    });

    expect(screen.getAllByText("Libre de deforestación")).toHaveLength(1);
    expect(screen.queryByText(/No evaluable/)).toBeNull();
  });

  describe("column filters", () => {
    const fiveFarms = {
      farmsData: ["F01", "F02", "F03", "F04", "F05"].map((id) => makeFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all" as const, selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0, F02: 0.005, F03: 0.02, F04: 0.05, F05: null }),
      ],
      availableCategories: [deforestation],
    };
    const bodyIds = () =>
      screen
        .getAllByRole("row")
        .slice(2)
        .map((row) => within(row).getAllByRole("cell")[0].textContent);
    const menuClosed = () =>
      waitFor(() => expect(screen.queryByText("(Seleccionar todo)")).toBeNull());

    it("filters a layer by result class and hides the footer counters", async () => {
      await renderTable(fiveFarms);

      fireEvent.click(screen.getByRole("button", { name: "Filtrar GFW" }));
      const listed = screen
        .getAllByRole("checkbox")
        .slice(1)
        .map((box) => box.closest("label")!.textContent);
      expect(listed).toEqual([
        "Libre de deforestación (3)",
        "Con deforestación (1)",
        "Sin dato (1)",
      ]);
      fireEvent.click(screen.getByRole("checkbox", { name: "Libre de deforestación (3)" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Sin dato (1)" }));
      fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
      await menuClosed();

      expect(bodyIds()).toEqual(["F04"]);
      expect(screen.getByRole("button", { name: "Filtrar GFW (filtro aplicado)" })).toBeTruthy();
      expect(screen.queryByText("3")).toBeNull();
      expect(screen.queryByText("Total sin observaciones")).toBeNull();
    });

    it("filters the ID and the producer, and a layer without category by no data", async () => {
      await renderTable({
        farmsData: [makeFarm({ id: "F01" })],
        territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
        territorialAnalysisResults: [makeMapResults(5, { F01: 0 })],
        availableCategories: [deforestation],
      });

      expect(screen.getByRole("button", { name: "Filtrar ID" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Filtrar Productor" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Filtrar UPRA" }));
      expect(
        screen
          .getAllByRole("checkbox")
          .slice(1)
          .map((box) => box.closest("label")!.textContent)
      ).toEqual(["Sin dato (1)"]);
    });

    it("sorts a layer by its finding", async () => {
      await renderTable({
        ...fiveFarms,
        farmsData: fiveFarms.farmsData.slice(0, 4),
      });

      fireEvent.click(screen.getByRole("button", { name: "GFW" }));
      fireEvent.click(screen.getByRole("button", { name: "GFW" }));
      expect(bodyIds()[0]).toBe("F04");
    });

    it("keeps the pill's minimum width", async () => {
      await renderTable(fiveFarms);

      const ok = screen.getAllByText("Libre de deforestación")[0].closest(".MuiChip-root")!;
      expect(getComputedStyle(ok).minWidth).toBe("55px");
    });
  });
});
