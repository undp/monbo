import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addAdminBuiltinField,
  createAdminField,
  deleteAdminField,
  listAdminFields,
  reorderAdminFields,
  setAdminFieldEnabled,
  updateAdminField,
} from "@/api/adminFields";
import { AdminApiError } from "@/api/adminLayers";
import { listAdminReports } from "@/api/adminReports";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminUploadFields, BuiltinUploadField, UploadField } from "@/interfaces/UploadField";
import type { AdminReports } from "@/interfaces/UploadReport";
import { makeAdminReports, makeAdminUploadFields, makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { AdminFieldsPageContent } from "./AdminFieldsPageContent";

vi.mock("@/api/adminFields", () => ({
  addAdminBuiltinField: vi.fn(),
  listAdminFields: vi.fn(),
  createAdminField: vi.fn(),
  deleteAdminField: vi.fn(),
  updateAdminField: vi.fn(),
  setAdminFieldEnabled: vi.fn(),
  reorderAdminFields: vi.fn(),
}));

vi.mock("@/api/adminReports", () => ({
  listAdminReports: vi.fn(),
}));

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };
const openSnackbar = vi.fn();

const renderPage = async (
  data: AdminUploadFields = makeAdminUploadFields(),
  reportId = "eudr",
  reports: AdminReports = makeAdminReports(),
  fieldsError?: Error
) => {
  if (fieldsError) vi.mocked(listAdminFields).mockRejectedValue(fieldsError);
  else vi.mocked(listAdminFields).mockResolvedValue(data);
  vi.mocked(listAdminReports).mockResolvedValue(reports);
  const i18n = await createTestI18n("en");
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
            <AdminFieldsPageContent reportId={reportId} />
          </SnackbarContext.Provider>
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const openCreateForm = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Add field" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: /Create a new field/ }));
};

const row = (name: string) => within(screen.getByRole("article", { name }));
const order = () =>
  screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"));
const VISIBLE = { ignore: "script, style, [hidden]" };
const isDisabled = (element: HTMLElement) => (element as HTMLInputElement).disabled;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AdminFieldsPageContent", () => {
  it("lists the default fields in order", async () => {
    await renderPage();
    await screen.findByRole("article", { name: "Producer name" });
    expect(order()).toEqual([
      "ID",
      "Producer name",
      "Production date",
      "Production end date",
      "Production",
      "Region",
      "Coordinates",
      "Area [hectares]",
      "Crop type",
      "Cooperative",
      "Documents",
    ]);
    expect(listAdminFields).toHaveBeenCalledWith("token", "eudr");
  });

  it("titles the page with the report's name and links back to the reports", async () => {
    await renderPage(makeAdminUploadFields(), "organico");
    expect(await screen.findByRole("heading", { level: 1, name: "Organic" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reports" }).getAttribute("href")).toBe(
      "/en/admin/reports"
    );
    expect(listAdminFields).toHaveBeenCalledWith("token", "organico");
  });

  it("says an unknown report doesn't exist and lists no field", async () => {
    await renderPage(makeAdminUploadFields(), "sello");
    expect(await screen.findByText("This report doesn't exist in your country.")).toBeTruthy();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Reports" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add field" })).toBeNull();
  });

  it("says the report doesn't exist when the fields route answers 404", async () => {
    await renderPage(
      makeAdminUploadFields(),
      "eudr",
      makeAdminReports(),
      new AdminApiError(404, "Unknown report")
    );
    expect(await screen.findByText("This report doesn't exist in your country.")).toBeTruthy();
  });

  it("locks the EUDR minimum of the built-in report and frees the rest", async () => {
    const reason = "The EUDR report always asks for this data.";
    await renderPage();
    await screen.findByRole("article", { name: "Crop type" });
    for (const name of ["Production date", "Production", "Crop type"]) {
      const card = row(name);
      for (const label of [
        `Activate the field ${name} in this report`,
        `Make the field ${name} required`,
        `Print the field ${name} in the PDF`,
      ]) {
        const control = card.getByRole("switch", { name: label, description: reason });
        expect(isDisabled(control)).toBe(true);
        expect((control as HTMLInputElement).checked).toBe(true);
      }
      expect(card.queryByText(reason, VISIBLE)).toBeNull();
    }
    for (const label of [
      "Activate the field Production end date in this report",
      "Activate the field Region in this report",
      "Activate the field Cooperative in this report",
    ]) {
      expect(isDisabled(screen.getByRole("switch", { name: label }))).toBe(false);
    }
  });

  it("leaves the same fields free in another report", async () => {
    await renderPage(makeAdminUploadFields(), "organico");
    await screen.findByRole("article", { name: "Crop type" });
    for (const name of ["Production date", "Production", "Crop type"]) {
      for (const label of [
        `Activate the field ${name} in this report`,
        `Make the field ${name} required`,
        `Print the field ${name} in the PDF`,
      ]) {
        expect(isDisabled(screen.getByRole("switch", { name: label }))).toBe(false);
      }
    }
  });

  it("says that an open page keeps the previous fields until it is reloaded", async () => {
    await renderPage();
    expect(
      await screen.findByText(
        "Changes apply to anyone who opens or reloads Monbo. A page that is already open keeps the previous fields until it is reloaded."
      )
    ).toBeTruthy();
  });

  it("says the fixed state of a core field as text, without switches, and gives the core reason to its pencil", async () => {
    const reason = "This field is fixed: you can only change its position.";
    await renderPage();
    await screen.findByRole("article", { name: "Producer name" });
    const states: Record<string, string> = {
      "Producer name": "Always enabled · Required · In the PDF",
      ID: "Always enabled · Optional · In the PDF",
      Documents: "Always enabled · Optional · In the PDF",
    };
    for (const [name, state] of Object.entries(states)) {
      const card = row(name);
      expect(card.getByText(state)).toBeTruthy();
      expect(card.queryByText(reason, VISIBLE)).toBeNull();
      expect(card.queryAllByRole("switch")).toHaveLength(0);
      const pencil = card.getByRole("button", { name: `Edit ${name}`, description: reason });
      expect(isDisabled(pencil)).toBe(true);
    }
    for (const name of ["Producer name", "ID"]) {
      expect(isDisabled(row(name).getByRole("button", { name: `Move ${name} down` }))).toBe(false);
    }
  });

  it("keeps the three switches of a suggested field", async () => {
    await renderPage();
    await screen.findByRole("article", { name: "Region" });
    expect(row("Region").getAllByRole("switch")).toHaveLength(3);
  });

  it("still says the state of a core field when the fields file can't be written", async () => {
    await renderPage(makeAdminUploadFields({ errors: ["entry 3 ('lote'): type: bad"] }));
    await screen.findByRole("article", { name: "ID" });
    const card = row("ID");
    expect(card.getByText("Always enabled · Optional · In the PDF")).toBeTruthy();
    expect(card.queryAllByRole("switch")).toHaveLength(0);
  });

  it("deactivates a field and locks its other switches with the reason, with no red chip", async () => {
    const reason = "Activate the field to change this.";
    vi.mocked(setAdminFieldEnabled).mockImplementation(async () => ({
      ...(makeAdminUploadFields().fields.find((f) => f.id === "association") as UploadField),
      enabled: false,
      required: false,
      inReport: false,
    }));
    await renderPage();
    await screen.findByRole("article", { name: "Cooperative" });
    expect(row("Cooperative").getByRole("switch", { name: "Activate the field Cooperative in this report" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("switch", { name: "Activate the field Cooperative in this report" }));
    await waitFor(() =>
      expect(setAdminFieldEnabled).toHaveBeenCalledWith("token", "eudr", "association", false)
    );
    const card = row("Cooperative");
    await waitFor(() =>
      expect(isDisabled(card.getByRole("switch", { name: "Make the field Cooperative required" }))).toBe(true)
    );
    expect(card.queryByText("Not in this report")).toBeNull();
    expect(card.getByText("Active")).toBeTruthy();
    expect(card.queryByText(reason, VISIBLE)).toBeNull();
    for (const name of [
      "Make the field Cooperative required",
      "Print the field Cooperative in the PDF",
    ]) {
      expect(isDisabled(card.getByRole("switch", { name, description: reason }))).toBe(true);
    }
    expect(isDisabled(card.getByRole("switch", { name: "Activate the field Cooperative in this report" }))).toBe(false);
  });

  it("gives the production fields their switches and a pencil that says their name is fixed", async () => {
    const reason = "Its name is fixed: it can't be edited.";
    await renderPage();
    await screen.findByRole("article", { name: "Crop type" });
    for (const name of ["Crop type", "Production", "Production date", "Production end date"]) {
      const card = row(name);
      expect(card.getAllByRole("switch")).toHaveLength(3);
      const pencil = card.getByRole("button", { name: `Edit ${name}`, description: reason });
      expect(isDisabled(pencil)).toBe(true);
      expect(card.queryByText(reason, VISIBLE)).toBeNull();
    }
  });

  it("makes the end date wait for the start date", async () => {
    const reason = "Activate the production date first.";
    const fields = makeAdminUploadFields().fields.map((f) =>
      f.id === "productionDate"
        ? { ...f, enabled: false }
        : f.id === "productionDateEnd"
          ? { ...f, enabled: false, required: false, inReport: false }
          : f
    );
    await renderPage(makeAdminUploadFields({ fields }));
    await screen.findByRole("article", { name: "Production end date" });
    const card = row("Production end date");
    expect(card.queryByText("Not in this report")).toBeNull();
    const enable = card.getByRole("switch", {
      name: "Activate the field Production end date in this report",
      description: reason,
    });
    expect(isDisabled(enable)).toBe(true);
    expect(card.queryByText(reason, VISIBLE)).toBeNull();
  });

  it("turns the crop type off", async () => {
    vi.mocked(setAdminFieldEnabled).mockImplementation(async () => ({
      ...(makeAdminUploadFields().fields.find((f) => f.id === "cropType") as UploadField),
      enabled: false,
      required: false,
      inReport: false,
    }));
    await renderPage(makeAdminUploadFields(), "organico");
    await screen.findByRole("article", { name: "Crop type" });
    fireEvent.click(screen.getByRole("switch", { name: "Activate the field Crop type in this report" }));
    await waitFor(() =>
      expect(setAdminFieldEnabled).toHaveBeenCalledWith("token", "organico", "cropType", false)
    );
    await waitFor(() =>
      expect(isDisabled(row("Crop type").getByRole("switch", { name: "Make the field Crop type required" }))).toBe(true)
    );
    expect(row("Crop type").queryByText("Not in this report")).toBeNull();
  });

  it("reloads the list when the production date is turned off", async () => {
    const original = makeAdminUploadFields().fields;
    const reloaded = original.map((f) =>
      f.id === "productionDate"
        ? { ...f, enabled: false, required: false, inReport: false }
        : f.id === "productionDateEnd"
          ? { ...f, enabled: false, required: false, inReport: false }
          : f
    );
    vi.mocked(setAdminFieldEnabled).mockResolvedValue(
      reloaded.find((f) => f.id === "productionDate") as UploadField
    );
    await renderPage(makeAdminUploadFields(), "organico");
    await screen.findByRole("article", { name: "Production end date" });
    expect(isDisabled(row("Production end date").getByRole("switch", { name: "Make the field Production end date required" }))).toBe(false);
    vi.mocked(listAdminFields).mockResolvedValue(makeAdminUploadFields({ fields: reloaded }));
    fireEvent.click(screen.getByRole("switch", { name: "Activate the field Production date in this report" }));
    await waitFor(() => expect(listAdminFields).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(isDisabled(row("Production end date").getByRole("switch", { name: "Make the field Production end date required" }))).toBe(true)
    );
  });

  it("labels the kinds Fixed, Suggested and Custom and gives a free switch no description", async () => {
    const custom = makeCustomField();
    await renderPage(
      makeAdminUploadFields({ fields: [...makeAdminUploadFields().fields, custom] })
    );
    await screen.findByRole("article", { name: "Region" });
    for (const name of [
      "Region",
      "Cooperative",
      "Production date",
      "Production end date",
      "Production",
      "Crop type",
    ]) {
      expect(row(name).getByText("Suggested")).toBeTruthy();
    }
    for (const name of ["ID", "Documents"]) {
      expect(row(name).getByText("Fixed")).toBeTruthy();
    }
    expect(row("RFA certification").getByText("Custom")).toBeTruthy();
    for (const old of ["Predefined", "Core", "New", "Built-in"]) {
      expect(screen.queryByText(old, { selector: "span" })).toBeNull();
    }
    const free = row("RFA certification").getByRole("switch", {
      name: "Make the field RFA certification required",
    });
    expect(isDisabled(free)).toBe(false);
    expect(free.getAttribute("aria-describedby")).toBeNull();
  });

  it("explains the field kinds in a legend under the note", async () => {
    await renderPage();
    const list = await screen.findByRole("list", { name: "Field kinds" });
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Fixed: it's always in the report; you can only change its position.",
      "Suggested: it comes with Monbo; you can add it to this report or remove it, activate it, make it required and print it in the PDF. Only Region and Cooperative can be renamed.",
      "Custom: you created it for this report; you can edit, deactivate or delete it.",
    ]);
  });

  it("sends the whole order when a field moves up and renders the returned one", async () => {
    const fields = makeAdminUploadFields().fields;
    const ids = fields.map(({ id }) => id);
    const returned = [...fields];
    [returned[7], returned[8]] = [returned[8], returned[7]];
    vi.mocked(reorderAdminFields).mockResolvedValue(makeAdminUploadFields({ fields: returned }));
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Move Crop type up" }));
    const expected = [...ids];
    [expected[7], expected[8]] = [expected[8], expected[7]];
    await waitFor(() => expect(reorderAdminFields).toHaveBeenCalledWith("token", "eudr", expected));
    await waitFor(() => expect(order().indexOf("Crop type")).toBe(7));
  });

  it("offers no 'up' on the first row and no 'down' on the last", async () => {
    await renderPage();
    await screen.findByRole("article", { name: "ID" });
    expect(row("ID").queryByRole("button", { name: "Move ID up" })).toBeNull();
    expect(row("ID").getByRole("button", { name: "Move ID down" })).toBeTruthy();
    expect(row("Documents").queryByRole("button", { name: "Move Documents down" })).toBeNull();
    expect(row("Documents").getByRole("button", { name: "Move Documents up" })).toBeTruthy();
  });

  it("shows the file's errors and offers no way to write", async () => {
    await renderPage(
      makeAdminUploadFields({ errors: ["entry 3 ('lote'): type: invalid"], isDefault: true })
    );
    expect(await screen.findByText("entry 3 ('lote'): type: invalid")).toBeTruthy();
    expect(isDisabled(screen.getByRole("button", { name: "Add field" }))).toBe(true);
    for (const sw of screen.getAllByRole("switch")) expect(isDisabled(sw)).toBe(true);
    for (const button of screen.getAllByRole("button", { name: /^(Edit .*|Move .*|Delete .*)$/ })) {
      expect(isDisabled(button)).toBe(true);
    }
  });

  it("treats an unreadable file the same way", async () => {
    await renderPage(makeAdminUploadFields({ readable: false, errors: [] }));
    await screen.findByRole("article", { name: "ID" });
    expect(isDisabled(screen.getByRole("button", { name: "Add field" }))).toBe(true);
    expect(screen.getByText(/can't be read or has errors/)).toBeTruthy();
    for (const sw of screen.getAllByRole("switch")) expect(isDisabled(sw)).toBe(true);
  });

  it("turns off 'Create a new field' at the cap, counting inactive fields, with its reason", async () => {
    const custom: UploadField[] = Array.from({ length: 10 }, (_, i) =>
      makeCustomField({
        id: `campo_${i}`,
        label: { es: `Campo ${i}`, en: `Field ${i}` },
        enabled: i >= 2,
      })
    );
    await renderPage(
      makeAdminUploadFields({ fields: [...makeAdminUploadFields().fields, ...custom] })
    );
    await screen.findByRole("article", { name: "Field 0" });
    const sentence = "You reached the limit of 10 custom fields in this report.";
    expect(screen.getByText(sentence)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add field" }));
    const create = await screen.findByRole("menuitem", { name: /Create a new field/ });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    expect(within(create).getByText(sentence)).toBeTruthy();
  });

  it("shows the API's reason when a switch is refused", async () => {
    vi.mocked(setAdminFieldEnabled).mockRejectedValue(
      new AdminApiError(400, "'association' can't be disabled right now")
    );
    await renderPage();
    fireEvent.click(await screen.findByRole("switch", { name: "Activate the field Cooperative in this report" }));
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "The field couldn't be changed. The server refused the change: 'association' can't be disabled right now",
        type: "error",
      })
    );
  });

  it("reloads the list after a refused reorder", async () => {
    vi.mocked(reorderAdminFields).mockRejectedValue(
      new AdminApiError(400, "The order must list every field exactly once")
    );
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Move Crop type up" }));
    await waitFor(() => expect(listAdminFields).toHaveBeenCalledTimes(2));
    expect(openSnackbar).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
  });

  it("changes required through the update route, sending only that flag", async () => {
    const custom = makeCustomField();
    vi.mocked(updateAdminField).mockResolvedValue({ ...custom, required: true });
    await renderPage(
      makeAdminUploadFields({ fields: [...makeAdminUploadFields().fields, custom] })
    );
    fireEvent.click(
      await screen.findByRole("switch", { name: "Make the field RFA certification required" })
    );
    await waitFor(() =>
      expect(updateAdminField).toHaveBeenCalledWith("token", "eudr", "certificac", {
        required: true,
      })
    );
  });

  it("sends only the report flag for region, so its default label is not stored", async () => {
    const data = makeAdminUploadFields();
    const region = data.fields.find((f) => f.id === "region") as UploadField;
    vi.mocked(updateAdminField).mockResolvedValue({ ...region, inReport: false });
    await renderPage(data);
    fireEvent.click(await screen.findByRole("switch", { name: "Print the field Region in the PDF" }));
    await waitFor(() =>
      expect(updateAdminField).toHaveBeenCalledWith("token", "eudr", "region", { inReport: false })
    );
  });

  it("adds a created field at the end of the list", async () => {
    vi.mocked(createAdminField).mockResolvedValue(makeCustomField());
    await renderPage();
    await openCreateForm();
    fireEvent.change(await screen.findByLabelText("Name in Spanish"), {
      target: { value: "Certificación RFA" },
    });
    fireEvent.change(screen.getByLabelText("Name in English"), {
      target: { value: "RFA certification" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(order().at(-1)).toBe("RFA certification"));
    expect(row("RFA certification").getByText("Key: certificac")).toBeTruthy();
  });

  it("passes the page's fields to the form so a coded refusal names a field by its label", async () => {
    vi.mocked(createAdminField).mockRejectedValue(
      new AdminApiError(400, {
        code: "label_geo_name",
        message: "The label is a geo file attribute name of field 'production'",
        params: { field: "production", name: "CANTIDAD" },
      })
    );
    await renderPage();
    await openCreateForm();
    fireEvent.change(await screen.findByLabelText("Name in Spanish"), {
      target: { value: "CANTIDAD" },
    });
    fireEvent.change(screen.getByLabelText("Name in English"), {
      target: { value: "Quantity" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /^Text/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        "The field couldn't be saved. «CANTIDAD» is the name the app reads «Production» with in geo files. Choose another name."
      )
    ).toBeTruthy();
  });

  describe("edit and delete icons", () => {
    const withCustom = () =>
      makeAdminUploadFields({
        fields: [...makeAdminUploadFields().fields, makeCustomField()],
      });

    it("gives the custom and suggested rows a delete button, and every row a named edit button", async () => {
      await renderPage(withCustom());
      await screen.findByRole("article", { name: "RFA certification" });
      expect(screen.getAllByRole("button", { name: /^Delete / }).map((b) => b.getAttribute("aria-label"))).toEqual([
        "Delete Production end date",
        "Delete Region",
        "Delete Cooperative",
        "Delete RFA certification",
      ]);
      expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
      expect(screen.queryByText("Edit")).toBeNull();
      for (const article of screen.getAllByRole("article")) {
        const name = article.getAttribute("aria-label");
        expect(within(article).getByRole("button", { name: `Edit ${name}` })).toBeTruthy();
      }
    });

    it("gives the EUDR minimum a delete button in another report", async () => {
      await renderPage(makeAdminUploadFields(), "organico");
      await screen.findByRole("article", { name: "Crop type" });
      const labels = screen.getAllByRole("button", { name: /^Delete / }).map((b) => b.getAttribute("aria-label"));
      for (const name of ["Production date", "Production", "Crop type"]) {
        expect(labels).toContain(`Delete ${name}`);
      }
      for (const name of ["ID", "Producer name", "Coordinates", "Area [hectares]", "Documents"]) {
        expect(labels).not.toContain(`Delete ${name}`);
      }
    });

    it("opens the edit form from the pencil", async () => {
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Edit RFA certification" }));
      expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
    });

    it("opens a modal that names the field and its key, and Cancel doesn't call the API", async () => {
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete RFA certification" }));
      const modal = await screen.findByRole("dialog");
      expect(within(modal).getByText("Delete the field RFA certification?")).toBeTruthy();
      expect(modal.getAttribute("aria-describedby")).toBeTruthy();
      expect(within(modal).getByText(/Its key certificac stays reserved/)).toBeTruthy();
      fireEvent.click(within(modal).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(deleteAdminField).not.toHaveBeenCalled();
    });

    it("says a custom field is deleted from this report and names no other report", async () => {
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete RFA certification" }));
      const modal = await screen.findByRole("dialog");
      expect(within(modal).getByText(/It is deleted from this report/)).toBeTruthy();
      expect(within(modal).queryByText(/also removed from/)).toBeNull();
      expect(within(modal).queryByText(/Organic/)).toBeNull();
    });

    it("removes a suggested field after a modal that says it can be added again", async () => {
      const without = makeAdminUploadFields({
        fields: makeAdminUploadFields().fields.filter((f) => f.id !== "region"),
      });
      vi.mocked(deleteAdminField).mockResolvedValue(without);
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete Region" }));
      const modal = await screen.findByRole("dialog");
      expect(within(modal).getByText("Remove Region from this report?")).toBeTruthy();
      expect(within(modal).getByText(/You can add it again with «Add field»/)).toBeTruthy();
      fireEvent.click(within(modal).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(deleteAdminField).toHaveBeenCalledWith("token", "eudr", "region"));
      await waitFor(() => expect(screen.queryByRole("article", { name: "Region" })).toBeNull());
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "You removed Region from this report.",
        type: "success",
      });
    });

    it("deletes once on confirm, shows the returned list and says it was deleted", async () => {
      vi.mocked(deleteAdminField).mockResolvedValue(makeAdminUploadFields());
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete RFA certification" }));
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(deleteAdminField).toHaveBeenCalledTimes(1));
      expect(deleteAdminField).toHaveBeenCalledWith("token", "eudr", "certificac");
      await waitFor(() => expect(screen.queryByRole("article", { name: "RFA certification" })).toBeNull());
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "You deleted the field RFA certification.",
        type: "success",
      });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("shows the API's reason when the deletion is refused, and closes the modal", async () => {
      vi.mocked(deleteAdminField).mockRejectedValue(
        new AdminApiError(400, "'certificac' can't be deleted")
      );
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete RFA certification" }));
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
      await waitFor(() =>
        expect(openSnackbar).toHaveBeenCalledWith({
          message:
            "The field couldn't be deleted. The server refused the change: 'certificac' can't be deleted",
          type: "error",
        })
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(listAdminFields).toHaveBeenCalledTimes(1);
    });

    it("reloads the list when the field was already deleted (404)", async () => {
      vi.mocked(deleteAdminField).mockRejectedValue(new AdminApiError(404, "Unknown field"));
      await renderPage(withCustom());
      fireEvent.click(await screen.findByRole("button", { name: "Delete RFA certification" }));
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(listAdminFields).toHaveBeenCalledTimes(2));
      expect(openSnackbar).toHaveBeenCalledWith(expect.objectContaining({ type: "error" }));
    });

    it("turns the delete button off when the file can't be written", async () => {
      await renderPage(
        makeAdminUploadFields({
          fields: [...makeAdminUploadFields().fields, makeCustomField()],
          errors: ["entry 3 ('lote'): type: invalid"],
        })
      );
      const button = await screen.findByRole("button", { name: "Delete RFA certification" });
      expect(isDisabled(button)).toBe(true);
    });
  });

  describe("Add field", () => {
    const withoutRegion = () => {
      const all = makeAdminUploadFields().fields;
      const region = all.find((f) => f.id === "region") as BuiltinUploadField;
      return {
        region,
        data: makeAdminUploadFields({
          fields: all.filter((f) => f.id !== "region"),
          availableBuiltins: [region],
        }),
      };
    };

    it("adds the chosen suggested field and renders the returned list", async () => {
      const { data } = withoutRegion();
      vi.mocked(addAdminBuiltinField).mockResolvedValue(makeAdminUploadFields());
      await renderPage(data, "organico");
      await screen.findByRole("article", { name: "Cooperative" });
      expect(screen.queryByRole("article", { name: "Region" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Add field" }));
      fireEvent.click(await screen.findByRole("menuitem", { name: "Region" }));
      await waitFor(() =>
        expect(addAdminBuiltinField).toHaveBeenCalledWith("token", "organico", "region")
      );
      expect(await screen.findByRole("article", { name: "Region" })).toBeTruthy();
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "You added Region to this report.",
        type: "success",
      });
    });

    it("reloads the list when the add is refused with 400", async () => {
      const { data } = withoutRegion();
      vi.mocked(addAdminBuiltinField).mockRejectedValue(
        new AdminApiError(400, "The report already has 'region'")
      );
      await renderPage(data, "organico");
      fireEvent.click(await screen.findByRole("button", { name: "Add field" }));
      fireEvent.click(await screen.findByRole("menuitem", { name: "Region" }));
      await waitFor(() => expect(listAdminFields).toHaveBeenCalledTimes(2));
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "The field couldn't be added. The server refused the change: The report already has 'region'",
        type: "error",
      });
    });
  });
});
