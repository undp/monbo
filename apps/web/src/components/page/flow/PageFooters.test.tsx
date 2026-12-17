import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import type {
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { createTestI18n } from "@/test/i18n";
import { makeCategory, makeFarm, makeMap, makeMapResults } from "@/test/factories";
import { makeDataContext } from "@/test/renderWithData";
import { router } from "@/test/navigation";
import { PageFooter as ValidationPageFooter } from "@/components/page/polygonsValidation/PageFooter";
import { PageFooter as AnalysisPageFooter } from "@/components/page/territorialAnalysis/PageFooter";

const renderFooter = async (
  footer: React.ReactNode,
  overrides: Partial<DataContextValue>
) => {
  const i18n = await createTestI18n("es");
  const context = makeDataContext(overrides);
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={context}>{footer}</DataContext.Provider>
    </I18nextProvider>
  );
  return context;
};

const footer = () => screen.getByRole("region", { name: "Avance de la etapa" });

const summary = () => {
  const copy = footer().cloneNode(true) as HTMLElement;
  copy.querySelectorAll("button").forEach((button) => button.remove());
  return copy
    .textContent!.replace(/(\d)([a-zá])/g, "$1 $2")
    .replace(/s(\d)/g, "s · $1");
};

const overlap = (a: string, b: string): InconsistentPolygonData => ({
  type: "overlap",
  farmIds: [a, b],
  data: {
    area: 1200,
    center: { lat: 0, lng: 0 },
    parts: [],
    percentage: 0.4,
    criticality: "MEDIUM",
  },
});

const farmsOf = (ids: string[]) => ids.map((id) => makeFarm({ id }));

// 6 valid, 1 validated manually, 2 with only an overlap, 1 with an error and an overlap
const TEN = ["V1", "V2", "V3", "V4", "V5", "V6", "M", "O1", "O2", "E"];
const tenFarmsResults: ValidateFarmsResponse = {
  farmResults: TEN.map((farmId) => ({
    farmId,
    status: farmId === "M" ? "VALID_MANUALLY" : farmId.startsWith("V") ? "VALID" : "NOT_VALID",
  })) as ValidateFarmsResponse["farmResults"],
  countryAlerts: [],
  inconsistencies: [
    overlap("O1", "O2"),
    { type: "invalid_geometry", farmIds: ["E"], data: { reason: "Self-intersection" } },
    overlap("E", "O1"),
  ],
};

const allOverlapping: ValidateFarmsResponse = {
  farmResults: [
    { farmId: "A", status: "NOT_VALID" },
    { farmId: "B", status: "NOT_VALID" },
  ] as ValidateFarmsResponse["farmResults"],
  countryAlerts: [],
  inconsistencies: [overlap("A", "B")],
};

describe("the validation results footer", () => {
  beforeEach(() => router.push.mockClear());

  it("counts each farm once and offers to analyse the ready ones", async () => {
    await renderFooter(<ValidationPageFooter />, {
      farmsData: farmsOf(TEN),
      polygonsValidationResults: tenFarmsResults,
    });

    expect(within(footer()).getByText("7").parentElement?.textContent).toContain("listos");
    expect(within(footer()).getByText("2").parentElement?.textContent).toContain(
      "por revisar"
    );
    expect(within(footer()).getByText("1").parentElement?.textContent).toContain(
      "con error"
    );

    fireEvent.click(within(footer()).getByRole("button", { name: "Analizar 7 polígonos" }));
    // No modal: the stage 2 page asks for the polygon subset and the layers.
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis/layers");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes back to the upload", async () => {
    await renderFooter(<ValidationPageFooter />, {
      farmsData: farmsOf(TEN),
      polygonsValidationResults: tenFarmsResults,
    });

    fireEvent.click(within(footer()).getByRole("button", { name: "Editar carga" }));
    expect(router.push).toHaveBeenCalledWith("/polygons-validation/upload-data");
  });

  it("offers the analysis, never off, when no farm is ready", async () => {
    await renderFooter(<ValidationPageFooter />, {
      farmsData: farmsOf(["A", "B"]),
      polygonsValidationResults: allOverlapping,
    });

    const button = within(footer()).getByRole("button", { name: "Ir al análisis" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis/layers");
  });
});

const analysisContext = (): Partial<DataContextValue> => {
  const layer = makeMap({ id: 1 });
  const category = makeCategory({ thresholdPercentage: 2 });
  return {
    farmsData: farmsOf(["A", "B", "C", "D", "E", "F", "G"]),
    availableCategories: [category],
    territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [layer], excludedFarms: [], countryAlerts: [] },
    territorialAnalysisResults: [
      makeMapResults(1, { A: 0, B: 0.5, C: 0.5, D: 0.5, E: 0.5, F: null, G: null }),
    ],
  };
};

describe("the analysis results footer", () => {
  beforeEach(() => router.push.mockClear());

  it("shows the analysis scope, no farm counts, and goes to the report", async () => {
    await renderFooter(<AnalysisPageFooter />, analysisContext());

    const text = summary();
    expect(text).toContain("7 polígonos");
    expect(text).toContain("1 capa en 1 categoría");
    expect(text).not.toContain("sin observaciones");
    expect(text).not.toContain("con observaciones");
    expect(text).not.toContain("sin dato");

    fireEvent.click(within(footer()).getByRole("button", { name: "Ir al reporte" }));
    expect(router.push).toHaveBeenCalledWith("/report-generation");
  });

  it("counts the distinct categories of the analysed layers, not the layers", async () => {
    const context = analysisContext();
    const farms = { A: 0, B: 0.5, C: 0.5, D: 0.5, E: 0.5, F: null, G: null };
    await renderFooter(<AnalysisPageFooter />, {
      ...context,
      availableCategories: [
        makeCategory({ id: "deforestation" }),
        makeCategory({ id: "protected" }),
      ],
      territorialAnalysisParams: {
        ...context.territorialAnalysisParams!,
        selectedMaps: [
          makeMap({ id: 1, categoryId: "deforestation" }),
          makeMap({ id: 2, categoryId: "deforestation" }),
          makeMap({ id: 3, categoryId: "protected" }),
        ],
      },
      territorialAnalysisResults: [
        makeMapResults(1, farms),
        makeMapResults(2, farms),
        makeMapResults(3, farms),
      ],
    });

    expect(summary()).toContain("3 capas en 2 categorías");
  });

  it("does not count a selected layer that has no results", async () => {
    const context = analysisContext();
    await renderFooter(<AnalysisPageFooter />, {
      ...context,
      territorialAnalysisParams: {
        ...context.territorialAnalysisParams!,
        selectedMaps: [makeMap({ id: 1 }), makeMap({ id: 2 })],
      },
    });

    expect(summary()).toContain("1 capa en 1 categoría");
  });

  it("changes layers from the footer as the head's button does", async () => {
    const context = await renderFooter(<AnalysisPageFooter />, analysisContext());

    fireEvent.click(within(footer()).getByRole("button", { name: "Cambiar capas" }));
    expect(context.setAnalysisDraft).toHaveBeenCalledWith(null);
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis/layers");
  });
});

describe("both footers", () => {
  it.each([
    ["validation", <ValidationPageFooter key="1" />, { farmsData: farmsOf(TEN), polygonsValidationResults: tenFarmsResults }],
    ["analysis", <AnalysisPageFooter key="2" />, analysisContext()],
  ])("name the %s footer as the step's progress, with one blue button", async (_n, node, overrides) => {
    await renderFooter(node, overrides);

    expect(screen.queryByRole("region", { name: "Siguiente etapa" })).toBeNull();
    const contained = footer().querySelectorAll("button.MuiButton-contained");
    expect(contained).toHaveLength(1);
  });
});
