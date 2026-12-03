import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import theme from "@/config/theme";
import { createTestI18n } from "@/test/i18n";
import { useNoObservationsCountByMap } from "@/hooks/useNoObservationsCountByMap";
import { makeCategory, makeFarm, makeMap, makeMapResults } from "@/test/factories";
import { makeDataContext, renderHookWithData } from "@/test/renderWithData";
import { SENTINEL_RGB, themeWithResultColor } from "@/test/resultTheme";
import { NoObservationsCounterChip } from "./NoObservationsCounterChip";

const renderChip = async (appTheme = theme) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={appTheme}>
        <NoObservationsCounterChip count={null} category={null} />
      </ThemeProvider>
    </I18nextProvider>
  );
  return screen.getByText("Sin dato");
};

describe("NoObservationsCounterChip", () => {
  it("reads the no-data background from the theme", async () => {
    const chip = await renderChip(themeWithResultColor("unknownBackground"));
    expect(getComputedStyle(chip.closest(".MuiChip-root")!).backgroundColor).toBe(SENTINEL_RGB);
  });

  it("reads the no-data text color from the theme", async () => {
    const chip = await renderChip(themeWithResultColor("unknown"));
    expect(getComputedStyle(chip.closest(".MuiChip-root")!).color).toBe(SENTINEL_RGB);
  });

  it("keeps the no-data colors", async () => {
    const chip = await renderChip();
    const style = getComputedStyle(chip.closest(".MuiChip-root")!);
    expect(style.backgroundColor).toBe("rgb(213, 213, 213)");
    expect(style.color).toBe("rgb(103, 103, 103)");
  });

  it("keeps the icon white whichever chip was styled first", async () => {
    const i18n = await createTestI18n("es");
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <NoObservationsCounterChip count={3} category={makeCategory()} />
          <NoObservationsCounterChip
            count={3}
            category={makeCategory()}
            sx={{ marginLeft: 2 }}
          />
        </ThemeProvider>
      </I18nextProvider>
    );
    const icons = container.querySelectorAll(".MuiChip-icon");
    expect(icons).toHaveLength(2);
    icons.forEach((icon) => expect(getComputedStyle(icon).color).toBe("rgb(255, 255, 255)"));
  });
});

describe("useNoObservationsCountByMap", () => {
  const counts = async (farms: ReturnType<typeof makeFarm>[], values: Record<string, number | null>) => {
    const { result } = await renderHookWithData(() => useNoObservationsCountByMap(), {
      context: makeDataContext({
        farmsData: farms,
        territorialAnalysisParams: {
          polygonsSubset: "all",
          excludedFarms: [],
          countryAlerts: [],
          selectedMaps: [makeMap({ id: 1 })],
        },
        territorialAnalysisResults: [makeMapResults(1, values)],
        availableCategories: [makeCategory()],
      }),
    });
    return result.current[0].count;
  };
  const small = makeFarm({ id: "F01", polygon: { ...makeFarm().polygon, area: 40 } });
  const regular = makeFarm({ id: "F02" });

  it("does not count a farm smaller than the layer's pixel as without observations", async () => {
    expect(await counts([small, regular], { F01: 0, F02: 0 })).toBe(1);
  });

  it("is null when every farm is not assessable or without a result", async () => {
    expect(await counts([small], { F01: 0 })).toBeNull();
    expect(await counts([small, regular], { F01: 0, F02: null })).toBeNull();
  });
});
