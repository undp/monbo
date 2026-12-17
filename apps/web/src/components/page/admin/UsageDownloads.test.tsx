import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { saveAs } from "file-saver";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { downloadAdminUsageEvents, type UsageReport } from "@/api/adminUsage";
import { sendUsageEvent } from "@/api/usageEvents";
import { renderUsageReportPdf } from "@/utils/report/usage/render";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { createTestI18n } from "@/test/i18n";
import { UsageDownloads, usageEventsFileName } from "./UsageDownloads";

vi.mock("@/api/adminUsage", () => ({ downloadAdminUsageEvents: vi.fn() }));
vi.mock("file-saver", () => ({ saveAs: vi.fn() }));
vi.mock("@/api/usageEvents", () => ({ sendUsageEvent: vi.fn() }));
vi.mock("@/utils/report/usage/render", () => ({
  renderUsageReportPdf: vi.fn(),
}));

const usage = { from: "2026-11-02", to: "2026-11-29" } as UsageReport;

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };

const renderDownloads = async (disabled = false, report: UsageReport | null = usage) => {
  const i18n = await createTestI18n("en");
  render(
    <I18nextProvider i18n={i18n}>
      <AdminSessionContext.Provider
        value={{
          session,
          ready: true,
          login: vi.fn(),
          logout: vi.fn(),
          withToken: (call) => call("token"),
        }}
      >
        <UsageDownloads
          from="2026-11-01"
          to="2026-11-30"
          country="PE"
          disabled={disabled}
          report={report}
          countryName={(code) => code}
        />
      </AdminSessionContext.Provider>
    </I18nextProvider>
  );
  return screen.getByRole("button", { name: "Download events (CSV)" });
};
const pdfButton = () =>
  screen.getByRole("button", { name: "Download report (PDF)" }) as HTMLButtonElement;

beforeEach(() => {
  vi.mocked(downloadAdminUsageEvents).mockReset();
  vi.mocked(saveAs).mockReset();
  vi.mocked(sendUsageEvent).mockReset();
  vi.mocked(renderUsageReportPdf).mockReset();
});

describe("usageEventsFileName", () => {
  it("names the range, and the country when there is one", () => {
    expect(usageEventsFileName("2026-11-01", "2026-11-30", null)).toBe(
      "monbo-usage-events_2026-11-01_2026-11-30.csv"
    );
    expect(usageEventsFileName("2026-11-01", "2026-11-30", "PE")).toBe(
      "monbo-usage-events_2026-11-01_2026-11-30_PE.csv"
    );
  });
});

describe("UsageDownloads", () => {
  it("downloads the events of the range and country and saves the file", async () => {
    const blob = new Blob(["a,b"]);
    vi.mocked(downloadAdminUsageEvents).mockResolvedValue(blob);
    const button = await renderDownloads();

    fireEvent.click(button);

    await waitFor(() =>
      expect(saveAs).toHaveBeenCalledWith(
        blob,
        "monbo-usage-events_2026-11-01_2026-11-30_PE.csv"
      )
    );
    expect(downloadAdminUsageEvents).toHaveBeenCalledWith(
      "token",
      "2026-11-01",
      "2026-11-30",
      "PE"
    );
  });

  it("shows an error, saves nothing and enables the button again when it fails", async () => {
    vi.mocked(downloadAdminUsageEvents).mockRejectedValue(new Error("boom"));
    const button = await renderDownloads();

    fireEvent.click(button);

    expect(
      await screen.findByText("The events couldn't be downloaded. Try again.")
    ).toBeTruthy();
    expect(saveAs).not.toHaveBeenCalled();
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });

  it("is disabled when told so", async () => {
    const button = await renderDownloads(true);
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("is disabled while a download runs, so a second click does nothing", async () => {
    let finish: (blob: Blob) => void = () => {};
    vi.mocked(downloadAdminUsageEvents).mockReturnValue(
      new Promise<Blob>((resolve) => {
        finish = resolve;
      })
    );
    const button = await renderDownloads();

    fireEvent.click(button);
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(true));
    fireEvent.click(button);
    expect(downloadAdminUsageEvents).toHaveBeenCalledTimes(1);

    finish(new Blob(["x"]));
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  });

  describe("the PDF report", () => {
    it("renders the report on screen and saves it under the range's name, without a usage event", async () => {
      const blob = new Blob(["%PDF"]);
      vi.mocked(renderUsageReportPdf).mockResolvedValue(blob);
      await renderDownloads();

      fireEvent.click(pdfButton());

      // The first click loads the real PDF module, which takes a while
      await waitFor(
        () =>
          expect(saveAs).toHaveBeenCalledWith(
            blob,
            "monbo-usage_2026-11-02_2026-11-29_PE.pdf"
          ),
        { timeout: 15000 }
      );
      expect(renderUsageReportPdf).toHaveBeenCalledWith(
        expect.objectContaining({ report: usage, country: "PE", language: "en" })
      );
      expect(sendUsageEvent).not.toHaveBeenCalled();
    }, 20000);

    it("is disabled while there is no loaded report", async () => {
      await renderDownloads(false, null);
      expect(pdfButton().disabled).toBe(true);
    });

    it("shows an error and enables the button again when the render fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(renderUsageReportPdf).mockRejectedValue(new Error("boom"));
      await renderDownloads();

      fireEvent.click(pdfButton());

      expect(
        await screen.findByText("The report couldn't be built. Try again.")
      ).toBeTruthy();
      expect(saveAs).not.toHaveBeenCalled();
      expect(pdfButton().disabled).toBe(false);
    });
  });
});
