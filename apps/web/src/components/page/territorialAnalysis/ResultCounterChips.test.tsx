import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import theme from "@/config/theme";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeCategory } from "@/test/factories";
import { SENTINEL_RGB, themeWithResultColor } from "@/test/resultTheme";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { ResultCounterChips } from "./ResultCounterChips";

type Counts = { ok: number; flagged: number; unknown: number };

const renderChips = async (
  counts: Counts | null,
  {
    category = makeCategory() as LayerCategory | null,
    appTheme = theme,
    locale = "es" as TestLocale,
  } = {}
) => {
  const i18n = await createTestI18n(locale);
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={appTheme}>
        <ResultCounterChips counts={counts} category={category} />
      </ThemeProvider>
    </I18nextProvider>
  );
};

const style = (element: HTMLElement) => getComputedStyle(element.closest(".MuiChip-root")!);

describe("ResultCounterChips", () => {
  it("shows the ok and flagged counters and no gray one when every farm has a result", async () => {
    await renderChips({ ok: 9, flagged: 3, unknown: 0 });
    expect(screen.getByText("9")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.queryByText(/sin dato/)).toBeNull();
  });

  it("adds a gray counter with the farms without data or not assessable", async () => {
    await renderChips({ ok: 8, flagged: 2, unknown: 2 });
    expect(screen.getByText("2 sin dato")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();
  });

  it("counts a single farm without data", async () => {
    await renderChips({ ok: 8, flagged: 3, unknown: 1 });
    expect(screen.getByText("1 sin dato")).toBeTruthy();
  });

  it("says no data in English", async () => {
    await renderChips({ ok: 8, flagged: 2, unknown: 2 }, { locale: "en" });
    expect(screen.getByText("2 no data")).toBeTruthy();
  });

  it.each([
    ["es", "1.234", "2.345", "3.456 sin dato"],
    ["en", "1,234", "2,345", "3,456 no data"],
  ] as const)("groups the thousands as the %s interface does", async (locale, ok, flagged, unknown) => {
    await renderChips({ ok: 1234, flagged: 2345, unknown: 3456 }, { locale });
    expect(screen.getByText(ok)).toBeTruthy();
    expect(screen.getByText(flagged)).toBeTruthy();
    expect(screen.getByText(unknown)).toBeTruthy();
  });

  it("shows a red zero when no farm is flagged", async () => {
    await renderChips({ ok: 12, flagged: 0, unknown: 0 });
    expect(style(screen.getByText("0")).color).not.toBe(style(screen.getByText("12")).color);
    expect(screen.getByLabelText("Con deforestación: 0")).toBeTruthy();
  });

  it("names each counter with the category's own label and the number", async () => {
    await renderChips({ ok: 9, flagged: 3, unknown: 0 });
    expect(screen.getByLabelText("Libre de deforestación: 9")).toBeTruthy();
    expect(screen.getByLabelText("Con deforestación: 3")).toBeTruthy();
  });

  it("does not escape an ampersand in the category's label", async () => {
    const category = makeCategory({
      resultLabels: {
        ok: { es: "Libre", en: "Free" },
        flagged: { es: "Bosques & humedales", en: "Forests & wetlands" },
      },
    });
    await renderChips({ ok: 1, flagged: 1, unknown: 0 }, { category });
    expect(screen.getByLabelText("Bosques & humedales: 1")).toBeTruthy();
  });

  it("shows the tooltip on hover", async () => {
    await renderChips({ ok: 9, flagged: 3, unknown: 0 });
    fireEvent.mouseOver(screen.getByText("9"));
    expect(await screen.findByRole("tooltip")).toBeTruthy();
  });

  it("takes the colors of the table's result pills", async () => {
    await renderChips({ ok: 9, flagged: 3, unknown: 0 });
    const colors = (pill: { color: string; backgroundColor: string }) => {
      const probe = document.createElement("span");
      probe.style.color = pill.color;
      probe.style.backgroundColor = pill.backgroundColor;
      return { color: probe.style.color, backgroundColor: probe.style.backgroundColor };
    };
    const green = style(screen.getByText("9"));
    const red = style(screen.getByText("3"));
    expect({ color: green.color, backgroundColor: green.backgroundColor }).toEqual(
      colors(FLOW_RESULT_PILL.ok)
    );
    expect({ color: red.color, backgroundColor: red.backgroundColor }).toEqual(
      colors(FLOW_RESULT_PILL.flagged)
    );
    expect(green.color).not.toBe(red.color);
  });

  it("keeps each icon in its chip's color whichever chip was styled first", async () => {
    const i18n = await createTestI18n("es");
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <ResultCounterChips counts={{ ok: 3, flagged: 1, unknown: 0 }} category={makeCategory()} />
          <ResultCounterChips
            counts={{ ok: 3, flagged: 1, unknown: 0 }}
            category={makeCategory()}
            sx={{ marginLeft: 2 }}
          />
        </ThemeProvider>
      </I18nextProvider>
    );
    const chips = container.querySelectorAll(".MuiChip-root");
    expect(chips).toHaveLength(4);
    chips.forEach((chip) => {
      const icon = chip.querySelector(".MuiChip-icon")!;
      expect(getComputedStyle(icon).color).toBe(getComputedStyle(chip).color);
    });
  });

  it("keeps the counters together, so the cell's alignment centers them", async () => {
    await renderChips({ ok: 9, flagged: 3, unknown: 0 });
    const row = screen.getByText("9").closest(".MuiChip-root")!.parentElement!;
    expect(getComputedStyle(row).display).toBe("inline-flex");
  });

  it("shows one no-data chip and no counter when no farm has a result", async () => {
    await renderChips(null);
    expect(screen.getAllByText("Sin dato")).toHaveLength(1);
    expect(screen.queryByText("0")).toBeNull();
  });

  it("shows one no-data chip for a layer without a category", async () => {
    await renderChips({ ok: 2, flagged: 1, unknown: 0 }, { category: null });
    expect(screen.getAllByText("Sin dato")).toHaveLength(1);
    expect(screen.queryByText("2")).toBeNull();
  });

  it("reads the no-data background from the theme", async () => {
    await renderChips(null, { appTheme: themeWithResultColor("unknownBackground") });
    expect(style(screen.getByText("Sin dato")).backgroundColor).toBe(SENTINEL_RGB);
  });

  it("reads the no-data text color from the theme", async () => {
    await renderChips(null, { appTheme: themeWithResultColor("unknown") });
    expect(style(screen.getByText("Sin dato")).color).toBe(SENTINEL_RGB);
  });

  it("keeps the no-data colors, also on the gray counter", async () => {
    await renderChips({ ok: 1, flagged: 1, unknown: 1 });
    const gray = style(screen.getByText("1 sin dato"));
    expect(gray.backgroundColor).toBe("rgb(213, 213, 213)");
    expect(gray.color).toBe("rgb(103, 103, 103)");
  });
});
