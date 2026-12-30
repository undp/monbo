import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import { ReportContext } from "@/context/ReportContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { MapLayerChangedError } from "@/api/layerAnalysis";
import { sendUsageEvent } from "@/api/usageEvents";
import { ReportPdfWorkerTerminatedError } from "@/workers/reportPdfClient";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { makeFarm } from "@/test/factories";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import { useReportShare } from "./useReportShare";

vi.mock("@/api/usageEvents", () => ({ sendUsageEvent: vi.fn() }));

type ReportContextValue = React.ContextType<typeof ReportContext>;

const openSnackbar = vi.fn();
const onShared = vi.fn();
const getCompleteReport = vi.fn();
const invalidateAnalysis = vi.fn();
const nav = navigator as unknown as Record<string, unknown>;
const original = { share: nav.share, canShare: nav.canShare };

const stubNavigator = (share: unknown, canShare: unknown) => {
  Object.defineProperty(navigator, "share", { configurable: true, value: share });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: canShare });
};

const renderShare = async (
  enabled = true,
  context: Partial<React.ContextType<typeof DataContext>> = {}
) => {
  const i18n = await createTestI18n("es");
  const data = makeDataContext({
    selectedCountry: "CR",
    invalidateAnalysis,
    reportGenerationParams: {
      seeded: true,
      selectedMaps: [],
      selectedFarms: [makeFarm({ id: "a" }), makeFarm({ id: "b" }), makeFarm({ id: "c" })],
      downloadType: null,
    },
    ...context,
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <SnackbarContext.Provider value={{ openSnackbar }}>
        <DataContext.Provider value={data}>
          <ReportContext.Provider
            value={{ getCompleteReport } as unknown as ReportContextValue}
          >
            {children}
          </ReportContext.Provider>
        </DataContext.Provider>
      </SnackbarContext.Provider>
    </I18nextProvider>
  );
  return renderHook(() => useReportShare({ enabled, onShared }), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  getCompleteReport.mockResolvedValue(new Blob(["pdf"]));
});

afterEach(() => {
  Object.defineProperty(navigator, "share", { configurable: true, value: original.share });
  Object.defineProperty(navigator, "canShare", {
    configurable: true,
    value: original.canShare,
  });
});

describe("useReportShare", () => {
  it("prepares monbo-report.pdf and is ready when the browser can share it", async () => {
    const canShare = vi.fn(() => true);
    stubNavigator(vi.fn(), canShare);

    const { result } = await renderShare();

    expect(result.current.status).toBe("preparing");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    const [{ files }] = canShare.mock.calls[0] as unknown as [{ files: File[] }];
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("monbo-report.pdf");
    expect(files[0].type).toBe("application/pdf");
  });

  it("is off when the browser can't share the file", async () => {
    stubNavigator(vi.fn(), vi.fn(() => false));

    const { result } = await renderShare();

    await waitFor(() => expect(getCompleteReport).toHaveBeenCalled());
    await waitFor(() => expect(result.current.status).toBe("off"));
  });

  it("never prepares without navigator.share or when disabled", async () => {
    stubNavigator(undefined, vi.fn(() => true));
    const without = await renderShare();
    expect(without.result.current.status).toBe("off");

    stubNavigator(vi.fn(), vi.fn(() => true));
    const disabled = await renderShare(false);
    expect(disabled.result.current.status).toBe("off");

    expect(getCompleteReport).not.toHaveBeenCalled();
  });

  it("shares in the same tap, then reports it and calls onShared", async () => {
    let finish: () => void = () => {};
    const share = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    stubNavigator(share, vi.fn(() => true));
    const { result } = await renderShare();
    await waitFor(() => expect(result.current.status).toBe("ready"));

    act(() => result.current.share());

    expect(share).toHaveBeenCalledOnce();
    expect(sendUsageEvent).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_shared", outcome: "ok", farms: 3 },
      "CR"
    );
    expect(onShared).toHaveBeenCalledOnce();
  });

  it("names the report type of the loaded farms", async () => {
    const share = vi.fn(() => Promise.resolve());
    stubNavigator(share, vi.fn(() => true));
    const { result } = await renderShare(true, {
      uploadReports: [
        makeReport(defaultUploadFields),
        makeReport(defaultUploadFields, { id: "organico", builtin: false }),
      ],
      farmsReportId: "organico",
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(async () => result.current.share());

    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_shared", outcome: "ok", farms: 3, report: "organico" },
      "CR"
    );
  });

  it("stays silent when the share sheet is closed", async () => {
    const share = vi.fn(() => Promise.reject(new DOMException("x", "AbortError")));
    stubNavigator(share, vi.fn(() => true));
    const { result } = await renderShare();
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(async () => result.current.share());

    expect(openSnackbar).not.toHaveBeenCalled();
    expect(sendUsageEvent).not.toHaveBeenCalled();
    expect(onShared).not.toHaveBeenCalled();
  });

  it("shows a message and reports an error for any other failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const share = vi.fn(() => Promise.reject(new Error("x")));
    stubNavigator(share, vi.fn(() => true));
    const { result } = await renderShare();
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(async () => result.current.share());

    expect(openSnackbar).toHaveBeenCalledWith({
      message: "No se pudo compartir el reporte",
      type: "error",
    });
    expect(sendUsageEvent).toHaveBeenCalledWith(
      { type: "report_shared", outcome: "error", farms: 3 },
      "CR"
    );
    expect(onShared).not.toHaveBeenCalled();
  });

  it("asks to re-run the analysis when a layer changed, and hides the button", async () => {
    stubNavigator(vi.fn(), vi.fn(() => true));
    getCompleteReport.mockRejectedValue(new MapLayerChangedError());

    const { result } = await renderShare();

    await waitFor(() => expect(invalidateAnalysis).toHaveBeenCalledOnce());
    expect(result.current.status).toBe("off");
  });

  it("hides the button, silently, when the page goes away or the render fails", async () => {
    stubNavigator(vi.fn(), vi.fn(() => true));
    getCompleteReport.mockRejectedValue(new ReportPdfWorkerTerminatedError());
    const terminated = await renderShare();
    await waitFor(() => expect(getCompleteReport).toHaveBeenCalled());
    await waitFor(() => expect(terminated.result.current.status).toBe("off"));

    getCompleteReport.mockRejectedValue(new Error("boom"));
    const failed = await renderShare();
    await waitFor(() => expect(getCompleteReport).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(failed.result.current.status).toBe("off"));

    expect(openSnackbar).not.toHaveBeenCalled();
    expect(invalidateAnalysis).not.toHaveBeenCalled();
  });
});
