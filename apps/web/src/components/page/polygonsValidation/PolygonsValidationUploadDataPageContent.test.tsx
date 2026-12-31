import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateFarmsData, ParseFarmsRequestError } from "@/api/farms";
import { validatePolygons } from "@/api/polygonValidation";
import { ValidatePolygonsRequestError } from "@/utils/validationRefusal";
import { DataContext, readFlowGeneration, type DataContextValue } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { FarmData } from "@/interfaces/Farm";
import type {
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { makeFarm, makeMapResults } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { deferred } from "@/test/deferred";
import { router } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import type { UploadSource } from "@/utils/uploadSources";
import { PolygonsValidationUploadDataPageContent } from "./PolygonsValidationUploadDataPageContent";

vi.mock("@/context/DataContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/context/DataContext")>();
  return { ...actual, readFlowGeneration: vi.fn(actual.readFlowGeneration) };
});
vi.mock("@/api/farms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/farms")>()),
  generateFarmsData: vi.fn(),
}));
vi.mock("@/api/polygonValidation", () => ({ validatePolygons: vi.fn() }));
// The upload step itself is covered elsewhere: here it only hands rows over.
vi.mock("@/components/page/uploadData/FarmsUploadStep", () => ({
  FarmsUploadStep: ({ onSubmit }: { onSubmit: (rows: unknown[]) => void }) => (
    <button onClick={() => onSubmit([{ id: "A" }])}>upload</button>
  ),
}));

/** A point farm whose geometry is its letter: the same farm across parses. */
const farm = (id: string) =>
  makeFarm({
    id,
    polygon: {
      type: "point",
      areaEstimated: false,
      area: 10000,
      details: { center: { lat: id.charCodeAt(0), lng: 0 }, radius: 56 },
    },
  });

const overlap = (a: string, b: string): InconsistentPolygonData => ({
  type: "overlap",
  farmIds: [a, b],
  data: {
    area: 100,
    center: { lat: 0, lng: 0 },
    parts: [],
    percentage: 0.1,
    criticality: "MEDIUM",
  },
});

// A validated manually over B; the user goes back and adds N, away from both
const BEFORE: ValidateFarmsResponse = {
  farmResults: [
    { farmId: "A", status: "VALID_MANUALLY" },
    { farmId: "B", status: "NOT_VALID" },
  ],
  countryAlerts: [],
  inconsistencies: [overlap("A", "B")],
};
const AFTER: ValidateFarmsResponse = {
  farmResults: [
    { farmId: "A", status: "NOT_VALID" },
    { farmId: "B", status: "NOT_VALID" },
    { farmId: "N", status: "VALID" },
  ],
  countryAlerts: [],
  inconsistencies: [overlap("A", "B")],
};

const setFarmsSourcesRevision = vi.fn();
const setReportGenerationParams = vi.fn();
const setResultComments = vi.fn();
const openSnackbar = vi.fn();
const setTerritorialAnalysisResults = vi.fn();

/** The page over real farms and results state, as the flow keeps them. */
const Harness = ({
  withAnalysis = false,
  overrides = {},
}: {
  withAnalysis?: boolean;
  overrides?: Partial<DataContextValue>;
}) => {
  const [farms, setFarms] = useState<FarmData[] | null>([farm("A"), farm("B")]);
  const [results, setResults] = useState<ValidateFarmsResponse | null>(BEFORE);
  return (
    <>
      {/* The flow state, for the assertions */}
      <output data-testid="state">
        {JSON.stringify({ farms: farms?.map(({ id }) => id) ?? null, results })}
      </output>
      <SnackbarContext.Provider value={{ openSnackbar }}>
      <DataContext.Provider
        value={makeDataContext({
          selectedCountry: "CO",
          farmsData: farms,
          setFarmsData: setFarms,
          polygonsValidationResults: results,
          setPolygonsValidationResults: setResults,
          // Back from "Agregar más polígonos": the flow's list is there
          uploadSources: [{ kind: "manual", key: "k" } as UploadSource],
          uploadSourcesRevision: 7,
          setFarmsSourcesRevision,
          setReportGenerationParams,
          setResultComments,
          territorialAnalysisResults: withAnalysis
            ? [makeMapResults(1, { A: 0, B: 0 })]
            : null,
          setTerritorialAnalysisResults,
          ...overrides,
        })}
      >
        <PolygonsValidationUploadDataPageContent />
      </DataContext.Provider>
      </SnackbarContext.Provider>
    </>
  );
};

const renderPage = async (
  withAnalysis = false,
  overrides: Partial<DataContextValue> = {}
) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <Harness withAnalysis={withAnalysis} overrides={overrides} />
    </I18nextProvider>
  );
};

const upload = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "upload" }));
  });

const pressInDialog = (name: string) =>
  act(async () => {
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
  });

const flowState = (): {
  farms: string[] | null;
  results: ValidateFarmsResponse | null;
} => JSON.parse(screen.getByTestId("state").textContent!);

const statusOf = (farmId: string) =>
  flowState().results?.farmResults.find((result) => result.farmId === farmId)
    ?.status;

describe("PolygonsValidationUploadDataPageContent", () => {
  afterEach(() => {
    sessionStorage.removeItem("monbo.selectedCountry");
    vi.mocked(readFlowGeneration).mockReset();
  });

  beforeEach(() => {
    // The harness context says CO; the store is what the page reads back
    sessionStorage.setItem("monbo.selectedCountry", "CO");
    openSnackbar.mockClear();
    setTerritorialAnalysisResults.mockClear();
    vi.mocked(generateFarmsData).mockResolvedValue([farm("A"), farm("B"), farm("N")]);
  });

  it("doesn't validate on entry when the flow's list is there", async () => {
    await renderPage();

    expect(validatePolygons).not.toHaveBeenCalled();
    expect(statusOf("A")).toBe("VALID_MANUALLY");
  });

  it("doesn't validate on entry the farms uploaded on stage 2", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider
          value={makeDataContext({
            selectedCountry: "CO",
            farmsData: [farm("A"), farm("B")],
            polygonsValidationResults: null,
            // The case the removed effect validated: farms, and no list
            uploadSources: [],
          })}
        >
          <PolygonsValidationUploadDataPageContent />
        </DataContext.Provider>
      </I18nextProvider>
    );

    expect(validatePolygons).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "upload" })).toBeTruthy();
  });

  it("remembers which list the farms were parsed from", async () => {
    vi.mocked(validatePolygons).mockResolvedValue(AFTER);
    await renderPage();

    await upload();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(setFarmsSourcesRevision).toHaveBeenCalledWith(7);
    // The report page starts again from every new farm
    expect(setReportGenerationParams).toHaveBeenCalledWith(
      expect.objectContaining({ seeded: false, selectedFarms: [] })
    );
  });

  it("parses against the chosen report and records it with the farms", async () => {
    vi.mocked(validatePolygons).mockResolvedValue(AFTER);
    const setFarmsReportId = vi.fn();
    await renderPage(false, {
      uploadReports: [
        makeReport(defaultUploadFields),
        makeReport(defaultUploadFields, {
          id: "organico",
          builtin: false,
          name: { es: "Orgánico", en: "Organic" },
        }),
      ],
      selectedReportId: "organico",
      setFarmsReportId,
    });

    await upload();

    expect(generateFarmsData).toHaveBeenCalledWith(
      expect.anything(),
      "es",
      expect.anything(),
      "organico"
    );
    expect(setFarmsReportId).toHaveBeenCalledWith("organico");
  });

  it("asks for the reports again when the chosen one was retired, and keeps the farms", async () => {
    vi.mocked(generateFarmsData).mockRejectedValue(
      new ParseFarmsRequestError({
        code: "unknown_report",
        message: "Unknown report.",
        params: { farmId: "F01", report: "organico", country: "CO" },
      })
    );
    const refreshUploadReports = vi
      .fn()
      .mockResolvedValue([makeReport(defaultUploadFields)]);
    const setUploadSources = vi.fn();
    await renderPage(false, {
      uploadReports: [
        makeReport(defaultUploadFields),
        makeReport(defaultUploadFields, {
          id: "organico",
          builtin: false,
          name: { es: "Orgánico", en: "Organic" },
        }),
      ],
      selectedReportId: "organico",
      refreshUploadReports,
      setUploadSources,
    });

    await upload();

    expect(refreshUploadReports).toHaveBeenCalledTimes(1);
    const { message } = openSnackbar.mock.calls.at(-1)![0];
    expect(message).toContain("«Orgánico» ya no está disponible");
    expect(message).toContain("«EUDR»");
    expect(message).not.toContain("organico");
    expect(setUploadSources).not.toHaveBeenCalled();
    expect(flowState().farms).toEqual(["A", "B"]);
  });

  it("asks before validating again over an analysis, and does so on confirm", async () => {
    vi.mocked(validatePolygons).mockResolvedValue(AFTER);
    await renderPage(true);

    await upload();

    expect(screen.getByRole("dialog", { name: "Se borrará el análisis" })).toBeTruthy();
    expect(
      screen.getByText("Si validas de nuevo, se borra el análisis. ¿Continuar?")
    ).toBeTruthy();
    expect(generateFarmsData).not.toHaveBeenCalled();

    await pressInDialog("Continuar");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(generateFarmsData).toHaveBeenCalledTimes(1);
    expect(validatePolygons).toHaveBeenCalled();
    expect(setTerritorialAnalysisResults).toHaveBeenCalledWith(null);
    expect(flowState().farms).toEqual(["A", "B", "N"]);
  });

  it("changes nothing when the user cancels the dialog", async () => {
    await renderPage(true);

    await upload();
    await pressInDialog("Cancelar");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(generateFarmsData).not.toHaveBeenCalled();
    expect(validatePolygons).not.toHaveBeenCalled();
    expect(setTerritorialAnalysisResults).not.toHaveBeenCalled();
    expect(flowState().farms).toEqual(["A", "B"]);
    expect(statusOf("A")).toBe("VALID_MANUALLY");
  });

  it("keeps a manual validation where nothing new overlaps it", async () => {
    vi.mocked(validatePolygons).mockResolvedValue(AFTER);
    await renderPage();

    await upload();

    expect(statusOf("A")).toBe("VALID_MANUALLY");
    expect(statusOf("N")).toBe("VALID");
  });

  it("says which farm the parser refused and why", async () => {
    vi.mocked(generateFarmsData).mockRejectedValue(
      new ParseFarmsRequestError({
        code: "open_ring",
        message: "Farm OPEN-RING-01: the polygon ring is not closed.",
        params: { farmId: "OPEN-RING-01" },
      })
    );
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message:
        "El polígono de la parcela OPEN-RING-01 no está cerrado: la última coordenada debe ser igual a la primera.",
      type: "error",
    });
  });

  it("shows the coordinates of a refusal that the API sends as numbers", async () => {
    vi.mocked(generateFarmsData).mockRejectedValue(
      new ParseFarmsRequestError({
        code: "coordinates_out_of_range",
        message: "Farm F-DEMO-02: coordinates out of range.",
        params: { farmId: "F-DEMO-02", lng: -184.37, lat: 10.14 },
      })
    );
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message: expect.stringMatching(/F-DEMO-02.*-184\.37.*10\.14/),
      type: "error",
    });
  });

  it("keeps the generic text when the parser fails without a refusal", async () => {
    vi.mocked(generateFarmsData).mockRejectedValue(new Error("Error on parse farms"));
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message: "No se pudieron procesar los datos de las parcelas",
      type: "error",
    });
  });

  it("says why when the validation is refused for too many overlaps", async () => {
    vi.mocked(validatePolygons).mockRejectedValueOnce(
      new ValidatePolygonsRequestError({
        code: "too_many_overlaps",
        message: "Too many overlaps",
        params: { max: 5 },
      }),
    );
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message:
        "Hay demasiadas parcelas encimadas en un mismo lugar. Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.",
      type: "error",
    });
  });

  it("shows no earlier results on the new farms when the validation fails, and a retry keeps the manual validation", async () => {
    vi.mocked(validatePolygons).mockRejectedValueOnce(new Error("offline"));
    await renderPage();

    await upload();

    // The new farms are set, without the results of the earlier ones
    expect(flowState().farms).toEqual(["A", "B", "N"]);
    expect(flowState().results).toBeNull();
    // ...nor their comments
    expect(setResultComments).toHaveBeenCalledWith({});

    vi.mocked(validatePolygons).mockResolvedValueOnce(AFTER);
    await upload();

    expect(statusOf("A")).toBe("VALID_MANUALLY");
  });

  it("sums up the validation in one notice, counting farms", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue(
      ["A", "B", "C", "N"].map(farm)
    );
    vi.mocked(validatePolygons).mockResolvedValue({
      farmResults: [
        { farmId: "A", status: "NOT_VALID" },
        { farmId: "B", status: "NOT_VALID" },
        { farmId: "C", status: "NOT_VALID" },
        { farmId: "N", status: "VALID" },
      ],
      countryAlerts: [],
      inconsistencies: [overlap("A", "B"), overlap("A", "C")],
    });
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message: "Validación lista: 1 listo, 3 por revisar",
      type: "info",
    });
    const messages = openSnackbar.mock.calls.map(([{ message }]) => message);
    expect(messages.filter((message) => /^Validación lista/.test(message))).toHaveLength(1);
    expect(messages).not.toContain("Datos analizados correctamente");
    expect(messages.some((message) => /Se encontr/.test(message))).toBe(false);
  });

  it("counts a farm with an overlap and a geometry error once in the notice", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue(["A", "B", "N"].map(farm));
    vi.mocked(validatePolygons).mockResolvedValue({
      farmResults: [
        { farmId: "A", status: "NOT_VALID" },
        { farmId: "B", status: "NOT_VALID" },
        { farmId: "N", status: "VALID" },
      ],
      countryAlerts: [],
      inconsistencies: [
        overlap("A", "B"),
        { type: "empty_polygon", farmIds: ["A"], data: null },
      ],
    });
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message: "Validación lista: 1 listo, 2 por revisar",
      type: "info",
    });
  });

  it("says the validation is done when nothing needs a review", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue(
      ["A", "B", "N"].map(farm)
    );
    vi.mocked(validatePolygons).mockResolvedValue({
      farmResults: ["A", "B", "N"].map((farmId) => ({ farmId, status: "VALID" })),
      countryAlerts: [],
      inconsistencies: [],
    });
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledTimes(1);
    expect(openSnackbar).toHaveBeenCalledWith({
      message: "Validación lista: 3 listos",
      type: "success",
    });
  });

  it("keeps the dropped manual validations as their own warning", async () => {
    vi.mocked(generateFarmsData).mockResolvedValue(
      ["A", "B", "C"].map(farm)
    );
    // A, validated manually over B before, now also overlaps C
    vi.mocked(validatePolygons).mockResolvedValue({
      farmResults: ["A", "B", "C"].map((farmId) => ({
        farmId,
        status: "NOT_VALID",
      })),
      countryAlerts: [],
      inconsistencies: [overlap("A", "B"), overlap("A", "C")],
    });
    await renderPage();

    await upload();

    expect(openSnackbar).toHaveBeenCalledWith({
      message: expect.stringContaining("Se quitó 1 validación manual"),
      type: "warning",
    });
  });

  it("validates for the country the farms were parsed with when it changed during the parse", async () => {
    const parsing = deferred<FarmData[]>();
    vi.mocked(generateFarmsData).mockReturnValue(parsing.promise);
    vi.mocked(validatePolygons).mockResolvedValue(AFTER);
    await renderPage();
    await upload();

    sessionStorage.setItem("monbo.selectedCountry", "EC");
    await act(async () =>
      parsing.resolve([farm("A"), farm("B"), farm("N")])
    );

    expect(validatePolygons).toHaveBeenCalledWith(expect.anything(), "EC");
    expect(statusOf("N")).toBe("VALID");
    expect(router.push).toHaveBeenCalledWith("/polygons-validation");
    expect(openSnackbar).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("Cambiaste el país"),
      })
    );
  });

  describe("a validation that answers after the flow moved on", () => {
    const startPending = async () => {
      const pending = deferred<ValidateFarmsResponse>();
      vi.mocked(validatePolygons).mockReturnValue(pending.promise);
      await renderPage();
      await upload();
      await vi.waitFor(() =>
        expect(validatePolygons).toHaveBeenCalledWith(expect.anything(), "CO")
      );
      expect(screen.queryByRole("button", { name: "upload" })).toBeNull();
      return pending;
    };

    const expectDropped = () => {
      expect(flowState().results).toBeNull();
      expect(router.push).not.toHaveBeenCalledWith("/polygons-validation");
      expect(screen.getByRole("button", { name: "upload" })).toBeTruthy();
    };

    it("drops a validation that answers after the country changed", async () => {
      const pending = await startPending();

      sessionStorage.setItem("monbo.selectedCountry", "EC");
      await act(async () => pending.resolve(AFTER));

      expectDropped();
      expect(openSnackbar).toHaveBeenCalledWith({
        type: "info",
        message: expect.stringContaining("Cambiaste el país a Ecuador"),
      });
      expect(openSnackbar).toHaveBeenCalledTimes(1);
    });

    it("drops a validation that answers after the flow was started over", async () => {
      const pending = await startPending();

      vi.mocked(readFlowGeneration).mockReturnValue(readFlowGeneration() + 1);
      await act(async () => pending.resolve(AFTER));

      expectDropped();
      expect(openSnackbar).not.toHaveBeenCalled();
    });
  });
});
