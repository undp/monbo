import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import {
  makeFarm,
  makeMap,
  makeMapResults,
  makeValidationResults,
} from "@/test/factories";
import { animationTimings, rulesOf } from "@/test/injectedRules";
import { router, setPathname } from "@/test/navigation";
import { FlowHeader } from "./FlowHeader";

const ANALYZED: Partial<DataContextValue> = {
  territorialAnalysisResults: [makeMapResults(1, { "farm-1": 0 })],
};

const renderHeader = async (
  pathname: string,
  overrides: Partial<DataContextValue> = {},
  locale: TestLocale = "es"
) => {
  setPathname(pathname);
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={makeDataContext({ selectedCountry: "CO", ...overrides })}>
        <FlowHeader />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

const stepper = () => screen.getByRole("navigation", { name: "Etapas del análisis" });
/** The visible text of each stage, in order. */
const stageTexts = () =>
  within(stepper())
    .getAllByRole("listitem")
    .map((item) => item.textContent)
    .filter(Boolean);

describe("FlowHeader", () => {
  it("shows the free-use note and no country row", async () => {
    await renderHeader("/polygons-validation/upload-data");

    expect(screen.queryByRole("link", { name: "Cambiar país" })).toBeNull();
    expect(screen.queryByText(/Análisis en/)).toBeNull();
    const note = screen.getByText("Gratis · tus polígonos no se guardan en nuestros servidores");
    expect(getComputedStyle(note.parentElement as HTMLElement).opacity).not.toBe("0.85");
  });

  it("normal entry: here, go straight to stage 2, stage 3 waits", async () => {
    await renderHeader("/polygons-validation/upload-data");

    expect(stageTexts()).toEqual([
      "1ValidaciónEstás aquí",
      "2Análisis territorialPuedes ir directo",
      "3ReporteCon los resultados de la etapa 2",
    ]);
    // The current stage is marked, and isn't a control.
    expect(screen.queryByRole("button", { name: /Validación/ })).toBeNull();
    expect(stepper().querySelector('[aria-current="step"]')?.textContent).toBe(
      "1ValidaciónEstás aquí"
    );
  });

  it("direct entry to stage 2: stage 1 is recommended and stage 3 can't be pressed", async () => {
    await renderHeader("/territorial-analysis/upload-data");

    expect(stageTexts()[0]).toBe("1ValidaciónSin realizar · recomendado");
    expect(screen.queryByRole("button", { name: /Reporte/ })).toBeNull();
    expect(screen.getByText("Con los resultados de la etapa 2")).toBeTruthy();
  });

  it("draws the stepper as a glass panel over the forest image", async () => {
    await renderHeader("/polygons-validation/upload-data");

    const list = within(stepper()).getByRole("list");
    expect(getComputedStyle(list).backgroundColor).toBe("rgba(255, 255, 255, 0.08)");
    // jsdom doesn't expose backdrop-filter: read the rules the page injected
    const cls = [...list.classList].find((name) => name.startsWith("css-"))!;
    const rules = [...document.querySelectorAll("style")]
      .map((style) => style.textContent ?? "")
      .join("")
      .split("}")
      .filter((rule) => rule.includes(`.${cls}`))
      .join("}");
    expect(rules).toContain("backdrop-filter:blur(6px)");
    expect(getComputedStyle(screen.getByText("Reporte")).opacity).toBe("0.55");
    expect(
      getComputedStyle(screen.getByText("Con los resultados de la etapa 2")).opacity
    ).toBe("0.7");
  });

  it("draws the focus ring in white, on the dark header", async () => {
    await renderHeader("/territorial-analysis/upload-data", {
      polygonsValidationResults: makeValidationResults({}),
    });

    const stage = screen.getByRole("button", { name: /Validación/ });
    expect(getComputedStyle(stage).getPropertyValue("--monbo-focus-ring")).toBe("#ffffff");
  });

  it("stage 1 is completed once the polygons are validated", async () => {
    await renderHeader("/territorial-analysis/upload-data", {
      polygonsValidationResults: makeValidationResults({}),
    });

    expect(stageTexts()[0]).toBe("ValidaciónCompletada");
  });

  it("opens a stage's upload page, or its results when it has them", async () => {
    await renderHeader("/polygons-validation/upload-data");

    fireEvent.click(screen.getByRole("button", { name: /Análisis territorial/ }));
    expect(router.push).toHaveBeenLastCalledWith("/territorial-analysis/upload-data");
  });

  it("opens the validation results from another stage", async () => {
    await renderHeader("/territorial-analysis", {
      ...ANALYZED,
      polygonsValidationResults: makeValidationResults({}),
    });

    fireEvent.click(screen.getByRole("button", { name: /Validación/ }));
    expect(router.push).toHaveBeenLastCalledWith("/polygons-validation");
  });

  it("after a validation, goes to the stage 2 page, which asks for the subset", async () => {
    await renderHeader("/polygons-validation", {
      polygonsValidationResults: makeValidationResults({}),
    });

    fireEvent.click(screen.getByRole("button", { name: /Análisis territorial/ }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(router.push).toHaveBeenLastCalledWith("/territorial-analysis/upload-data");
  });

  it("on stage 2 itself, the stage opens no dialog, even after a validation", async () => {
    // As while the analysis runs, or after it failed, back on the form.
    await renderHeader("/territorial-analysis/upload-data", {
      polygonsValidationResults: makeValidationResults({}),
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [makeMap()], excludedFarms: [], countryAlerts: [] },
    });

    expect(screen.queryByRole("button", { name: /Análisis territorial/ })).toBeNull();
    fireEvent.click(screen.getByText("Análisis territorial"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("on the report itself, the stage opens no dialog without chosen farms", async () => {
    await renderHeader("/report-generation", ANALYZED);

    expect(screen.queryByRole("button", { name: /Reporte/ })).toBeNull();
    fireEvent.click(screen.getByText("Reporte"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("keeps the language prefix", async () => {
    await renderHeader("/en/polygons-validation/upload-data", {}, "en");

    fireEvent.click(screen.getByRole("button", { name: /Territorial analysis/ }));
    expect(router.push).toHaveBeenCalledWith("/en/territorial-analysis/upload-data");
  });

  it("opens stage 3 directly, with no dialog, before any report choice", async () => {
    await renderHeader("/territorial-analysis", ANALYZED);

    fireEvent.click(screen.getByRole("button", { name: /Reporte/ }));

    expect(router.push).toHaveBeenCalledWith("/report-generation");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens stage 3 directly when the report's choices are made", async () => {
    const map = makeMap();
    await renderHeader("/polygons-validation", {
      ...ANALYZED,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [map], excludedFarms: [], countryAlerts: [] },
      reportGenerationParams: {
        seeded: true,
        selectedMaps: [map],
        selectedFarms: [makeFarm()],
        downloadType: null,
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Reporte/ }));
    expect(router.push).toHaveBeenCalledWith("/report-generation");
  });

  it("brings the stages in within 400 ms", async () => {
    await renderHeader("/polygons-validation/upload-data");

    const timings = within(stepper())
      .getAllByRole("listitem")
      .flatMap((item) => animationTimings(rulesOf(item)));

    expect(timings.length).toBeGreaterThanOrEqual(3);
    for (const [duration, delay] of timings) expect(duration + delay).toBeLessThan(0.4);
  });

  it("shows the stepper before a country and the config are known", async () => {
    await renderHeader("/polygons-validation/upload-data", {
      selectedCountry: null,
      countryHydrated: false,
    });

    expect(stageTexts()).toHaveLength(3);
  });
});
