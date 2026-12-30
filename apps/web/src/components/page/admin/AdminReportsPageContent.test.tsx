import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApiError } from "@/api/adminLayers";
import {
  createAdminReport,
  deleteAdminReport,
  listAdminReports,
  setAdminReportEnabled,
  updateAdminReport,
} from "@/api/adminReports";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminReport, AdminReports } from "@/interfaces/UploadReport";
import { makeAdminReports } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { AdminReportsPageContent } from "./AdminReportsPageContent";

vi.mock("@/api/adminReports", () => ({
  listAdminReports: vi.fn(),
  createAdminReport: vi.fn(),
  updateAdminReport: vi.fn(),
  setAdminReportEnabled: vi.fn(),
  deleteAdminReport: vi.fn(),
}));

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };
const openSnackbar = vi.fn();

const [EUDR_BASE, ORGANIC_BASE] = makeAdminReports().reports;
const EUDR: AdminReport = {
  ...EUDR_BASE,
  name: { es: "Debida diligencia EUDR", en: "EUDR due diligence" },
};
const ORGANIC: AdminReport = { ...ORGANIC_BASE, enabled: false };
const listOf = (reports: AdminReport[], overrides: Partial<AdminReports> = {}) =>
  makeAdminReports({ reports, ...overrides });

const renderPage = async (data: AdminReports = listOf([EUDR, ORGANIC])) => {
  vi.mocked(listAdminReports).mockResolvedValue(data);
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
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
          <SnackbarContext.Provider value={{ openSnackbar }}>
            <AdminReportsPageContent />
          </SnackbarContext.Provider>
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const card = (name: string) => within(screen.getByRole("article", { name }));
const publishSwitch = (name: string) =>
  screen.getByRole("switch", { name: `Publicar el informe ${name}` }) as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AdminReportsPageContent", () => {
  it("shows the built-in report alone with its chips, a locked switch and no trash", async () => {
    await renderPage(listOf([EUDR]));
    await screen.findByRole("article", { name: "Debida diligencia EUDR" });
    const eudr = card("Debida diligencia EUDR");
    expect(eudr.getByText("EUDR")).toBeTruthy();
    expect(eudr.getByText("Publicado")).toBeTruthy();
    const toggle = publishSwitch("Debida diligencia EUDR");
    expect(toggle.checked).toBe(true);
    expect(toggle.disabled).toBe(true);
    const reasonId = toggle.getAttribute("aria-describedby") as string;
    expect(document.getElementById(reasonId)?.textContent).toBe(
      "El informe EUDR siempre está publicado."
    );
    expect(eudr.queryByRole("button", { name: /^Eliminar/ })).toBeNull();
    expect(eudr.getByRole("link", { name: "Editar campos" }).getAttribute("href")).toBe(
      "/admin/reports/eudr"
    );
    expect(
      screen.getByText(/sólo cuando tu país tiene más de un informe publicado/)
    ).toBeTruthy();
  });

  it("counts the fields a report asks for", async () => {
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });
    const enabled = ORGANIC.fields.filter((field) => field.enabled).length;

    expect(card("Orgánico").getByText(`Pide ${enabled} campos`)).toBeTruthy();
    expect(card("Orgánico").getByText("Sin publicar")).toBeTruthy();
    expect(card("Orgánico").getByRole("button", { name: "Eliminar Orgánico" })).toBeTruthy();
  });

  it("publishes a report", async () => {
    vi.mocked(setAdminReportEnabled).mockResolvedValue({ ...ORGANIC, enabled: true });
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });

    fireEvent.click(publishSwitch("Orgánico"));

    await waitFor(() =>
      expect(setAdminReportEnabled).toHaveBeenCalledWith("token", "organico", true)
    );
    expect(await card("Orgánico").findByText("Publicado")).toBeTruthy();
  });

  it("locks creating at the cap and says why", async () => {
    const reports = Array.from({ length: 10 }, (_, index) => ({
      ...ORGANIC,
      id: `r${index}`,
      name: { es: `Informe ${index}`, en: `Report ${index}` },
    }));
    await renderPage(listOf(reports));
    await screen.findByRole("article", { name: "Informe 0" });

    const create = screen.getByRole("button", { name: "Nuevo informe" }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    expect(screen.getByText("Llegaste al límite de 10 tipos de informe.")).toBeTruthy();
  });

  it("creates a report and opens its editor", async () => {
    vi.mocked(createAdminReport).mockResolvedValue({ ...ORGANIC, id: "nuevo" });
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });

    fireEvent.click(screen.getByRole("button", { name: "Nuevo informe" }));
    fireEvent.change(screen.getByLabelText("Nombre en español"), { target: { value: "Nuevo" } });
    fireEvent.change(screen.getByLabelText("Nombre en inglés"), { target: { value: "New" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/admin/reports/nuevo")
    );
  });

  it("edits a report's texts from the pencil", async () => {
    vi.mocked(updateAdminReport).mockResolvedValue({
      ...ORGANIC,
      name: { es: "Orgánico", en: "Organic goods" },
    });
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });

    fireEvent.click(card("Orgánico").getByRole("button", { name: "Editar Orgánico" }));
    fireEvent.change(screen.getByLabelText("Nombre en inglés"), {
      target: { value: "Organic goods" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(openSnackbar).toHaveBeenCalledOnce());
    expect(updateAdminReport).toHaveBeenCalledWith("token", "organico", {
      name: { es: "Orgánico", en: "Organic goods" },
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("deletes a report after confirming and shows the returned list", async () => {
    vi.mocked(deleteAdminReport).mockResolvedValue(listOf([EUDR]));
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });

    fireEvent.click(card("Orgánico").getByRole("button", { name: "Eliminar Orgánico" }));
    const modal = within(await screen.findByRole("dialog"));
    expect(modal.getByText("¿Eliminar el informe Orgánico?")).toBeTruthy();
    expect(modal.getByText(/Sus campos se eliminan con él\./)).toBeTruthy();
    // An open tab isn't asked to reload: it switches to EUDR on its next validation.
    expect(
      modal.getByText(/sigue usando hasta que valida o recarga, y entonces pasa al informe EUDR\./)
    ).toBeTruthy();
    expect(deleteAdminReport).not.toHaveBeenCalled();
    fireEvent.click(modal.getByRole("button", { name: "Eliminar" }));

    await waitFor(() => expect(deleteAdminReport).toHaveBeenCalledWith("token", "organico"));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Orgánico" })).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole("article", { name: "Debida diligencia EUDR" })).toBeTruthy()
    );
  });

  it("locks every write when the reports file can't be read", async () => {
    await renderPage(
      listOf([EUDR], { readable: false, errors: ["reports.json: invalid JSON"] })
    );
    await screen.findByRole("article", { name: "Debida diligencia EUDR" });

    expect(screen.getByText("reports.json: invalid JSON")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Nuevo informe" }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect(
      (screen.getByRole("button", { name: "Editar Debida diligencia EUDR" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("locks the writes of a report with rejected entries and shows the fields' errors", async () => {
    await renderPage(
      listOf([EUDR, ORGANIC], {
        errors: ["reports.json: bad entry"],
        catalogueErrors: ["fields.json: bad field"],
      })
    );
    await screen.findByRole("article", { name: "Orgánico" });

    expect(
      screen.getByText(
        "El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:"
      )
    ).toBeTruthy();
    expect(screen.getByText("fields.json: bad field")).toBeTruthy();
    expect(publishSwitch("Orgánico").disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Eliminar Orgánico" }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it("reloads the list when a write finds the report deleted in another tab", async () => {
    vi.mocked(setAdminReportEnabled).mockRejectedValue(new AdminApiError(404, "Not found"));
    await renderPage();
    await screen.findByRole("article", { name: "Orgánico" });
    vi.mocked(listAdminReports).mockResolvedValue(listOf([EUDR]));

    fireEvent.click(publishSwitch("Orgánico"));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Orgánico" })).toBeNull());
    expect(listAdminReports).toHaveBeenCalledTimes(2);
    expect(openSnackbar).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
  });

  it("says the reports couldn't be loaded", async () => {
    vi.mocked(listAdminReports).mockRejectedValue(new Error("boom"));
    const i18n = await createTestI18n("es");
    render(
      <ThemeProvider theme={theme}>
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
            <SnackbarContext.Provider value={{ openSnackbar }}>
              <AdminReportsPageContent />
            </SnackbarContext.Provider>
          </AdminSessionContext.Provider>
        </I18nextProvider>
      </ThemeProvider>
    );

    expect(await screen.findByText("No se pudieron cargar los informes.")).toBeTruthy();
  });
});
