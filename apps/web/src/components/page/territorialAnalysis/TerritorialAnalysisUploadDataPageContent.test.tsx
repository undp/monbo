import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { DataContext, readFlowGeneration, type DataContextValue } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { generateFarmsData, ParseFarmsRequestError } from "@/api/farms";
import { analyzeLayers } from "@/api/layerAnalysis";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import { deferred } from "@/test/deferred";
import { router, setPathname } from "@/test/navigation";
import { makeFarm, makeMapResults, makeValidationResults } from "@/test/factories";
import { TerritorialAnalysisUploadDataPageContent } from "./TerritorialAnalysisUploadDataPageContent";

vi.mock("@/context/DataContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/context/DataContext")>();
  return { ...actual, readFlowGeneration: vi.fn(actual.readFlowGeneration) };
});
vi.mock("@/api/farms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/farms")>()),
  generateFarmsData: vi.fn(),
}));
vi.mock("@/api/layerAnalysis", () => ({ analyzeLayers: vi.fn() }));
// The upload step itself is covered elsewhere: here it only hands rows over.
vi.mock("@/components/page/uploadData/FarmsUploadStep", () => ({
  FarmsUploadStep: ({
    onSubmit,
    submitLabel,
  }: {
    onSubmit: (rows: unknown[]) => void;
    submitLabel: string;
  }) => (
    <button onClick={() => onSubmit([{ id: "new-1" }])}>{submitLabel}</button>
  ),
}));

const openSnackbar = vi.fn();

const renderPage = async (overrides: Partial<DataContextValue>) => {
  const context = makeDataContext({ selectedCountry: "CO", ...overrides });
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <SnackbarContext.Provider value={{ openSnackbar }}>
        <DataContext.Provider value={context}>
          <TerritorialAnalysisUploadDataPageContent />
        </DataContext.Provider>
      </SnackbarContext.Provider>
    </I18nextProvider>
  );
  return context;
};

const pressContinue = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Elegir capas" }));
  });

const pressInDialog = (name: string) =>
  act(async () => {
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
  });

const LIST_CHANGED_WITH_VALIDATION =
  "La lista cambió: si continúas, se borran la validación y el análisis. ¿Continuar?";
const LIST_CHANGED_ANALYSIS_ONLY =
  "La lista cambió: si continúas, se borra el análisis. ¿Continuar?";

describe("TerritorialAnalysisUploadDataPageContent", () => {
  it("uploads first on a direct entry, under stage 2's title", async () => {
    setPathname("/territorial-analysis/upload-data");
    await renderPage({ farmsData: null });

    expect(screen.getByRole("heading", { name: "Análisis territorial" })).toBeTruthy();
    expect(screen.getByText("Etapa 2 de 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Elegir capas" })).toBeTruthy();
    expect(
      screen.getByText("Sube polígonos ya validados para cruzarlos con capas.")
    ).toBeTruthy();
  });

  it("keeps the upload subtitle when farms are already loaded", async () => {
    await renderPage({ farmsData: [makeFarm({ id: "old" })] });

    expect(screen.getByText(/^Súbelos como prefieras\./)).toBeTruthy();
    expect(
      screen.queryByText("Sube polígonos ya validados para cruzarlos con capas.")
    ).toBeNull();
  });

  it("parses the list and goes to the layers, without analysing", async () => {
    const parsed = [makeFarm({ id: "new-1" })];
    vi.mocked(generateFarmsData).mockResolvedValue(parsed);
    const context = await renderPage({ farmsData: null, uploadSourcesRevision: 4 });

    await pressContinue();

    await waitFor(() => expect(context.setFarmsData).toHaveBeenCalled());
    expect(context.setFarmsSourcesRevision).toHaveBeenCalledWith(4);
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis/layers");
    expect(analyzeLayers).not.toHaveBeenCalled();
  });

  describe("the report the farms are parsed against", () => {
    const reports = [
      makeReport(defaultUploadFields),
      makeReport(defaultUploadFields, {
        id: "organico",
        builtin: false,
        name: { es: "Orgánico", en: "Organic" },
      }),
    ];

    it("sends the chosen report and records it once the farms arrive", async () => {
      vi.mocked(generateFarmsData).mockResolvedValue([makeFarm({ id: "new-1" })]);
      const context = await renderPage({
        farmsData: null,
        uploadReports: reports,
        selectedReportId: "organico",
      });

      await pressContinue();

      await waitFor(() => expect(context.setFarmsReportId).toHaveBeenCalledWith("organico"));
      expect(generateFarmsData).toHaveBeenLastCalledWith(
        expect.anything(),
        "es",
        expect.anything(),
        "organico"
      );
    });

    it("asks for the reports again when the chosen one was retired, and keeps the files", async () => {
      openSnackbar.mockClear();
      vi.mocked(generateFarmsData).mockRejectedValue(
        new ParseFarmsRequestError({
          code: "unknown_report",
          message: "Unknown report.",
          params: { farmId: "F01", report: "organico", country: "CO" },
        })
      );
      const refreshUploadReports = vi.fn().mockResolvedValue([reports[0]]);
      const context = await renderPage({
        farmsData: null,
        uploadReports: reports,
        selectedReportId: "organico",
        refreshUploadReports,
      });

      await pressContinue();

      await waitFor(() =>
        expect(openSnackbar).toHaveBeenCalledWith({
          message: expect.stringContaining("«Orgánico» ya no está disponible"),
          type: "error",
        })
      );
      expect(refreshUploadReports).toHaveBeenCalledTimes(1);
      const { message } = openSnackbar.mock.calls.at(-1)![0];
      expect(message).toContain("«EUDR»");
      expect(message).not.toContain("organico");
      expect(message).not.toMatch(/recarga/i);
      expect(context.setUploadSources).not.toHaveBeenCalled();
      expect(context.setFarmsData).not.toHaveBeenCalled();
    });

    it("sends no report, and records none, while the reports are unknown", async () => {
      vi.mocked(generateFarmsData).mockResolvedValue([makeFarm({ id: "new-1" })]);
      const context = await renderPage({ farmsData: null, uploadReports: null });

      await pressContinue();

      await waitFor(() => expect(context.setFarmsReportId).toHaveBeenCalledWith(null));
      expect(generateFarmsData).toHaveBeenLastCalledWith(
        expect.anything(),
        "es",
        expect.anything(),
        null
      );
    });

    it("records nothing when the flow started over during the request", async () => {
      const parsing = deferred<ReturnType<typeof makeFarm>[]>();
      vi.mocked(generateFarmsData).mockReturnValue(parsing.promise);
      const context = await renderPage({
        farmsData: null,
        uploadReports: reports,
        selectedReportId: "organico",
      });
      await pressContinue();

      vi.mocked(readFlowGeneration).mockReturnValue(readFlowGeneration() + 1);
      await act(async () => parsing.resolve([makeFarm({ id: "new-1" })]));

      expect(context.setFarmsData).not.toHaveBeenCalled();
      expect(context.setFarmsReportId).not.toHaveBeenCalled();
      vi.mocked(readFlowGeneration).mockReset();
    });
  });

  it("asks before dropping the results of the earlier farms, then drops them", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue([makeFarm({ id: "new-1" })]);
    const context = await renderPage({
      farmsData: [makeFarm({ id: "old" })],
      // The farms were parsed from an earlier version of the list
      farmsSourcesRevision: 2,
      uploadSourcesRevision: 3,
      polygonsValidationResults: makeValidationResults({}),
      territorialAnalysisResults: [makeMapResults(1, { old: 0 })],
    });

    await pressContinue();

    expect(screen.getByRole("dialog", { name: "Se borrará el análisis" })).toBeTruthy();
    expect(screen.getByText(LIST_CHANGED_WITH_VALIDATION)).toBeTruthy();
    expect(generateFarmsData).not.toHaveBeenCalled();
    expect(context.setFarmsData).not.toHaveBeenCalled();

    await pressInDialog("Continuar");

    await waitFor(() => expect(context.setFarmsData).toHaveBeenCalled());
    expect(context.setPolygonsValidationResults).toHaveBeenCalledWith(null);
    expect(context.setTerritorialAnalysisResults).toHaveBeenCalledWith(null);
    expect(context.setResultComments).toHaveBeenCalledWith({});
    expect(context.setAnalysisOutdated).toHaveBeenCalledWith(false);
    expect(context.setReportGenerationParams).toHaveBeenCalledWith(
      expect.objectContaining({ seeded: false, selectedFarms: [] })
    );
    // The layers and the subset chosen stay
    expect(context.setAnalysisDraft).not.toHaveBeenCalled();
  });

  it("keeps everything when the user cancels the dialog", async () => {
    const context = await renderPage({
      farmsData: [makeFarm({ id: "old" })],
      farmsSourcesRevision: 2,
      uploadSourcesRevision: 3,
      polygonsValidationResults: makeValidationResults({}),
      territorialAnalysisResults: [makeMapResults(1, { old: 0 })],
    });

    await pressContinue();
    await pressInDialog("Cancelar");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(generateFarmsData).not.toHaveBeenCalled();
    expect(context.setFarmsData).not.toHaveBeenCalled();
    expect(context.setPolygonsValidationResults).not.toHaveBeenCalled();
    expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
    expect(context.setResultComments).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("says only the analysis is deleted when there is no validation", async () => {
    await renderPage({
      farmsData: [makeFarm({ id: "old" })],
      farmsSourcesRevision: 2,
      uploadSourcesRevision: 3,
      polygonsValidationResults: null,
      territorialAnalysisResults: [makeMapResults(1, { old: 0 })],
    });

    await pressContinue();

    expect(screen.getByText(LIST_CHANGED_ANALYSIS_ONLY)).toBeTruthy();
    expect(screen.queryByText(LIST_CHANGED_WITH_VALIDATION)).toBeNull();
  });

  it("parses a changed list at once when no analysis exists", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue([makeFarm({ id: "new-1" })]);
    const context = await renderPage({
      farmsData: [makeFarm({ id: "old" })],
      farmsSourcesRevision: 2,
      uploadSourcesRevision: 3,
      polygonsValidationResults: makeValidationResults({}),
      territorialAnalysisResults: null,
    });

    await pressContinue();

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(context.setFarmsData).toHaveBeenCalled());
    expect(context.setPolygonsValidationResults).toHaveBeenCalledWith(null);
  });

  it("keeps the farms and their results when the list didn't change", async () => {
    const context = await renderPage({
      farmsData: [makeFarm({ id: "old" })],
      farmsSourcesRevision: 3,
      uploadSourcesRevision: 3,
      polygonsValidationResults: makeValidationResults({}),
      territorialAnalysisResults: [makeMapResults(1, { old: 0 })],
    });

    await pressContinue();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(generateFarmsData).not.toHaveBeenCalled();
    expect(context.setFarmsData).not.toHaveBeenCalled();
    expect(context.setPolygonsValidationResults).not.toHaveBeenCalled();
    expect(context.setTerritorialAnalysisResults).not.toHaveBeenCalled();
    expect(context.setResultComments).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/territorial-analysis/layers");
  });

  it("stays on the list when the parser rejects it", async () => {
    vi.mocked(generateFarmsData).mockRejectedValue(new Error("bad file"));
    const context = await renderPage({ farmsData: null });

    await pressContinue();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Elegir capas" })).toBeTruthy()
    );
    expect(context.setFarmsData).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("says which farm the parser refused and why", async () => {
    openSnackbar.mockClear();
    vi.mocked(generateFarmsData).mockRejectedValue(
      new ParseFarmsRequestError({
        code: "open_ring",
        message: "Farm OPEN-RING-01: the polygon ring is not closed.",
        params: { farmId: "OPEN-RING-01" },
      })
    );
    await renderPage({ farmsData: null });

    await pressContinue();

    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "El polígono de la parcela OPEN-RING-01 no está cerrado: la última coordenada debe ser igual a la primera.",
        type: "error",
      })
    );
  });

  it("keeps the generic text when the parser fails without a refusal", async () => {
    openSnackbar.mockClear();
    vi.mocked(generateFarmsData).mockRejectedValue(new Error("Error on parse farms"));
    await renderPage({ farmsData: null });

    await pressContinue();

    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "No se pudieron procesar los datos de las parcelas",
        type: "error",
      })
    );
  });
});
