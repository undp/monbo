import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { APP_HEADER_HEIGHT } from "@/components/page/flow/flowLayoutSizes";
import { DataContext } from "@/context/DataContext";
import { makeCategory, makeFarm, makeMap, makeMapResults } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router, setPathname } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { LayerResultsSection } from "./LayerResultsSection";

// The map needs a browser's map library: here it only has to be there.
vi.mock("./MapView", () => ({ MapView: () => <div>map</div> }));
vi.mock("./ResultsMapSelector", () => ({
  ResultsMapSelector: () => <div data-testid="map-selector" />,
}));

const gfw = makeMap({ id: 1, alias: "GFW" });

const renderSection = async (view: "table" | "map") => {
  setPathname("/territorial-analysis");
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider
        value={makeDataContext({
          farmsData: [makeFarm({ id: "F01" })],
          territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
          territorialAnalysisResults: [makeMapResults(1, { F01: 0 })],
          availableCategories: [makeCategory()],
        })}
      >
        <LayerResultsSection view={view} />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

describe("LayerResultsSection", () => {
  it("shows the table with the search, and switches to the map", async () => {
    await renderSection("table");

    expect(screen.getByRole("region", { name: "Resultado por polígono y capa" })).toBeTruthy();
    expect(screen.getByPlaceholderText("Buscar por polígono o productor")).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ver en el mapa" }));
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis?view=map", { scroll: false });
  });

  it("shows the map and switches back to the table", async () => {
    await renderSection("map");

    expect(screen.getByText("map")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ver tabla" }));
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis?view=table", { scroll: false });
  });

  it.each([
    ["table", () => screen.getByPlaceholderText("Buscar por polígono o productor"), "Ver en el mapa"],
    ["map", () => screen.getByTestId("map-selector"), "Ver tabla"],
  ] as const)("puts the view switch before the control on the %s view", async (view, control, label) => {
    await renderSection(view);

    const position = screen.getByRole("button", { name: label }).compareDocumentPosition(control());
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("lets the page scroll the table", async () => {
    await renderSection("table");

    const region = screen.getByRole("region", { name: "Resultado por polígono y capa" });
    expect(["", "none"]).toContain(getComputedStyle(region).maxHeight);
    const frame = screen.getByTestId("results-frame");
    expect(getComputedStyle(frame).overflowY).toBe("visible");
    const head = frame.querySelector("thead")!;
    expect(getComputedStyle(head).position).toBe("sticky");
    // jsdom skips media rules: read the rules the page injected
    const cls = [...head.classList].find((name) => name.startsWith("css-"))!;
    const rules = [...document.querySelectorAll("style")]
      .map((style) => style.textContent ?? "")
      .join("")
      .split("}")
      .filter((rule) => rule.includes(`.${cls}`))
      .join("}");
    expect(rules).toMatch(
      new RegExp(
        `min-width:0px\\)\\{[^}]*\\{top:0;\\}@media \\(min-width:900px\\)\\{[^}]*\\{top:${APP_HEADER_HEIGHT}px`
      )
    );
  });
});
