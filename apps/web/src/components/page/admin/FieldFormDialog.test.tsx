import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminField, updateAdminField } from "@/api/adminFields";
import { AdminApiError } from "@/api/adminLayers";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import type { UploadField } from "@/interfaces/UploadField";
import { makeAdminUploadFields, makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { FieldFormDialog } from "./FieldFormDialog";

vi.mock("@/api/adminFields", () => ({
  createAdminField: vi.fn(),
  updateAdminField: vi.fn(),
}));

const FIELDS = [...makeAdminUploadFields().fields, makeCustomField()];
const onSaved = vi.fn();
const onClose = vi.fn();

const renderDialog = async (field: UploadField | null, locale: "es" | "en" = "en") => {
  const i18n = await createTestI18n(locale);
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
          <FieldFormDialog reportId="organico" field={field} fields={FIELDS} onClose={onClose} onSaved={onSaved} />
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = (name = "Save") => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("FieldFormDialog", () => {
  it("creates a field sending labels and type, without a key", async () => {
    vi.mocked(createAdminField).mockResolvedValue(makeCustomField());
    await renderDialog(null);
    type("Name in Spanish", "Certificación RFA");
    type("Name in English", "RFA certification");
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    save();
    await waitFor(() =>
      expect(createAdminField).toHaveBeenCalledWith("token", "organico", {
        label: { es: "Certificación RFA", en: "RFA certification" },
        type: "text",
      })
    );
    expect(vi.mocked(createAdminField).mock.calls[0][1]).not.toHaveProperty("id");
    expect(onSaved).toHaveBeenCalledWith(makeCustomField(), true);
  });

  it("says the key is made from the Spanish label and is permanent, as is the type", async () => {
    await renderDialog(null);
    expect(
      screen.getByText(
        "The system makes the field's key from the Spanish name. The key and the type are permanent: they can't be changed later."
      )
    ).toBeTruthy();
    for (const name of ["Text", "Number", "Date", "Link"]) {
      expect(screen.getByRole("radio", { name: new RegExp(`^${name}`) })).toBeTruthy();
    }
  });

  it("blocks an empty label and a missing type before calling the API", async () => {
    await renderDialog(null);
    save();
    expect(await screen.findAllByText("Enter the name.")).toHaveLength(2);
    expect(screen.getByText("Choose a type.")).toBeTruthy();
    expect(createAdminField).not.toHaveBeenCalled();
  });

  it("blocks an example given in only one language", async () => {
    await renderDialog(null);
    type("Name in Spanish", "Lote");
    type("Name in English", "Plot");
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    type("Example in Spanish", "A-1");
    save();
    expect(
      await screen.findByText("Write the example in both languages or leave both empty.")
    ).toBeTruthy();
    expect(createAdminField).not.toHaveBeenCalled();
  });

  it("shows the API's refusal inside the dialog and keeps it open", async () => {
    vi.mocked(createAdminField).mockRejectedValue(
      new AdminApiError(400, "The label is already used by field 'region'")
    );
    await renderDialog(null);
    type("Name in Spanish", "Región");
    type("Name in English", "Area");
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    save();
    expect(
      await screen.findByText(
        "The field couldn't be saved. The server refused the change: The label is already used by field 'region'"
      )
    ).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("translates a coded refusal in Spanish, naming the other field by its label", async () => {
    vi.mocked(createAdminField).mockRejectedValue(
      new AdminApiError(400, {
        code: "label_geo_name",
        message: "The label is a geo file attribute name of field 'production'",
        params: { field: "production", name: "CANTIDAD" },
      })
    );
    await renderDialog(null, "es");
    type("Nombre en español", "CANTIDAD");
    type("Nombre en inglés", "Quantity");
    fireEvent.click(screen.getByRole("radio", { name: /^Texto/ }));
    save("Guardar");
    expect(
      await screen.findByText(
        "No se pudo guardar el campo. «CANTIDAD» es el nombre con que la app lee «Producción» en los archivos geográficos. Elige otro nombre."
      )
    ).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("translates a coded refusal in English", async () => {
    vi.mocked(createAdminField).mockRejectedValue(
      new AdminApiError(400, {
        code: "label_used",
        message: "The label is already used by field 'certificac'",
        params: { field: "certificac" },
      })
    );
    await renderDialog(null);
    type("Name in Spanish", "Otro");
    type("Name in English", "RFA certification");
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    save();
    expect(
      await screen.findByText(
        "The field couldn't be saved. The field «RFA certification» already uses this name. Choose another name."
      )
    ).toBeTruthy();
  });

  it("shows the API's message after the generic sentence for an unknown code", async () => {
    vi.mocked(updateAdminField).mockRejectedValue(
      new AdminApiError(400, { code: "something_new", message: "Something new", params: {} })
    );
    await renderDialog(makeCustomField());
    type("Name in English", "RFA seal");
    save();
    expect(
      await screen.findByText(
        "The field couldn't be saved. The server refused the change: Something new"
      )
    ).toBeTruthy();
  });

  it("edits a custom field: type and key shown, not editable, and no switches sent", async () => {
    const field = makeCustomField({ required: true, inReport: false });
    vi.mocked(updateAdminField).mockResolvedValue(field);
    await renderDialog(field);
    expect(screen.getByText("Type: Text · Key: certificac")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    type("Name in English", "RFA seal");
    type("Example in Spanish", "Sí");
    type("Example in English", "Yes");
    save();
    await waitFor(() =>
      expect(updateAdminField).toHaveBeenCalledWith("token", "organico", "certificac", {
        label: { es: "Certificación RFA", en: "RFA seal" },
        example: { es: "Sí", en: "Yes" },
      })
    );
    expect(onSaved).toHaveBeenCalledWith(field, false);
  });

  it("offers only the labels when editing region", async () => {
    const region = makeAdminUploadFields().fields.find((f) => f.id === "region") as UploadField;
    await renderDialog(region);
    expect(screen.getByLabelText("Name in Spanish")).toBeTruthy();
    expect(screen.getByLabelText("Name in English")).toBeTruthy();
    expect(screen.queryByLabelText("Example in Spanish")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("sends only the changed label when editing region", async () => {
    const region = makeAdminUploadFields().fields.find((f) => f.id === "region") as UploadField;
    vi.mocked(updateAdminField).mockResolvedValue(region);
    await renderDialog(region);
    type("Name in English", "Department");
    save();
    await waitFor(() =>
      expect(updateAdminField).toHaveBeenCalledWith("token", "organico", "region", {
        label: { es: region.label.es, en: "Department" },
      })
    );
  });

  it("saving region without changes sends nothing and closes", async () => {
    const region = makeAdminUploadFields().fields.find((f) => f.id === "region") as UploadField;
    await renderDialog(region);
    save();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateAdminField).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("removes a custom field's example by sending null", async () => {
    const field = makeCustomField({ example: { es: "Sí", en: "Yes" } });
    vi.mocked(updateAdminField).mockResolvedValue(field);
    await renderDialog(field);
    type("Example in Spanish", "");
    type("Example in English", "");
    save();
    await waitFor(() =>
      expect(updateAdminField).toHaveBeenCalledWith("token", "organico", "certificac", {
        label: field.label,
        example: null,
      })
    );
  });
});
