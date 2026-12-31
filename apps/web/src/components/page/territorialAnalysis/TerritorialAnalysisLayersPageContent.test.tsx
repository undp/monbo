import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { analyzeLayers } from "@/api/layerAnalysis";
import { validatePolygons } from "@/api/polygonValidation";
import { ValidatePolygonsRequestError } from "@/utils/validationRefusal";
import { createTestI18n } from "@/test/i18n";
import { deferred } from "@/test/deferred";
import { makeDataContext } from "@/test/renderWithData";
import { router } from "@/test/navigation";
import {
  makeCategory,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeValidationResults,
} from "@/test/factories";
import {
  type CountryAlert,
  FarmValidationStatus,
  type InconsistentPolygonData,
  type ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { TerritorialAnalysisLayersPageContent } from "./TerritorialAnalysisLayersPageContent";

vi.mock("@/api/layerAnalysis", () => ({ analyzeLayers: vi.fn() }));
vi.mock("@/api/polygonValidation", () => ({ validatePolygons: vi.fn() }));

const frontier = makeFrontierCategory();
const gfw = makeMap({ id: 1, name: "Global Forest Watch", alias: "GFW", availableCountriesCodes: ["CO"] });
const tmf = makeMap({ id: 2, name: "Tropical Moist Forests", alias: "TMF", availableCountriesCodes: ["CO"] });
const upra = makeMap({
  id: 5,
  name: "Frontera agrícola nacional",
  alias: "UPRA",
  categoryId: frontier.id,
  baseline: null,
  comparedAgainst: null,
  availableCountriesCodes: ["CO"],
});
const categories = [makeCategory(), frontier];
const farms = ["F01", "F02", "F03"].map((id) => makeFarm({ id }));
const validation = makeValidationResults({
  F01: FarmValidationStatus.VALID,
  F02: FarmValidationStatus.VALID,
  F03: FarmValidationStatus.NOT_VALID,
});

const invalidGeometry = (id: string): InconsistentPolygonData => ({
  type: "invalid_geometry",
  farmIds: [id],
  data: { reason: "Self-intersection" },
});
const overlapOf = (a: string, b: string): InconsistentPolygonData => ({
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
const validationWith = (
  statuses: Record<string, FarmValidationStatus>,
  inconsistencies: InconsistentPolygonData[]
): ValidateFarmsResponse => ({
  ...makeValidationResults(statuses),
  inconsistencies,
});

beforeEach(() => {
  // A direct entry validates its farms: by default they are all fine.
  vi.mocked(validatePolygons).mockResolvedValue(makeValidationResults({}));
});

const openSnackbar = vi.fn();

const pageTree = (i18n: Awaited<ReturnType<typeof createTestI18n>>, context: DataContextValue) => (
  <I18nextProvider i18n={i18n}>
    <SnackbarContext.Provider value={{ openSnackbar }}>
      <DataContext.Provider value={context}>
        <TerritorialAnalysisLayersPageContent />
      </DataContext.Provider>
    </SnackbarContext.Provider>
  </I18nextProvider>
);

const pageContext = (overrides: Partial<DataContextValue>) =>
  makeDataContext({
    selectedCountry: "CO",
    availableMaps: [gfw, tmf, upra],
    availableCategories: categories,
    farmsData: farms,
    ...overrides,
  });

const renderPage = async (overrides: Partial<DataContextValue>) => {
  const context = pageContext(overrides);
  render(pageTree(await createTestI18n("es"), context));
  return context;
};

/** Lets pending effects and promises settle. */
const settle = () => act(async () => {});

const footer = () => screen.getByRole("region", { name: "Avance de la etapa" });

/** The footer's counts, as read: "3 polígonos · 2 capas en 2 categorías". */
const summary = () => {
  const copy = footer().cloneNode(true) as HTMLElement;
  copy.querySelectorAll("button").forEach((button) => button.remove());
  return copy
    .textContent!.replace(/(\d)([a-zá])/g, "$1 $2")
    .replace(/s(\d)/g, "s · $1");
};

const isChosen = (name: string) =>
  screen.getByRole("radio", { name }).getAttribute("aria-checked") === "true";

describe("TerritorialAnalysisLayersPageContent", () => {
  it("groups the country's layers by category", async () => {
    await renderPage({
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    const deforestation = screen.getByRole("group", { name: "Deforestación" });
    expect(within(deforestation).getByText("1 de 2 capas")).toBeTruthy();
    expect(
      within(deforestation).getByRole("checkbox", { name: /Global Forest Watch/ })
    ).toHaveProperty("checked", true);
    expect(
      within(deforestation).getByRole("checkbox", { name: /Tropical Moist Forests/ })
    ).toHaveProperty("checked", false);

    const frontierGroup = screen.getByRole("group", { name: "Frontera agrícola" });
    expect(within(frontierGroup).getByText("0 de 1 capa")).toBeTruthy();
    expect(
      within(frontierGroup).getByText("Zonas donde se permite la producción agropecuaria.")
    ).toBeTruthy();
  });

  it("adds a ticked layer to the draft, without starting the analysis", async () => {
    const context = await renderPage({
      farmsData: farms,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    fireEvent.click(screen.getByRole("checkbox", { name: /Frontera agrícola nacional/ }));
    expect(context.setAnalysisDraft).toHaveBeenLastCalledWith({
      polygonsSubset: "valid",
      selectedMapIds: [1, 5],
    });
    expect(summary()).toBe("3 polígonos · 2 capas en 2 categorías");
    await settle();
    expect(analyzeLayers).not.toHaveBeenCalled();
    // The analysed choices only change when an analysis succeeds.
    expect(context.setTerritorialAnalysisParams).not.toHaveBeenCalled();
  });

  it("ticks a whole category in one draft update, without starting the analysis", async () => {
    const context = await renderPage({
      farmsData: farms,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw, upra], excludedFarms: [], countryAlerts: [] },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Seleccionar todas las capas de Deforestación" })
    );
    expect(context.setAnalysisDraft).toHaveBeenCalledTimes(1);
    expect(context.setAnalysisDraft).toHaveBeenLastCalledWith({
      polygonsSubset: "valid",
      selectedMapIds: [5, 1, 2],
    });
    await settle();
    expect(analyzeLayers).not.toHaveBeenCalled();
  });

  it("opens with the stored draft", async () => {
    await renderPage({
      farmsData: farms,
      polygonsValidationResults: validation,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      analysisDraft: { polygonsSubset: "all", selectedMapIds: [5] },
    });

    expect(
      screen.getByRole("checkbox", { name: /Frontera agrícola nacional/ })
    ).toHaveProperty("checked", true);
    expect(screen.getByRole("checkbox", { name: /Global Forest Watch/ })).toHaveProperty(
      "checked",
      false
    );
    expect(isChosen("Todos (3)")).toBe(true);
  });

  it("leaves the analysed results alone when the choices change without Analizar", async () => {
    // The review's case: 2 valid polygons analysed with GFW and TMF. On the page,
    // TMF is unticked and "all" picked, then the user goes back without analysing.
    const context = await renderPage({
      farmsData: farms,
      polygonsValidationResults: validation,
      territorialAnalysisParams: {
        polygonsSubset: "valid",
        selectedMaps: [gfw, tmf],
        excludedFarms: [],
        countryAlerts: [],
      },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0, F02: 0, F03: 0 }),
        makeMapResults(2, { F01: 0, F02: 0, F03: 0 }),
      ],
    });

    fireEvent.click(screen.getByRole("checkbox", { name: /Tropical Moist Forests/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Todos (3)" }));
    cleanup();
    await settle();

    // What the results page and the report read is untouched: the invalid
    // polygon stays hidden and TMF stays analysed.
    expect(context.setTerritorialAnalysisParams).not.toHaveBeenCalled();
    expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
    expect(analyzeLayers).not.toHaveBeenCalled();
    expect(context.setAnalysisDraft).toHaveBeenLastCalledWith({
      polygonsSubset: "all",
      selectedMapIds: [1],
    });
  });

  it("never sends a layer hidden since the analysis", async () => {
    vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
    sessionStorage.setItem("monbo.selectedCountry", "CO");
    // TMF was analysed, then its category was disabled: GET /maps no longer lists
    // it, but the analysed params keep it while results refer to it.
    const context = await renderPage({
      availableMaps: [gfw, upra],
      farmsData: farms,
      territorialAnalysisParams: {
        polygonsSubset: "all",
        selectedMaps: [gfw, tmf],
        excludedFarms: [],
        countryAlerts: [],
      },
      territorialAnalysisResults: [
        makeMapResults(1, { F01: 0 }),
        makeMapResults(2, { F01: 0 }),
      ],
    });

    // Neither counted nor shown.
    expect(summary()).toBe("3 polígonos · 1 capa en 1 categoría");
    expect(screen.queryByRole("checkbox", { name: /Tropical Moist Forests/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Analizar" }));

    await waitFor(() => expect(analyzeLayers).toHaveBeenCalledWith(farms, [gfw], "CO"));
    await waitFor(() =>
      expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
        polygonsSubset: "all",
        selectedMaps: [gfw],
        excludedFarms: [],
        countryAlerts: [],
      })
    );
  });

  it("doesn't analyse on opening after a validation (back button), and asks for the subset", async () => {
    // Layers ticked on stage 2, then farms validated on stage 1, then back twice.
    await renderPage({
      farmsData: farms,
      polygonsValidationResults: validation,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });
    await settle();

    expect(analyzeLayers).not.toHaveBeenCalled();
    expect(screen.getByText("Usarás 2 polígonos de la validación.")).toBeTruthy();
    expect(isChosen("Solo los válidos (2)")).toBe(true);
    expect(isChosen("Todos (3)")).toBe(false);
    // The polygon the valid subset leaves out is named
    expect(screen.getByText("F03 queda fuera porque no pasó la validación.")).toBeTruthy();
  });

  it("analyses the draft when the user presses Analizar, and only then stores it", async () => {
    vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
    const context = await renderPage({
      farmsData: farms,
      polygonsValidationResults: validation,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    // The request checks the stored country before keeping its results.
    sessionStorage.setItem("monbo.selectedCountry", "CO");
    fireEvent.click(screen.getByRole("button", { name: "Analizar" }));

    await waitFor(() => expect(analyzeLayers).toHaveBeenCalledWith(farms, [gfw], "CO"));
    await waitFor(() =>
      expect(context.setTerritorialAnalysisResults).toHaveBeenCalled()
    );
    // The results and the choices they were analysed with change together.
    expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
      polygonsSubset: "valid",
      selectedMaps: [gfw],
      excludedFarms: [],
      countryAlerts: [],
    });
    expect(context.setAnalysisDraft).toHaveBeenCalledWith(null);
    // A report choice of the earlier analysis is dropped with it
    expect(context.setReportGenerationParams).toHaveBeenCalledWith(
      expect.objectContaining({ seeded: false, selectedMaps: [], selectedFarms: [] })
    );
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis");
  });

  it("stores the subset the user picks", async () => {
    const context = await renderPage({
      farmsData: farms,
      polygonsValidationResults: validation,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    fireEvent.click(screen.getByRole("radio", { name: "Todos (3)" }));
    expect(context.setAnalysisDraft).toHaveBeenLastCalledWith({
      polygonsSubset: "all",
      selectedMapIds: [1],
    });
    expect(screen.getByText("Usarás 3 polígonos de la validación.")).toBeTruthy();
    expect(context.setTerritorialAnalysisParams).not.toHaveBeenCalled();
  });

  it("recalculates an outdated analysis on opening, keeping the comments", async () => {
    vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
    sessionStorage.setItem("monbo.selectedCountry", "CO");
    const context = await renderPage({
      farmsData: farms,
      analysisOutdated: true,
      resultComments: { F01: "a" },
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(context.setTerritorialAnalysisResults).toHaveBeenCalled()
    );
    expect(context.setResultComments).not.toHaveBeenCalled();
  });

  describe("comments on a new analysis", () => {
    const withComments = (comments: Record<string, string>) => {
      vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
      sessionStorage.setItem("monbo.selectedCountry", "CO");
      return renderPage({
        resultComments: comments,
        territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      });
    };
    const analyzeButton = () => screen.getByRole("button", { name: "Analizar" });

    it("warns before analysing and sends no request until the user confirms", async () => {
      const context = await withComments({ F01: "a", F02: "b", F03: "c" });

      fireEvent.click(analyzeButton());
      await settle();

      const dialog = screen.getByRole("dialog", { name: "Se descartarán las justificaciones" });
      expect(within(dialog).getByText(/Hay 3 polígonos con justificación/)).toBeTruthy();
      expect(analyzeLayers).not.toHaveBeenCalled();

      fireEvent.click(within(dialog).getByRole("button", { name: "Analizar y descartar" }));

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(context.setResultComments).toHaveBeenCalledWith({}));
    });

    it("says it in the singular for one comment", async () => {
      await withComments({ F01: "a" });

      fireEvent.click(analyzeButton());

      expect(await screen.findByText(/Hay 1 polígono con justificación/)).toBeTruthy();
    });

    it("changes nothing when the user cancels", async () => {
      const context = await withComments({ F01: "a" });

      fireEvent.click(analyzeButton());
      fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
      await settle();

      expect(analyzeLayers).not.toHaveBeenCalled();
      expect(context.setResultComments).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("keeps the comments when the analysis fails", async () => {
      const context = await withComments({ F01: "a" });
      vi.mocked(analyzeLayers).mockRejectedValue(new Error("down"));

      fireEvent.click(analyzeButton());
      fireEvent.click(await screen.findByRole("button", { name: "Analizar y descartar" }));

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(1));
      await settle();
      expect(context.setResultComments).not.toHaveBeenCalled();
    });

    it("analyses at once, with no dialog, when there are no comments", async () => {
      await withComments({});

      fireEvent.click(analyzeButton());

      expect(screen.queryByRole("dialog")).toBeNull();
      await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(1));
    });
  });

  it("keeps a pending draft through a recalculation", async () => {
    vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
    sessionStorage.setItem("monbo.selectedCountry", "CO");
    // GFW was analysed; on the page the user had picked TMF instead without
    // analysing; then GFW changed and the results were invalidated.
    const context = await renderPage({
      farmsData: farms,
      analysisOutdated: true,
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      analysisDraft: { polygonsSubset: "all", selectedMapIds: [2] },
    });

    // The recalculation re-runs what was analysed, not the draft...
    await waitFor(() => expect(analyzeLayers).toHaveBeenCalledWith(farms, [gfw], "CO"));
    await waitFor(() =>
      expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
        polygonsSubset: "valid",
        selectedMaps: [gfw],
        excludedFarms: [],
        countryAlerts: [],
      })
    );
    // ...and leaves the draft for the next visit to the page.
    expect(context.setAnalysisDraft).not.toHaveBeenCalled();
  });

  describe("leaves out the farms with a geometry error", () => {
    const analyse = async (overrides: Partial<DataContextValue>) => {
      vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);
      sessionStorage.setItem("monbo.selectedCountry", "CO");
      const context = await renderPage({
        territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
        ...overrides,
      });
      fireEvent.click(screen.getByRole("button", { name: "Analizar" }));
      return context;
    };
    const sentFarmIds = () =>
      vi.mocked(analyzeLayers).mock.calls[0][0].map(({ id }) => id);
    const geometryExclusion = {
      farmId: "F02",
      reason: { kind: "geometry", inconsistency: invalidGeometry("F02") },
    };
    const crossing = validationWith(
      {
        F01: FarmValidationStatus.VALID,
        F02: FarmValidationStatus.NOT_VALID,
        F03: FarmValidationStatus.VALID,
      },
      [invalidGeometry("F02")]
    );

    it("with all polygons chosen after a validation", async () => {
      const context = await analyse({
        polygonsValidationResults: crossing,
        analysisDraft: { polygonsSubset: "all", selectedMapIds: [1] },
      });

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalled());
      expect(sentFarmIds()).toEqual(["F01", "F03"]);
      await waitFor(() =>
        expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
          polygonsSubset: "all",
          selectedMaps: [gfw],
          excludedFarms: [geometryExclusion],
          countryAlerts: [],
        })
      );
      expect(validatePolygons).not.toHaveBeenCalled();
    });

    it("and an overlap with the valid polygons chosen", async () => {
      const context = await analyse({
        polygonsValidationResults: validationWith(
          {
            F01: FarmValidationStatus.VALID,
            F02: FarmValidationStatus.NOT_VALID,
            F03: FarmValidationStatus.NOT_VALID,
          },
          [overlapOf("F02", "F03")]
        ),
        analysisDraft: { polygonsSubset: "valid", selectedMapIds: [1] },
      });

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalled());
      expect(sentFarmIds()).toEqual(["F01"]);
      await waitFor(() =>
        expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
          polygonsSubset: "valid",
          selectedMaps: [gfw],
          excludedFarms: [
            { farmId: "F02", reason: { kind: "overlap" } },
            { farmId: "F03", reason: { kind: "overlap" } },
          ],
          countryAlerts: [],
        })
      );
    });

    it("on a direct entry, validating first without keeping the validation", async () => {
      vi.mocked(validatePolygons).mockResolvedValue(crossing);
      const context = await analyse({});

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalled());
      expect(validatePolygons).toHaveBeenCalledWith(farms, "CO", "deforestation-analysis");
      expect(sentFarmIds()).toEqual(["F01", "F03"]);
      await waitFor(() =>
        expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
          polygonsSubset: "valid",
          selectedMaps: [gfw],
          excludedFarms: [geometryExclusion],
          countryAlerts: [],
        })
      );
      expect(context.setPolygonsValidationResults).not.toHaveBeenCalled();
    });

    describe("records the country alerts of the analysed farms", () => {
      const outsideF01: CountryAlert = {
        type: "outside_declared_country",
        farmId: "F01",
        declaredCountry: "CO",
        detectedCountry: "PE",
      };
      const crossesF02: CountryAlert = {
        type: "crosses_border",
        farmId: "F02",
        declaredCountry: "CO",
        otherCountries: ["EC"],
      };

      it("keeps the analysed farm's alert and drops the excluded farm's", async () => {
        const context = await analyse({
          polygonsValidationResults: {
            ...crossing,
            countryAlerts: [outsideF01, crossesF02],
          },
          analysisDraft: { polygonsSubset: "all", selectedMapIds: [1] },
        });

        await waitFor(() =>
          expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
            polygonsSubset: "all",
            selectedMaps: [gfw],
            excludedFarms: [geometryExclusion],
            countryAlerts: [outsideF01],
          })
        );
      });

      it("takes them from the validation made for a direct entry", async () => {
        vi.mocked(validatePolygons).mockResolvedValue({
          ...crossing,
          countryAlerts: [outsideF01, crossesF02],
        });
        const context = await analyse({});

        await waitFor(() =>
          expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
            polygonsSubset: "valid",
            selectedMaps: [gfw],
            excludedFarms: [geometryExclusion],
            countryAlerts: [outsideF01],
          })
        );
      });
    });

    it("but sends overlapping farms on a direct entry", async () => {
      vi.mocked(validatePolygons).mockResolvedValue(
        validationWith(
          {
            F01: FarmValidationStatus.NOT_VALID,
            F02: FarmValidationStatus.NOT_VALID,
            F03: FarmValidationStatus.VALID,
          },
          [overlapOf("F01", "F02")]
        )
      );
      const context = await analyse({});

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalled());
      expect(sentFarmIds()).toEqual(["F01", "F02", "F03"]);
      await waitFor(() =>
        expect(context.setTerritorialAnalysisParams).toHaveBeenCalledWith({
          polygonsSubset: "valid",
          selectedMaps: [gfw],
          excludedFarms: [],
          countryAlerts: [],
        })
      );
    });

    it("without analysing when the direct-entry validation fails", async () => {
      vi.mocked(validatePolygons).mockRejectedValue(new Error("down"));
      const context = await analyse({});
      await settle();

      expect(analyzeLayers).not.toHaveBeenCalled();
      expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Analizar" })).toBeTruthy();
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "No se pudo hacer el análisis",
        type: "error",
      });
    });

    it("says why when the direct-entry validation is refused for too many overlaps", async () => {
      vi.mocked(validatePolygons).mockRejectedValue(
        new ValidatePolygonsRequestError({
          code: "too_many_overlaps",
          message: "Too many overlaps",
          params: { max: 5 },
        }),
      );
      await analyse({});
      await settle();

      expect(analyzeLayers).not.toHaveBeenCalled();
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "Hay demasiadas parcelas encimadas en un mismo lugar. Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.",
        type: "error",
      });
    });

    it("without analysing when every farm has one", async () => {
      vi.mocked(validatePolygons).mockResolvedValue(
        validationWith(
          {
            F01: FarmValidationStatus.NOT_VALID,
            F02: FarmValidationStatus.NOT_VALID,
            F03: FarmValidationStatus.NOT_VALID,
          },
          farms.map(({ id }) => invalidGeometry(id))
        )
      );
      const context = await analyse({});
      await settle();

      expect(analyzeLayers).not.toHaveBeenCalled();
      expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "Ningún polígono se puede analizar: todos tienen errores de geometría.",
        type: "error",
      });
      expect(screen.getByRole("button", { name: "Analizar" })).toBeTruthy();
    });
  });

  describe("the analysis run", () => {
    const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const analysisParams = {
      polygonsSubset: "valid" as const,
      selectedMaps: [gfw],
      excludedFarms: [],
      countryAlerts: [],
    };

    afterEach(() => vi.useRealTimers());

    const analyse = async () => {
      sessionStorage.setItem("monbo.selectedCountry", "CO");
      const context = await renderPage({
        polygonsValidationResults: validation,
        territorialAnalysisParams: analysisParams,
      });
      fireEvent.click(screen.getByRole("button", { name: "Analizar" }));
      return context;
    };

    it("is created once per successful analysis, with the instant it finished", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-01T19:32:00Z"));
      vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);

      const context = await analyse();

      await waitFor(() => expect(context.setAnalysisRun).toHaveBeenCalledTimes(1));
      expect(context.setAnalysisRun).toHaveBeenCalledWith({
        id: expect.stringMatching(UUID_V4),
        analyzedAt: "2026-12-01T19:32:00.000Z",
      });
    });

    it("is different for each analysis", async () => {
      vi.mocked(analyzeLayers).mockResolvedValue([makeMapResults(1, { F01: 0 })]);

      const first = await analyse();
      await waitFor(() => expect(first.setAnalysisRun).toHaveBeenCalledTimes(1));
      cleanup();
      const second = await analyse();
      await waitFor(() => expect(second.setAnalysisRun).toHaveBeenCalledTimes(1));

      expect(vi.mocked(first.setAnalysisRun).mock.calls[0][0]).not.toEqual(
        vi.mocked(second.setAnalysisRun).mock.calls[0][0]
      );
    });

    it("is not created when the analysis fails", async () => {
      vi.mocked(analyzeLayers).mockRejectedValue(new Error("down"));

      const context = await analyse();

      await waitFor(() => expect(openSnackbar).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })));
      expect(context.setAnalysisRun).not.toHaveBeenCalled();
    });

    it("is not created by a superseded response", async () => {
      const pending = deferred<ReturnType<typeof makeMapResults>[]>();
      vi.mocked(analyzeLayers).mockReturnValue(pending.promise);

      const context = await analyse();
      await waitFor(() => expect(analyzeLayers).toHaveBeenCalled());
      sessionStorage.setItem("monbo.selectedCountry", "PE");
      await act(async () => pending.resolve([makeMapResults(1, { F01: 0 })]));

      expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
      expect(context.setAnalysisRun).not.toHaveBeenCalled();
    });
  });

  describe("drops a request that is no longer current", () => {
    it("when the country changes while a direct entry validates", async () => {
      const validating = deferred<ValidateFarmsResponse>();
      vi.mocked(validatePolygons).mockReturnValue(validating.promise);
      sessionStorage.setItem("monbo.selectedCountry", "CO");
      const context = await renderPage({
        territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
      });

      fireEvent.click(screen.getByRole("button", { name: "Analizar" }));
      await waitFor(() => expect(validatePolygons).toHaveBeenCalled());
      sessionStorage.setItem("monbo.selectedCountry", "PE");
      await act(async () => validating.resolve(makeValidationResults({})));

      expect(analyzeLayers).not.toHaveBeenCalled();
      expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
    });

    it("runs again when a manual validation changes while it is pending", async () => {
      const pending = deferred<ReturnType<typeof makeMapResults>[]>();
      vi.mocked(analyzeLayers).mockReturnValue(pending.promise);
      sessionStorage.setItem("monbo.selectedCountry", "CO");
      const overlapping = (f02: FarmValidationStatus) =>
        validationWith(
          {
            F01: FarmValidationStatus.VALID,
            F02: f02,
            F03: FarmValidationStatus.NOT_VALID,
          },
          [overlapOf("F02", "F03")]
        );
      const i18n = await createTestI18n("es");
      const params: DataContextValue["territorialAnalysisParams"] = {
        polygonsSubset: "valid",
        selectedMaps: [gfw],
        excludedFarms: [],
        countryAlerts: [],
      };
      const { rerender } = render(
        pageTree(
          i18n,
          pageContext({
            polygonsValidationResults: overlapping(FarmValidationStatus.NOT_VALID),
            territorialAnalysisParams: params,
          })
        )
      );

      fireEvent.click(screen.getByRole("button", { name: "Analizar" }));
      await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(1));
      expect(vi.mocked(analyzeLayers).mock.calls[0][0].map(({ id }) => id)).toEqual(["F01"]);

      rerender(
        pageTree(
          i18n,
          pageContext({
            polygonsValidationResults: overlapping(FarmValidationStatus.VALID_MANUALLY),
            territorialAnalysisParams: params,
          })
        )
      );

      await waitFor(() => expect(analyzeLayers).toHaveBeenCalledTimes(2));
      expect(vi.mocked(analyzeLayers).mock.calls[1][0].map(({ id }) => id)).toEqual(["F01", "F02"]);
    });
  });

  describe("banner with geometry errors", () => {
    const five = ["CO-0001", "CO-0002", "CO-0003", "CO-0004", "CO-0005"].map((id) =>
      makeFarm({ id })
    );
    const crossingFive = validationWith(
      {
        "CO-0001": FarmValidationStatus.VALID,
        "CO-0002": FarmValidationStatus.VALID,
        "CO-0003": FarmValidationStatus.VALID,
        "CO-0004": FarmValidationStatus.VALID,
        "CO-0005": FarmValidationStatus.NOT_VALID,
      },
      [invalidGeometry("CO-0005")]
    );

    it("counts all polygons without the geometry errors and names them", async () => {
      await renderPage({
        farmsData: five,
        polygonsValidationResults: crossingFive,
        analysisDraft: { polygonsSubset: "all", selectedMapIds: [1] },
      });

      expect(isChosen("Todos (4)")).toBe(true);
      expect(screen.getByText("Usarás 4 polígonos de la validación.")).toBeTruthy();
      expect(screen.getByText(/CO-0005 queda fuera por un error de geometría\./)).toBeTruthy();
      // They can't be validated manually: no link, as for the valid subset
      expect(screen.queryByRole("button", { name: "Validarlo ahora" })).toBeNull();
    });

    it("still offers to validate the left-out polygons with the valid subset", async () => {
      await renderPage({ farmsData: five, polygonsValidationResults: crossingFive });

      expect(isChosen("Solo los válidos (4)")).toBe(true);
      expect(screen.getByRole("button", { name: "Validarlo ahora" })).toBeTruthy();
    });
  });

  it("sends the user to the upload when no polygons are loaded", async () => {
    await renderPage({ farmsData: null });

    expect(router.replace).toHaveBeenCalledWith("/territorial-analysis/upload-data");
    expect(screen.queryByRole("button", { name: "Analizar" })).toBeNull();
  });

  it("only informs which polygons it will use without a validation", async () => {
    await renderPage({
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    expect(
      screen.getByText(
        "Usarás 3 polígonos. No pasaron por la validación. Los que tengan errores de geometría quedarán fuera del análisis."
      )
    ).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(summary()).toBe("3 polígonos · 1 capa en 1 categoría");
  });

  it("shows the polygons where they were uploaded, or their validation", async () => {
    await renderPage({});
    fireEvent.click(screen.getByRole("button", { name: "Ver polígonos" }));
    expect(router.push).toHaveBeenLastCalledWith("/territorial-analysis/upload-data");

    cleanup();
    await renderPage({ polygonsValidationResults: validation });
    fireEvent.click(screen.getByRole("button", { name: "Ver polígonos" }));
    expect(router.push).toHaveBeenLastCalledWith("/polygons-validation");
  });

  it("says why Analizar is off when no layer is ticked", async () => {
    await renderPage({ analysisDraft: { polygonsSubset: "valid", selectedMapIds: [] } });

    const analyze = within(footer()).getByRole("button", { name: "Analizar" });
    expect(analyze).toHaveProperty("disabled", true);
    expect(
      document.getElementById(analyze.getAttribute("aria-describedby")!)?.textContent
    ).toBe("Elige al menos una capa.");

  });

  it("gives no reason once a layer is ticked", async () => {
    await renderPage({
      territorialAnalysisParams: { polygonsSubset: "valid", selectedMaps: [gfw], excludedFarms: [], countryAlerts: [] },
    });

    expect(within(footer()).queryByText("Elige al menos una capa.")).toBeNull();
    expect(within(footer()).getByRole("button", { name: "Analizar" })).toHaveProperty(
      "disabled",
      false
    );
  });

  it("goes back from the footer to the upload, or to the validation when there is one", async () => {
    await renderPage({});
    fireEvent.click(within(footer()).getByRole("button", { name: "Volver" }));
    expect(router.push).toHaveBeenLastCalledWith("/territorial-analysis/upload-data");

    cleanup();
    await renderPage({ polygonsValidationResults: validation });
    fireEvent.click(within(footer()).getByRole("button", { name: "Volver" }));
    expect(router.push).toHaveBeenLastCalledWith("/polygons-validation");
  });

  it("names three left-out polygons, then counts the rest", async () => {
    const many = ["A/1", "A2", "A3", "A4", "A5", "OK"].map((id) => makeFarm({ id }));
    await renderPage({
      farmsData: many,
      polygonsValidationResults: makeValidationResults({
        "A/1": FarmValidationStatus.NOT_VALID,
        A2: FarmValidationStatus.NOT_VALID,
        A3: FarmValidationStatus.NOT_VALID,
        A4: FarmValidationStatus.NOT_VALID,
        A5: FarmValidationStatus.NOT_VALID,
        OK: FarmValidationStatus.VALID,
      }),
    });

    expect(
      // Shown as text: an ID's "/" isn't escaped
      screen.getByText("A/1, A2, A3 y 2 más quedan fuera porque no pasaron la validación.")
    ).toBeTruthy();

    // With every polygon, none is left out
    fireEvent.click(screen.getByRole("radio", { name: "Todos (6)" }));
    expect(screen.queryByText(/quedan fuera/)).toBeNull();
  });

  it("moves the subset choice with the arrow keys", async () => {
    const context = await renderPage({ polygonsValidationResults: validation });

    fireEvent.keyDown(screen.getByRole("radiogroup"), { key: "ArrowRight" });

    expect(isChosen("Todos (3)")).toBe(true);
    expect(context.setAnalysisDraft).toHaveBeenLastCalledWith({
      polygonsSubset: "all",
      selectedMapIds: [],
    });
  });

  it("leaves the form usable when an outdated analysis had no layer left to recalculate", async () => {
    // TMF was analysed, then changed, then hidden: nothing to recalculate.
    await renderPage({
      availableMaps: [gfw, upra],
      analysisOutdated: true,
      territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [tmf], excludedFarms: [], countryAlerts: [] },
    });
    expect(screen.getByRole("button", { name: "Analizar" })).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: /Global Forest Watch/ }));
    await settle();

    // Still the form, not a "recalculating" screen with no request behind it
    expect(screen.getByRole("button", { name: "Analizar" })).toHaveProperty("disabled", false);
    expect(analyzeLayers).not.toHaveBeenCalled();
  });
});
