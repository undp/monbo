import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApiError } from "@/api/adminLayers";
import { createAdminReport, updateAdminReport } from "@/api/adminReports";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import type { AdminReport } from "@/interfaces/UploadReport";
import { makeAdminReports } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { ReportFormDialog } from "./ReportFormDialog";

vi.mock("@/api/adminReports", () => ({
  createAdminReport: vi.fn(),
  updateAdminReport: vi.fn(),
}));

const ORGANIC = makeAdminReports().reports[1];
const onSaved = vi.fn();
const onClose = vi.fn();
const onMissing = vi.fn();

const renderDialog = async (report: AdminReport | null) => {
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <AdminSessionContext.Provider
          value={{
            session: { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" },
            ready: true,
            login: vi.fn(),
            logout: vi.fn(),
            withToken: (call) => call("token"),
          }}
        >
          <ReportFormDialog
            report={report}
            onClose={onClose}
            onSaved={onSaved}
            onMissing={onMissing}
          />
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
const coded = (code: string, params: Record<string, string | number> = {}) =>
  new AdminApiError(400, { code, message: "x", params });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ReportFormDialog", () => {
  it("creates a report with both names and the empty descriptions", async () => {
    vi.mocked(createAdminReport).mockResolvedValue({ ...ORGANIC, enabled: false });
    await renderDialog(null);
    expect(screen.getByText(/empieza sin publicar y con los campos fijos/)).toBeTruthy();
    expect(screen.getByText(/no se puede cambiar/)).toBeTruthy();

    type("Nombre en español", "Orgánico");
    type("Nombre en inglés", "Organic");
    save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(createAdminReport).toHaveBeenCalledWith("token", {
      name: { es: "Orgánico", en: "Organic" },
      description: { es: "", en: "" },
    });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: "organico" }), true);
  });

  it("asks for both names and sends nothing without them", async () => {
    await renderDialog(null);
    type("Nombre en español", "Orgánico");
    save();

    expect(await screen.findByText("Escribe el nombre.")).toBeTruthy();
    expect(createAdminReport).not.toHaveBeenCalled();
  });

  it("shows a name in use under the name and stays open", async () => {
    vi.mocked(createAdminReport).mockRejectedValue(
      coded("report_name_used", { report: "eudr" })
    );
    await renderDialog(null);
    type("Nombre en español", "Debida diligencia EUDR");
    type("Nombre en inglés", "EUDR due diligence");
    save();

    expect(await screen.findByText("Ya hay un informe con ese nombre.")).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("shows the cap's sentence in an alert", async () => {
    vi.mocked(createAdminReport).mockRejectedValue(coded("reports_cap", { max: 10 }));
    await renderDialog(null);
    type("Nombre en español", "Otro");
    type("Nombre en inglés", "Another");
    save();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Llegaste al límite de 10 tipos de informe.");
  });

  it("sends only the name when only the English name changed", async () => {
    vi.mocked(updateAdminReport).mockResolvedValue(ORGANIC);
    await renderDialog(ORGANIC);
    type("Nombre en inglés", "Organic goods");
    save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(updateAdminReport).toHaveBeenCalledWith("token", "organico", {
      name: { es: "Orgánico", en: "Organic goods" },
    });
    expect(onSaved).toHaveBeenCalledWith(ORGANIC, false);
  });

  it("closes without calling the API when nothing changed", async () => {
    await renderDialog(ORGANIC);
    save();

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(updateAdminReport).not.toHaveBeenCalled();
  });

  it("tells the page when the report was deleted in another tab", async () => {
    vi.mocked(updateAdminReport).mockRejectedValue(new AdminApiError(404, "Not found"));
    await renderDialog(ORGANIC);
    type("Nombre en inglés", "Organic goods");
    save();

    await waitFor(() => expect(onMissing).toHaveBeenCalledOnce());
    expect(onSaved).not.toHaveBeenCalled();
  });
});
