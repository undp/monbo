import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiError } from "@/api/adminLayers";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { AdminLoginPageContent } from "./AdminLoginPageContent";

const PASSKEY = "Pass Key-0123456789 with spaces";

const renderLogin = async (login: (passkey: string) => Promise<void>, session = null) => {
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <AdminSessionContext.Provider
          value={{ session, ready: true, login, logout: vi.fn(), withToken: vi.fn() }}
        >
          <AdminLoginPageContent />
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const field = () => screen.getByLabelText("Clave de administración") as HTMLInputElement;
const submitButton = () => screen.getByRole("button", { name: "Ingresar" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const send = async () => {
  await act(async () => {
    fireEvent.submit(field().closest("form")!);
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("AdminLoginPageContent: showing the passkey", () => {
  it("shows and hides the passkey without sending it", async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    await renderLogin(login);
    type(PASSKEY);
    expect(field().type).toBe("password");

    fireEvent.click(screen.getByRole("button", { name: "Mostrar clave" }));
    expect(field().type).toBe("text");
    expect(field().value).toBe(PASSKEY);

    fireEvent.click(screen.getByRole("button", { name: "Ocultar clave" }));
    expect(field().type).toBe("password");
    expect(screen.getByRole("button", { name: "Mostrar clave" })).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it("sends the exact value and hides it again when the form is sent", async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    await renderLogin(login);
    type(PASSKEY);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar clave" }));

    await send();

    expect(login).toHaveBeenCalledExactlyOnceWith(PASSKEY);
    expect(field().type).toBe("password");
  });

  it("turns the spell check off", async () => {
    await renderLogin(vi.fn());

    expect(field().getAttribute("spellcheck")).toBe("false");
  });
});

describe("AdminLoginPageContent: the passkey's errors", () => {
  it.each([["nothing", ""], ["only spaces", "   "]])(
    "asks for the passkey when it has %s, without calling the API",
    async (_, value) => {
      const login = vi.fn();
      await renderLogin(login);
      type(value);
      expect((submitButton() as HTMLButtonElement).disabled).toBe(false);

      await send();

      const message = screen.getByText("Ingresa la clave.");
      expect(login).not.toHaveBeenCalled();
      expect(field().getAttribute("aria-invalid")).toBe("true");
      expect(field().getAttribute("aria-describedby")).toContain(message.id);
      expect(document.activeElement).toBe(field());
    }
  );

  it.each([401, 422])("marks the field when the API answers %i", async (status) => {
    const login = vi.fn().mockRejectedValue(new AdminApiError(status, "x"));
    await renderLogin(login);
    type("wrong");

    await send();

    const message = screen.getByText("La clave no es correcta.");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().getAttribute("aria-describedby")).toContain(message.id);
    expect(message.getAttribute("role")).toBe("alert");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("wrong");

    type("wrong2");
    expect(screen.queryByText("La clave no es correcta.")).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBe("false");
  });
});

describe("AdminLoginPageContent: the other errors", () => {
  it.each([
    ["429", new AdminApiError(429, "x", 600), "Demasiados intentos fallidos. Vuelve a intentarlo en 10 minutos."],
    ["404", new AdminApiError(404, "x"), "La administración de capas no está habilitada en este servidor."],
    ["403", new AdminApiError(403, "x"), "Este sitio no está autorizado para administrar capas."],
    ["a network failure", new Error("offline"), "No se pudo conectar con el servidor."],
  ])("shows %s in the alert, not on the field", async (_, error, text) => {
    await renderLogin(vi.fn().mockRejectedValue(error));
    type(PASSKEY);

    await send();

    expect(screen.getByRole("alert").textContent).toBe(text);
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    expect((submitButton() as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("AdminLoginPageContent: sending", () => {
  it("blocks a second send while the first is pending, then empties the field", async () => {
    let resolve!: () => void;
    const login = vi.fn(() => new Promise<void>((done) => (resolve = done)));
    await renderLogin(login);
    type(PASSKEY);

    await send();
    expect((submitButton() as HTMLButtonElement).disabled).toBe(true);
    await send();
    expect(login).toHaveBeenCalledTimes(1);

    await act(async () => resolve());
    await waitFor(() => expect(field().value).toBe(""));
  });

  it("replaces to the admin once there is a session", async () => {
    await renderLogin(vi.fn(), {
      token: "t",
      expiresAt: "2099-01-01T00:00:00Z",
      country: "CO",
    } as never);

    expect(router.replace).toHaveBeenCalledWith("/admin/layers");
  });

  it.each([
    ["a success", undefined],
    ["a 401", new AdminApiError(401, "x")],
  ])("leaves the passkey out of logs, storage and the page after %s", async (_, error) => {
    const spies = (["log", "info", "warn", "error"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {})
    );
    const login = error ? vi.fn().mockRejectedValue(error) : vi.fn().mockResolvedValue(undefined);
    await renderLogin(login);
    type(PASSKEY);

    await send();

    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(PASSKEY);
    }
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(PASSKEY);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(PASSKEY);
    expect(document.body.textContent).not.toContain(PASSKEY);
  });
});
