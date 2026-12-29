import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { ThemeProvider } from "@mui/material/styles";
import theme from "@/config/theme";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext } from "@/context/DataContext";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeRuntimeConfig,
} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { setSearchParams } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { SENTINEL_RGB, themeWithResultColor } from "@/test/resultTheme";
import { stubViewportWidth } from "@/test/viewport";
import { APP_HEADER_HEIGHT } from "@/components/page/flow/flowLayoutSizes";
import { MapView } from "./MapView";

// Leaflet doesn't run in jsdom; the groups and their counts are what's under test.
const mapProps = vi.hoisted(() => ({
  current: null as null | {
    layerOpacity: number;
    onBackgroundClick: () => void;
  },
}));
vi.mock("./SelectedPolygonsMap", () => ({
  SelectedPolygonsMap: (props: NonNullable<typeof mapProps.current>) => {
    mapProps.current = props;
    return null;
  },
}));

const farms = ["F01", "F02", "F03", "F04", "F05"].map((id) =>
  makeFarm({ id, producer: "Ana" })
);

const context = makeDataContext({
  farmsData: farms,
  territorialAnalysisParams: {
    polygonsSubset: "all",
    excludedFarms: [],
    countryAlerts: [],
    selectedMaps: [
      makeMap({ id: 1, periodStart: "2021-01-01", periodEnd: "2023-12-31" }),
      makeMap({ id: 2, name: "TMF" }),
      makeMap({ id: 5, name: "UPRA", categoryId: "agricultural_frontier" }),
      makeMap({ id: 9, name: "Gone", categoryId: "gone" }),
    ],
  },
  territorialAnalysisResults: [
    // Layer 1: F05 lies outside the layer's coverage (null).
    makeMapResults(1, { F01: 0, F02: 0.005, F03: 0.02, F04: 0.05, F05: null }),
    // Layer 2: every farm has a result.
    makeMapResults(2, { F01: 0, F02: 0, F03: 0, F04: 0.1, F05: 0 }),
    // Layer 5 (frontier, required, 5%): F02 is 18% outside it.
    makeMapResults(5, { F01: 1, F02: 0.82, F03: 0.96, F04: 1, F05: 1 }),
    // Layer 9: its category is no longer listed.
    makeMapResults(9, { F01: 0, F02: 0, F03: 0, F04: 0, F05: 0 }),
  ],
  // The global threshold (GET /config) is 50: the categories' must win.
  availableCategories: [
    makeCategory({ thresholdPercentage: 2 }),
    makeFrontierCategory(),
  ],
});

const renderMapView = async (appTheme = theme, value = context) => {
  const i18n = await createTestI18n("es");
  // A new element each time: re-rendering the same one would let React skip MapView.
  const ui = () => (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={appTheme}>
        <DataContext.Provider value={value}>
          <MapView />
        </DataContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  );
  const rendered = render(ui());
  return { ...rendered, rerender: () => rendered.rerender(ui()) };
};

const openLegend = () => fireEvent.click(screen.getByRole("button", { name: "Mostrar leyenda" }));

/** The farm ids listed, sorted. */
const listedFarms = (panel: HTMLElement) =>
  within(panel)
    .queryAllByRole("radio")
    .map((row) => row.getAttribute("aria-label")?.match(/^(F\d{2}) Ana:/)?.[1])
    .filter(Boolean)
    .sort();

beforeEach(() => {
  mapProps.current = null;
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 50,
    overlapThresholdPercentage: 1,
  }));
  setSearchParams({ selectedMap: "1" });
});

describe("MapView", () => {
  it("groups the farms with the shared classification, with no-data farms apart", async () => {
    await renderMapView();

    expect(screen.getByRole("button", { name: "Con deforestación (1)" })).toBeTruthy();
    // 0, 0.005 and 0.02 are at or below the 2% threshold.
    fireEvent.click(screen.getByRole("button", { name: "Libre de deforestación (3)" }));
    expect(listedFarms(screen.getByRole("radiogroup", { name: "Polígonos" }))).toEqual([
      "F01",
      "F02",
      "F03",
    ]);

    // A null result is "no data", never deforestation-free.
    fireEvent.click(screen.getByRole("button", { name: "Sin dato (1)" }));
    expect(listedFarms(screen.getByRole("radiogroup", { name: "Polígonos" }))).toEqual(["F05"]);
    // Its chip uses the tab's wording, not "N/D".
    expect(
      within(
        within(screen.getByRole("radiogroup", { name: "Polígonos" })).getByRole("radio", {
          name: /^F05/,
        })
      ).getByText("Sin dato")
    ).toBeTruthy();
  });

  it("searches the crop type", async () => {
    setSearchParams({ selectedMap: "1", search: "cacao" });
    await renderMapView(theme, {
      ...context,
      farmsData: farms.map((farm) =>
        farm.id === "F02" ? { ...farm, cropType: "Cacao" } : farm
      ),
    });

    expect(listedFarms(screen.getByRole("radiogroup", { name: "Polígonos" }))).toEqual(["F02"]);
  });

  it("lists a farm smaller than the layer's pixel with the no-data farms, naming the reason", async () => {
    await renderMapView(
      theme,
      makeDataContext({
        farmsData: [
          makeFarm({ id: "F01", producer: "Ana", polygon: { ...makeFarm().polygon, area: 40 } }),
          makeFarm({ id: "F02", producer: "Ana" }),
        ],
        territorialAnalysisParams: {
          polygonsSubset: "all",
          excludedFarms: [],
          countryAlerts: [],
          selectedMaps: [makeMap({ id: 1 })],
        },
        territorialAnalysisResults: [makeMapResults(1, { F01: 0, F02: 0 })],
        availableCategories: [makeCategory({ thresholdPercentage: 2 })],
      })
    );

    expect(screen.getByRole("button", { name: "Libre de deforestación (1)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sin dato (1)" }));
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });
    expect(listedFarms(list)).toEqual(["F01"]);
    expect(
      within(within(list).getByRole("radio", { name: /^F01/ })).getByText("No evaluable a 30 m")
    ).toBeTruthy();
  });

  it("labels the legend with the layer's coverage period, not its analysis years", async () => {
    await renderMapView();
    openLegend();

    const legend = screen.getByRole("note", { name: "Leyenda de la capa" });
    expect(within(legend).getByText("Período de cobertura: 2021–2023")).toBeTruthy();
    expect(legend.textContent).not.toContain("Línea base");
    expect(legend.textContent).not.toContain("2020");
  });

  it("names and fills the groups with a required layer's category", async () => {
    setSearchParams({ selectedMap: "5" });
    await renderMapView();
    openLegend();

    fireEvent.click(
      screen.getByRole("button", { name: "Fuera de la frontera agrícola (1)" })
    );
    expect(listedFarms(screen.getByRole("radiogroup", { name: "Polígonos" }))).toEqual(["F02"]);
    expect(
      screen.getByRole("button", { name: "Dentro de la frontera agrícola (4)" })
    ).toBeTruthy();
    // The legend names the layer's category.
    expect(screen.getByText("Frontera agrícola")).toBeTruthy();
  });

  it("puts every farm under no data when the layer's category is missing", async () => {
    setSearchParams({ selectedMap: "9" });
    await renderMapView();

    expect(screen.getByRole("button", { name: "Con observaciones (0)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sin observaciones (0)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sin dato (5)" })).toBeTruthy();
  });

  it("hides the no-data tab when every farm has a result", async () => {
    setSearchParams({ selectedMap: "2" });
    await renderMapView();

    expect(within(screen.getByRole("group", { name: "Filtrar por resultado" })).getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Libre de deforestación (4)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Sin dato/ })).toBeNull();
  });

  it("survives switching to a layer without no-data farms from the no-data tab", async () => {
    const { rerender } = await renderMapView();
    fireEvent.click(screen.getByRole("button", { name: "Sin dato (1)" }));

    // The layer travels in ?selectedMap=, so MapView re-renders, not remounts.
    setSearchParams({ selectedMap: "2" });
    rerender();

    expect(within(screen.getByRole("group", { name: "Filtrar por resultado" })).getAllByRole("button")).toHaveLength(2);
    expect(
      screen
        .getByRole("button", { name: "Con deforestación (1)" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("shows the share inside a required layer, largest finding first", async () => {
    setSearchParams({ selectedMap: "5" });
    await renderMapView();
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });

    const rowsOf = () =>
      within(screen.getByRole("radiogroup", { name: "Polígonos" }))
        .getAllByRole("radio")
        .slice(1)
        .map((row) => row.getAttribute("aria-label")?.replace(/\s/g, " "));
    expect(rowsOf()).toEqual(["F02 Ana: 82% dentro"]);

    fireEvent.click(screen.getByRole("button", { name: "Dentro de la frontera agrícola (4)" }));
    expect(rowsOf()).toEqual([
      "F03 Ana: 96% dentro",
      "F01 Ana: 100% dentro",
      "F04 Ana: 100% dentro",
      "F05 Ana: 100% dentro",
    ]);
    expect(
      within(within(list).getByRole("radio", { name: /^F01/ })).getByText("100% dentro")
    ).toBeTruthy();
  });

  it("keeps the bare finding on an avoid layer", async () => {
    await renderMapView();
    const f04 = within(screen.getByRole("radiogroup", { name: "Polígonos" })).getByRole(
      "radio",
      { name: /^F04 Ana: / }
    );
    expect(f04.getAttribute("aria-label")).not.toMatch(/dentro|fuera/);
    expect(within(f04).getByText(/^5\s?%$/)).toBeTruthy();
  });

  it("draws a row's focus ring inside the row, where the scrolling list would cut it", async () => {
    await renderMapView();
    const row = within(screen.getByRole("radiogroup", { name: "Polígonos" })).getAllByRole(
      "radio"
    )[0];

    focusByKeyboard(row);

    const style = getComputedStyle(row);
    expect(style.outline).toContain("3px solid");
    expect(style.outlineOffset).toBe("-3px");
  });

  it("draws the opacity slider's focus ring around its thumb", async () => {
    await renderMapView();
    openLegend();
    const slider = screen.getByRole("slider", { name: /opacidad/i });

    focusByKeyboard(slider);

    const style = getComputedStyle(slider.parentElement as HTMLElement);
    expect(style.outline).toContain("3px solid");
    expect(style.outlineOffset).toBe("2px");
  });

  it("announces each farm's result, and moves the choice with the arrow keys", async () => {
    await renderMapView();
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });

    // The finding is in the row's name, as the pill shows it
    const f04 = within(list).getByRole("radio", { name: /^F04 Ana: / });
    expect(f04.getAttribute("aria-label")).toMatch(/^F04 Ana: 5\s?%$/);

    // One Tab stop: the chosen row ("Todos")
    const rows = within(list).getAllByRole("radio");
    expect(rows.map((row) => row.tabIndex)).toEqual([0, -1]);

    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(rows[1].getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(rows[1]);
    // The Tab stop follows the choice
    expect(rows.map((row) => row.tabIndex)).toEqual([-1, 0]);
    fireEvent.keyDown(list, { key: "ArrowUp" });
    expect(rows[0].getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(rows[0]);
  });

  it("paints the swatch of a required layer with the theme's allowed tile color", async () => {
    setSearchParams({ selectedMap: "5" });
    await renderMapView(themeWithResultColor("layerTileAllowed"));
    openLegend();

    const swatch = screen.getByText("Frontera agrícola").previousElementSibling!;
    expect(getComputedStyle(swatch).backgroundColor).toBe(SENTINEL_RGB);
  });

  it("paints the swatch of a layer to avoid with the theme's layer tile color", async () => {
    setSearchParams({ selectedMap: "1" });
    await renderMapView(themeWithResultColor("layerTile"));
    openLegend();

    const swatch = screen.getByText("Deforestación").previousElementSibling!;
    expect(getComputedStyle(swatch).backgroundColor).toBe(SENTINEL_RGB);
  });

  it("keeps the swatch green for a required layer and red for the others", async () => {
    setSearchParams({ selectedMap: "5" });
    const frontier = await renderMapView();
    openLegend();
    expect(
      getComputedStyle(
        screen.getByText("Frontera agrícola").previousElementSibling!
      ).backgroundColor
    ).toBe("rgb(0, 200, 83)");
    frontier.unmount();

    // A layer whose category is no longer listed is painted red by the API
    setSearchParams({ selectedMap: "9" });
    await renderMapView();
    openLegend();
    expect(
      getComputedStyle(
        screen.getByText("Sin categoría").previousElementSibling!
      ).backgroundColor
    ).toBe("rgb(255, 0, 0)");
  });

  it("names the list's first row after the active result filter", async () => {
    await renderMapView();
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });

    expect(within(list).getAllByRole("radio")[0].getAttribute("aria-label")).toBe(
      "Con deforestación (1)"
    );

    fireEvent.click(screen.getByRole("button", { name: "Libre de deforestación (3)" }));
    expect(within(list).getAllByRole("radio")[0].getAttribute("aria-label")).toBe(
      "Libre de deforestación (3)"
    );
  });

  it("starts with the legend folded, and unfolds and folds it", async () => {
    await renderMapView();
    const disclaimer = /imagen satelital de Google Maps/;

    const show = screen.getByRole("button", { name: "Mostrar leyenda" });
    expect(show.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(disclaimer)).toBeNull();

    fireEvent.click(show);

    const hide = screen.getByRole("button", { name: "Ocultar leyenda" });
    expect(hide.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(disclaimer)).toBeTruthy();

    fireEvent.click(hide);

    expect(screen.queryByText(disclaimer)).toBeNull();
  });

  it("starts with the legend folded on a phone", async () => {
    stubViewportWidth(375);
    await renderMapView();

    expect(screen.getByRole("button", { name: "Mostrar leyenda" })).toBeTruthy();
    expect(screen.queryByText("Opacidad de la capa")).toBeNull();
  });

  it("gives the map the layer's opacity from the legend's slider", async () => {
    await renderMapView();
    openLegend();
    const slider = screen.getByRole("slider", { name: "Opacidad de la capa" });

    expect(slider.getAttribute("aria-valuenow")).toBe("0.5");
    expect(mapProps.current?.layerOpacity).toBe(0.5);

    fireEvent.change(slider, { target: { value: 0.8 } });

    expect(mapProps.current?.layerOpacity).toBe(0.8);
  });

  it("shows the opacity's name and percentage as text, and reads the percentage as its value", async () => {
    await renderMapView();
    openLegend();
    const slider = screen.getByRole("slider", { name: "Opacidad de la capa" });
    const legend = () => screen.getByText("Opacidad de la capa").parentElement;

    expect(legend()?.textContent).toBe("Opacidad de la capa: 50%");
    expect(slider.getAttribute("aria-valuetext")).toBe("50%");

    fireEvent.change(slider, { target: { value: 0.8 } });

    expect(legend()?.textContent).toBe("Opacidad de la capa: 80%");
    expect(slider.getAttribute("aria-valuetext")).toBe("80%");
  });

  it("shows the chosen farm's detail in the side panel until it is closed", async () => {
    await renderMapView();
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });
    expect(screen.queryByRole("region", { name: "Detalle del polígono" })).toBeNull();

    fireEvent.click(within(list).getByRole("radio", { name: /^F04 Ana: / }));

    const detail = screen.getByRole("region", { name: "Detalle del polígono" });
    expect(within(detail).getByText("F04")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar detalle" }));

    expect(screen.queryByRole("region", { name: "Detalle del polígono" })).toBeNull();
    expect(within(list).getAllByRole("radio")[0].getAttribute("aria-checked")).toBe("true");
  });

  it("closes the detail when the map's background is clicked", async () => {
    await renderMapView();
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });
    fireEvent.click(within(list).getByRole("radio", { name: /^F04 Ana: / }));

    act(() => mapProps.current?.onBackgroundClick());

    expect(screen.queryByRole("region", { name: "Detalle del polígono" })).toBeNull();
  });

  it("gives the map a definite height below md so it isn't blank", async () => {
    await renderMapView();

    const mapBox = screen.getByRole("note", { name: "Leyenda de la capa" }).parentElement!;
    // jsdom evaluates @media against a 1024px window, so read the xs (base) rule itself.
    const baseRules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter(
        (rule): rule is CSSMediaRule =>
          rule instanceof CSSMediaRule && rule.conditionText.replace(/\s/g, "") === "(min-width:0px)"
      )
      .flatMap((rule) => Array.from(rule.cssRules) as CSSStyleRule[])
      .filter((rule) => mapBox.matches(rule.selectorText));
    expect(baseRules.map((rule) => rule.style.height)).toContain("360px");
    expect(baseRules.map((rule) => rule.style.flexGrow)).toContain("0");
  });
});

describe("MapView on a phone", () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
    stubViewportWidth(375);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  const pick = async (id: string) => {
    fireEvent.click(
      within(screen.getByRole("radiogroup", { name: "Polígonos" })).getByRole("radio", {
        name: new RegExp(`^${id} Ana: `),
      })
    );
  };

  it("shows the detail alone, with a way back, and scrolls the map into view", async () => {
    await renderMapView();
    await pick("F04");

    expect(screen.queryByRole("radiogroup", { name: "Polígonos" })).toBeNull();
    expect(screen.queryByPlaceholderText("Buscar por polígono o productor")).toBeNull();
    const detail = screen.getByRole("region", { name: "Detalle del polígono" });
    expect(within(detail).getByRole("button", { name: "Volver a la lista" })).toBeTruthy();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("scrolls the map below the fixed header", async () => {
    await renderMapView();
    await pick("F04");

    const mapBox = scrollIntoView.mock.contexts[0] as HTMLElement;
    const margins = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .flatMap((rule) => (rule instanceof CSSStyleRule ? [rule] : []))
      .filter((rule) => mapBox.matches(rule.selectorText))
      .map((rule) => rule.style.getPropertyValue("scroll-margin-top"));
    expect(margins).toContain(`${APP_HEADER_HEIGHT + 16}px`);
  });

  it("puts the map before the list", async () => {
    await renderMapView();

    const legend = screen.getByRole("note", { name: "Leyenda de la capa" });
    const list = screen.getByRole("radiogroup", { name: "Polígonos" });
    expect(legend.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("returns to the list with the same chip pressed", async () => {
    await renderMapView();
    fireEvent.click(screen.getByRole("button", { name: "Libre de deforestación (3)" }));
    await pick("F01");

    fireEvent.click(screen.getByRole("button", { name: "Volver a la lista" }));

    expect(
      screen.getByRole("button", { name: "Libre de deforestación (3)" }).getAttribute("aria-pressed")
    ).toBe("true");
    expect(screen.queryByRole("region", { name: "Detalle del polígono" })).toBeNull();
  });

  it("closes the detail when the map's background is clicked", async () => {
    await renderMapView();
    await pick("F04");

    act(() => mapProps.current?.onBackgroundClick());

    expect(screen.queryByRole("region", { name: "Detalle del polígono" })).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Polígonos" })).toBeTruthy();
  });

  it("does not scroll the list inside itself", async () => {
    await renderMapView();

    for (
      let node: HTMLElement | null = screen.getByRole("radiogroup", { name: "Polígonos" });
      node && node !== document.body;
      node = node.parentElement
    ) {
      expect(getComputedStyle(node).overflowY).not.toBe("auto");
    }
  });

  it("keeps the side panel and its close button from 600 px up", async () => {
    vi.unstubAllGlobals();
    stubViewportWidth(768);
    await renderMapView();
    await pick("F04");

    expect(screen.getByRole("button", { name: "Cerrar detalle" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Polígonos" })).toBeTruthy();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
