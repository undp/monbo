import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { createTestI18n } from "@/test/i18n";
import { makeCategory, makeMap } from "@/test/factories";
import { LayerCategoryPicker } from "./LayerCategoryPicker";

const LONG_SOURCE = "Fuente muy larga ".repeat(13).trim();
const SHORT_SOURCE = "Global Forest Watch y la Universidad de Maryland";
const layers = [
  makeMap({
    id: 1,
    name: "Global Forest Watch",
    alias: "GFW",
    pixelSize: 30,
    source: SHORT_SOURCE,
    periodStart: "2021-01-01",
    periodEnd: "2023-12-31",
  }),
  makeMap({ id: 2, name: "Tropical Moist Forests", alias: "TMF", pixelSize: 10, source: LONG_SOURCE }),
  makeMap({ id: 3, name: "Hansen Loss", alias: "HL" }),
];
const categories = [makeCategory()];

const renderPicker = async (selected: number[], shown = layers) => {
  const onChange = vi.fn();
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <LayerCategoryPicker
          layers={shown}
          categories={categories}
          selectedIds={new Set(selected)}
          onChange={onChange}
        />
      </I18nextProvider>
    </ThemeProvider>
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

  it("draws a checkbox's focus ring outside it, over the card's padding", async () => {
    await renderPicker([]);
    const checkbox = screen.getByRole("checkbox", { name: /Global Forest Watch/ });

    focusByKeyboard(checkbox);

    const style = getComputedStyle(checkbox.parentElement as HTMLElement);
    expect(style.outline).toContain("3px solid");
    expect(style.outlineOffset).toBe("2px");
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

  it("moves the count and the button under the description when they don't fit beside it", async () => {
    await renderPicker([1]);

    const actions = screen.getByText("1 de 3 capas").parentElement as HTMLElement;
    expect(within(actions).getByRole("button", { name: /Seleccionar todas/ })).toBeTruthy();
    const header = actions.parentElement as HTMLElement;
    expect(getComputedStyle(header).flexWrap).toBe("wrap");
    const [text] = Array.from(header.children);
    expect(text.textContent).toContain("Deforestación");
    // Without a width of its own the description would shrink instead of wrapping
    expect(parseInt(getComputedStyle(text).flexBasis)).toBeGreaterThanOrEqual(200);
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

  it("shows the resolution from the pixel size, in sentence case, without a tooltip", async () => {
    await renderPicker([]);

    const badge = within(card(/Global Forest Watch/)).getByText("30 × 30 m");
    expect(getComputedStyle(badge).textTransform).not.toBe("uppercase");
    expect(within(card(/Tropical Moist Forests/)).getByText("10 × 10 m")).toBeTruthy();
    fireEvent.mouseOver(badge);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("shows the admin's resolution text as a short tag with the whole text in a tooltip, or as is when short", async () => {
    const landsat = "30 x 30 metros (correspondiente a la resolución de Landsat)";
    await renderPicker([], [
      makeMap({ id: 1, name: "Con texto largo", alias: "A", pixelSize: 10, resolution: landsat }),
      makeMap({ id: 2, name: "Con texto corto", alias: "B", pixelSize: 10, resolution: "Variable" }),
      makeMap({ id: 3, name: "Sin texto", alias: "C", pixelSize: 10, resolution: "  " }),
    ]);

    const tag = within(card(/Con texto largo/)).getByText("30 × 30 m");
    fireEvent.mouseOver(tag);
    expect((await screen.findByRole("tooltip")).textContent).toBe(landsat);
    expect(within(card(/Con texto corto/)).getByText("Variable")).toBeTruthy();
    expect(within(card(/Sin texto/)).getByText("10 × 10 m")).toBeTruthy();
  });

  describe("a source cut by its line clamp", () => {
    const original = {
      scrollHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight"),
      clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight"),
    };

    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
        configurable: true,
        get() {
          return (this.textContent?.length ?? 0) > 100 ? 80 : 20;
        },
      });
      Object.defineProperty(HTMLElement.prototype, "clientHeight", {
        configurable: true,
        get: () => 40,
      });
    });

    afterEach(() => {
      for (const [key, descriptor] of Object.entries(original)) {
        if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
      }
    });

    it("shows the whole text in a tooltip only when it is cut", async () => {
      await renderPicker([]);

      fireEvent.mouseOver(within(card(/Tropical Moist Forests/)).getByText(LONG_SOURCE));
      expect((await screen.findByRole("tooltip")).textContent).toBe(LONG_SOURCE);

      cleanup();
      await renderPicker([]);
      fireEvent.mouseOver(within(card(/Global Forest Watch/)).getByText(SHORT_SOURCE));
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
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
