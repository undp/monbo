import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  makePolygonFarm,
  makeRuntimeConfig,
} from "@/test/factories";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { setSearchParams } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { stubViewportWidth } from "@/test/viewport";
import type { ResultComments } from "@/utils/resultComments";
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

/** The context with the comments in real state, as the provider keeps them. */
const WithComments: React.FC<{
  context: Partial<DataContextValue>;
  initial: ResultComments;
}> = ({ context, initial }) => {
  const [resultComments, setResultComments] = useState(initial);
  return (
    <DataContext.Provider
      value={makeDataContext({ ...context, resultComments, setResultComments })}
    >
      <LayerResultsTable />
    </DataContext.Provider>
  );
};

describe("LayerResultsTable", () => {
  it("labels and counts the farms with the layer's category", async () => {
    await renderTable({
      farmsData: ["F01", "F02", "F03", "F04", "F05"].map((id) => makePolygonFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0, F02: 0.005, F03: 0.02, F04: 0.05, F05: null }),
      ],
      availableCategories: [deforestation],
    });

    // 0.005 and 0.02 are at or below the category's threshold: ok, without a %.
    expect(screen.getAllByText("Libre de deforestación")).toHaveLength(3);
    expect(screen.getAllByText("5% del área · Con deforestación")).toHaveLength(1);
    expect(screen.getAllByText("Sin dato")).toHaveLength(1);
    // The footer counters agree with the cells, and the three add up to the farms.
    const footer = screen.getAllByRole("rowgroup").find((group) => group.tagName === "TFOOT")!;
    expect(within(footer).getByText("Total")).toBeTruthy();
    expect(within(footer).getByLabelText("Libre de deforestación: 3")).toBeTruthy();
    expect(within(footer).getByLabelText("Con deforestación: 1")).toBeTruthy();
    expect(within(footer).getByText("1 sin dato")).toBeTruthy();
  });

  it("heads a layer's column with its alias and coverage years", async () => {
    const dated = makeMap({
      id: 1,
      alias: "GFW",
      periodStart: "2021-01-01",
      periodEnd: "2023-12-31",
    });
    await renderTable({
      farmsData: [makeFarm({ id: "F01" })],
      territorialAnalysisParams: {
        polygonsSubset: "all",
        excludedFarms: [],
        countryAlerts: [],
        selectedMaps: [dated],
      },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0 })],
      availableCategories: [deforestation],
    });

    const [, headerRow] = screen.getAllByRole("row");
    expect(
      within(headerRow)
        .getAllByRole("columnheader")
        .slice(3)
        .map((cell) => cell.textContent)
    ).toEqual(["GFW 2021–2023"]);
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
      "3",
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
        .slice(3)
        .map((cell) => cell.textContent)
    ).toEqual(["GFW", "TMF", "UPRA"]);
  });

  it("shows the share inside a required category's layer", async () => {
    await renderTable({
      farmsData: [makePolygonFarm({ id: "F01" }), makePolygonFarm({ id: "F02" })],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(5, { F01: 0.82, F02: 0.96 })],
      availableCategories: [frontier],
    });

    expect(screen.getByText("82% dentro · Fuera de la frontera agrícola")).toBeTruthy();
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
        farmsData: [makePolygonFarm({ id: "F01" })],
        territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
        territorialAnalysisResults: [makeMapResults(5, { F01: 0.82 })],
        availableCategories: [frontier],
      },
      "en"
    );

    expect(screen.getByText("Agricultural frontier")).toBeTruthy();
    expect(screen.getByText("82% inside · Outside the agricultural frontier")).toBeTruthy();
  });

  it("shows the ID, the producer and the comment before the layers", async () => {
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
    expect(headers()).toEqual(["ID", "Productor", "Justificación", "GFW"]);
    // The group row spans the farm columns shown
    expect(
      within(screen.getAllByRole("row")[0])
        .getAllByRole("columnheader")[0]
        .getAttribute("colspan")
    ).toBe("3");
  });

  it("reads a flagged point with its label alone and a polygon with its share", async () => {
    await renderTable({
      farmsData: [makeFarm({ id: "F01" }), makePolygonFarm({ id: "F02" })],
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [upra], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(5, { F01: 0.0004, F02: 0.82 })],
      availableCategories: [frontier],
    });

    expect(screen.getAllByText("Fuera de la frontera agrícola")).toHaveLength(1);
    expect(screen.getByText("82% dentro · Fuera de la frontera agrícola")).toBeTruthy();
    expect(screen.queryByText(/< 0,1/)).toBeNull();
  });

  it("marks an ok result with a check, and a finding without one", async () => {
    await renderTable({
      farmsData: ["F01", "F02"].map((id) => makePolygonFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0, F02: 0.05 })],
      availableCategories: [deforestation],
    });

    const ok = screen.getByText("Libre de deforestación").closest(".MuiChip-root")!;
    const flagged = screen.getByText("5% del área · Con deforestación").closest(".MuiChip-root")!;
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
      expect(screen.queryByText("Total")).toBeNull();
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

  describe("comments", () => {
    const COMMENT = "Renovación del cafetal en 2022.";
    const context = {
      farmsData: ["F01", "F02", "F03"].map((id) => makeFarm({ id })),
      territorialAnalysisParams: { polygonsSubset: "all" as const, selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      territorialAnalysisResults: [makeMapResults(1, { F01: 0, F02: 0, F03: 0 })],
      availableCategories: [deforestation],
    };
    const renderWithComments = async (initial: ResultComments = {}) => {
      const i18n = await createTestI18n("es");
      return render(
        <I18nextProvider i18n={i18n}>
          <WithComments context={context} initial={initial} />
        </I18nextProvider>
      );
    };
    const bodyIds = () =>
      screen
        .getAllByRole("row")
        .slice(2)
        .map((row) => within(row).getAllByRole("cell")[0].textContent);
    const field = () => screen.getByRole("textbox", { name: "Justificación" });

    it("adds a comment through the modal and shows an icon, not the text", async () => {
      await renderWithComments();
      expect(screen.getAllByRole("button", { name: /^Agregar justificación al polígono/ })).toHaveLength(3);

      fireEvent.click(screen.getAllByRole("button", { name: /^Agregar justificación al polígono/ })[1]);
      expect(screen.getByText("Justificación · Polígono F02")).toBeTruthy();
      expect(screen.getByText("Deforestación: Libre de deforestación")).toBeTruthy();
      fireEvent.change(field(), { target: { value: `  ${COMMENT}  ` } });
      fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

      await waitFor(() => expect(screen.queryByText("Guardar")).toBeNull());
      expect(screen.getAllByRole("button", { name: /^Agregar justificación al polígono/ })).toHaveLength(2);
      expect(screen.getByRole("button", { name: "Editar justificación del polígono F02" })).toBeTruthy();
      expect(screen.queryByText(COMMENT)).toBeNull();
    });

    it("names each row's buttons after its polygon", async () => {
      await renderWithComments({ F02: COMMENT });

      const named = (name: string) => screen.queryByRole("button", { name });
      expect(named("Agregar justificación al polígono F01")).toBeTruthy();
      expect(named("Agregar justificación al polígono F03")).toBeTruthy();
      expect(named("Editar justificación del polígono F02")).toBeTruthy();
      expect(named("Agregar justificación al polígono F02")).toBeNull();
    });

    it("shows no comment for a polygon whose ID is an inherited property name", async () => {
      const farmsData = ["constructor", "toString"].map((id) => makeFarm({ id }));
      const i18n = await createTestI18n("es");
      render(
        <I18nextProvider i18n={i18n}>
          <WithComments
            context={{
              ...context,
              farmsData,
              territorialAnalysisResults: [
                makeMapResults(1, { constructor: 0, toString: 0 }),
              ],
            }}
            initial={{}}
          />
        </I18nextProvider>
      );

      expect(
        screen.getAllByRole("button", { name: /^Agregar justificación al polígono/ })
      ).toHaveLength(2);
      expect(screen.queryByRole("button", { name: /^Editar justificación/ })).toBeNull();
    });

    it("reads the comment in a tooltip on hover and on focus", async () => {
      await renderWithComments({ F02: COMMENT });

      const icon = screen.getByRole("button", { name: "Editar justificación del polígono F02" });
      fireEvent.mouseOver(icon);
      expect((await screen.findByRole("tooltip")).textContent).toBe(COMMENT);
      fireEvent.mouseLeave(icon);
      await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

      // Tab: MUI shows a tooltip on keyboard focus only.
      fireEvent.keyDown(document.body, { key: "Tab" });
      act(() => icon.focus());
      expect((await screen.findByRole("tooltip")).textContent).toBe(COMMENT);
    });

    it("edits a comment from its icon and deletes it", async () => {
      await renderWithComments({ F02: COMMENT });

      fireEvent.click(screen.getByRole("button", { name: "Editar justificación del polígono F02" }));
      expect((field() as HTMLTextAreaElement).value).toBe(COMMENT);
      expect(screen.getByText("31 / 500")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Eliminar justificación" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getAllByRole("button", { name: /^Agregar justificación al polígono/ })).toHaveLength(3);
      expect(screen.queryByRole("button", { name: "Editar justificación del polígono F02" })).toBeNull();
    });

    it("filters by comment, counting each side, and hides the footer", async () => {
      await renderWithComments({ F02: COMMENT });
      expect(screen.getByText("Total")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Filtrar Justificación" }));
      const listed = screen
        .getAllByRole("checkbox")
        .slice(1)
        .map((box) => box.closest("label")!.textContent);
      expect(listed).toEqual(["Con justificación (1)", "Sin justificación (2)"]);
      fireEvent.click(screen.getByRole("checkbox", { name: "Con justificación (1)" }));
      fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
      await waitFor(() => expect(screen.queryByText("(Seleccionar todo)")).toBeNull());

      expect(bodyIds()).toEqual(["F01", "F03"]);
      expect(screen.queryByText("Total")).toBeNull();
    });

    it("does not sort by comment", async () => {
      await renderWithComments();

      expect(screen.queryByRole("button", { name: "Justificación" })).toBeNull();
      expect(screen.getByRole("button", { name: "Filtrar Justificación" })).toBeTruthy();
    });
  });

  describe("on a phone", () => {
    const phoneContext: Partial<DataContextValue> = {
      farmsData: [
        makePolygonFarm({ id: "F01", producer: "Ana" }),
        makePolygonFarm({ id: "F02", producer: "Beto" }),
        makePolygonFarm({ id: "F03", producer: "Cata" }),
        makePolygonFarm({ id: "F04", producer: "Dani" }),
      ],
      territorialAnalysisParams: {
        polygonsSubset: "all",
        selectedMaps: [gfw, tmf],
        excludedFarms: [],
        countryAlerts: [],
      },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0, F02: 0.05, F03: 0.05, F04: null }),
        makeMapResults(2, { F01: 0.05, F02: 0, F03: 0, F04: 0 }),
      ],
      availableCategories: [deforestation],
    };
    const cardIds = () =>
      within(screen.getByRole("list", { name: "Resultado por polígono y capa" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent!.slice(0, 3));

    it("lists a card per farm with each layer's result, and no table", async () => {
      stubViewportWidth(375);
      await renderTable(phoneContext);

      expect(screen.queryByRole("table")).toBeNull();
      expect(cardIds()).toEqual(["F01", "F02", "F03", "F04"]);
      const card = screen.getAllByRole("listitem")[1];
      expect(within(card).getByText("Beto")).toBeTruthy();
      expect(within(card).getByText("GFW")).toBeTruthy();
      expect(within(card).getByText("TMF")).toBeTruthy();
      expect(within(card).getByText("5% del área · Con deforestación")).toBeTruthy();
    });

    it("lists only the farms flagged by the chosen layer, counting them in the chip", async () => {
      stubViewportWidth(375);
      await renderTable(phoneContext);
      expect(screen.getByRole("button", { name: "Todas (4)" }).getAttribute("aria-pressed")).toBe(
        "true"
      );

      fireEvent.click(screen.getByRole("button", { name: "Con deforestación (2)" }));

      expect(cardIds()).toEqual(["F02", "F03"]);
      expect(screen.getByRole("button", { name: "Con deforestación (2)" }).getAttribute("aria-pressed")).toBe(
        "true"
      );

      fireEvent.click(screen.getByRole("button", { name: "Sin dato (1)" }));
      expect(cardIds()).toEqual(["F04"]);

      fireEvent.click(screen.getByRole("button", { name: "Todas (4)" }));
      expect(cardIds()).toHaveLength(4);
    });

    it("filters by the layer chosen in the map's selector", async () => {
      stubViewportWidth(375);
      setSearchParams({ selectedMap: "2" });
      await renderTable(phoneContext);

      fireEvent.click(screen.getByRole("button", { name: "Con deforestación (1)" }));

      expect(cardIds()).toEqual(["F01"]);
    });

    it("sums each layer's counts in a summary above the cards", async () => {
      stubViewportWidth(375);
      await renderTable(phoneContext);

      const summary = screen.getByText("Total").parentElement!;
      expect(within(summary).getByText("GFW")).toBeTruthy();
      expect(within(summary).getByText("TMF")).toBeTruthy();
      expect(within(summary).getByLabelText("Libre de deforestación: 1")).toBeTruthy();
      expect(within(summary).getByLabelText("Con deforestación: 2")).toBeTruthy();
      expect(within(summary).getByText("1 sin dato")).toBeTruthy();
      expect(within(summary).getByLabelText("Libre de deforestación: 3")).toBeTruthy();
    });

    it("hides the summary and the chips while a search narrows the list", async () => {
      stubViewportWidth(375);
      setSearchParams({ search: "Beto" });
      await renderTable(phoneContext);

      expect(screen.queryByText("Total")).toBeNull();
      expect(screen.queryByRole("group", { name: "Filtrar por resultado" })).toBeNull();
      expect(cardIds()).toEqual(["F02"]);
    });

    it("opens the justification from a card", async () => {
      stubViewportWidth(375);
      await renderTable(phoneContext);

      fireEvent.click(
        screen.getByRole("button", { name: "Agregar justificación al polígono F03" })
      );

      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("keeps the table, without chips, from 600 px up", async () => {
      stubViewportWidth(1440);
      await renderTable(phoneContext);

      expect(screen.getByRole("table")).toBeTruthy();
      expect(screen.queryByRole("group", { name: "Filtrar por resultado" })).toBeNull();
    });
  });
});
