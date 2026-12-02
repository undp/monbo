import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { makeCategory, makeMap } from "@/test/factories";
import { LayerCategoryPicker } from "./LayerCategoryPicker";

const RESOLUTION = "30 x 30 metros (correspondiente a la resolución de Landsat)";
const layers = [
  makeMap({
    id: 1,
    name: "Global Forest Watch",
    alias: "GFW",
    resolution: RESOLUTION,
    periodStart: "2021-01-01",
    periodEnd: "2023-12-31",
  }),
  makeMap({ id: 2, name: "Tropical Moist Forests", alias: "TMF" }),
  makeMap({ id: 3, name: "Hansen Loss", alias: "HL" }),
];
const categories = [makeCategory()];

const renderPicker = async (selected: number[]) => {
  const onChange = vi.fn();
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <LayerCategoryPicker
        layers={layers}
        categories={categories}
        selectedIds={new Set(selected)}
        onChange={onChange}
      />
    </I18nextProvider>
  );
  return onChange;
};

const card = (name: RegExp) =>
  screen.getByRole("checkbox", { name }).closest("label") as HTMLElement;

afterEach(cleanup);

describe("LayerCategoryPicker", () => {
  it("labels a card with its coverage period, never its analysis years", async () => {
    await renderPicker([]);

    const dated = card(/Global Forest Watch/);
    expect(within(dated).getByText("2021–2023")).toBeTruthy();
    const undated = card(/Tropical Moist Forests/);
    expect(
      within(undated).getByText("Período de cobertura: no informado por la fuente")
    ).toBeTruthy();
    expect(undated.textContent).not.toContain("2020 → 2023");
    expect(dated.textContent).not.toContain("2020 → 2023");
  });

  it("outlines a ticked card in blue and keeps the others neutral on hover", async () => {
    await renderPicker([1]);

    const ticked = card(/Global Forest Watch/);
    const unticked = card(/Tropical Moist Forests/);
    expect(getComputedStyle(ticked).borderColor).toBe("rgb(13, 100, 160)");
    expect(getComputedStyle(unticked).borderColor).toBe("rgb(226, 236, 245)");

    const hoverRules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          rule.selectorText.includes(":hover") &&
          Array.from(unticked.classList).some((name) =>
            rule.selectorText.includes(`.${name}`)
          )
      );
    expect(hoverRules.length).toBeGreaterThan(0);
    for (const rule of hoverRules) {
      expect(rule.style.borderColor).toBe("rgb(185, 211, 232)");
      expect(rule.cssText).not.toMatch(/#c62828|rgb\(198, 40, 40\)/i);
    }
  });

  it("ticks every layer of a category at once, and clears them", async () => {
    const onChange = await renderPicker([1]);

    const selectAll = screen.getByRole("button", {
      name: "Seleccionar todas las capas de Deforestación",
    });
    expect(selectAll.textContent).toBe("Seleccionar todas");
    fireEvent.click(selectAll);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(layers, true);

    cleanup();
    const onClear = await renderPicker([1, 2, 3]);
    const clearAll = screen.getByRole("button", {
      name: "Quitar todas las capas de Deforestación",
    });
    expect(clearAll.textContent).toBe("Quitar todas");
    fireEvent.click(clearAll);
    expect(onClear).toHaveBeenCalledWith(layers, false);
  });

  it("shows a short resolution in sentence case, with the full text in a tooltip", async () => {
    await renderPicker([]);

    const badge = within(card(/Global Forest Watch/)).getByText("30 × 30 m");
    expect(getComputedStyle(badge).textTransform).not.toBe("uppercase");
    fireEvent.mouseOver(badge);
    expect((await screen.findByRole("tooltip")).textContent).toBe(RESOLUTION);
  });

  it("gives a long coverage period its full text in a tooltip, and a year range none", async () => {
    await renderPicker([]);

    const unreported = "Período de cobertura: no informado por la fuente";
    const badge = within(card(/Tropical Moist Forests/)).getByText(unreported);
    fireEvent.mouseOver(badge);
    expect((await screen.findByRole("tooltip")).textContent).toBe(unreported);

    cleanup();
    await renderPicker([]);
    fireEvent.mouseOver(within(card(/Global Forest Watch/)).getByText("2021–2023"));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("reports a single checkbox as a list of one layer", async () => {
    const onChange = await renderPicker([]);

    fireEvent.click(screen.getByRole("checkbox", { name: /Tropical Moist Forests/ }));
    expect(onChange).toHaveBeenCalledWith([layers[1]], true);
  });
});
