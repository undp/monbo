import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import type { BuiltinUploadField, UploadField } from "@/interfaces/UploadField";
import { makeAdminUploadFields } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { AddFieldMenu } from "./AddFieldMenu";

const all = makeAdminUploadFields().fields;
const builtin = (id: string) => all.find((f) => f.id === id) as BuiltinUploadField;
const without = (...ids: string[]): UploadField[] => all.filter((f) => !ids.includes(f.id));

const renderMenu = async (
  props: Partial<React.ComponentProps<typeof AddFieldMenu>> = {},
  language: "es" | "en" = "es"
) => {
  const onAddBuiltin = vi.fn();
  const onCreate = vi.fn();
  const i18n = await createTestI18n(language);
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <AddFieldMenu
          available={[builtin("region"), builtin("productionDateEnd")]}
          fields={all}
          capReached={false}
          customFieldsMax={10}
          disabled={false}
          onAddBuiltin={onAddBuiltin}
          onCreate={onCreate}
          {...props}
        />
      </I18nextProvider>
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /Agregar campo|Add field/ }));
  await screen.findByRole("menu");
  return { onAddBuiltin, onCreate };
};

describe("AddFieldMenu", () => {
  it("lists the suggested fields by label and «Crear campo nuevo»", async () => {
    await renderMenu();
    const menu = within(screen.getByRole("menu"));
    expect(menu.getByText("Campos sugeridos")).toBeTruthy();
    expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Región",
      "Fecha fin producción",
      "Crear campo nuevo",
    ]);
  });

  it("adds the chosen field and closes the menu", async () => {
    const { onAddBuiltin, onCreate } = await renderMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Región" }));
    expect(onAddBuiltin).toHaveBeenCalledWith("region");
    expect(onCreate).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("waits for an active production date to offer the end date, with its reason", async () => {
    await renderMenu({ fields: without("productionDate") });
    const end = screen.getByRole("menuitem", { name: /Fecha fin producción/ });
    expect(end.getAttribute("aria-disabled")).toBe("true");
    expect(within(end).getByText("Agrega y activa primero la fecha de producción.")).toBeTruthy();
  });

  it("offers the end date when the production date is active", async () => {
    await renderMenu();
    const end = screen.getByRole("menuitem", { name: "Fecha fin producción" });
    expect(end.getAttribute("aria-disabled")).toBeNull();
  });

  it("says the report has every suggested field when none is left", async () => {
    await renderMenu({ available: [] });
    expect(screen.getByText("Este informe ya tiene todos los campos sugeridos.")).toBeTruthy();
  });

  it("creates a new field and closes the menu", async () => {
    const { onCreate } = await renderMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Crear campo nuevo" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("turns «Crear campo nuevo» off at the cap and says why", async () => {
    await renderMenu({ capReached: true });
    const create = screen.getByRole("menuitem", { name: /Crear campo nuevo/ });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    expect(
      within(create).getByText("Llegaste al límite de 10 campos propios en este informe.")
    ).toBeTruthy();
  });

  it("speaks English", async () => {
    await renderMenu({}, "en");
    const menu = within(screen.getByRole("menu"));
    expect(menu.getByText("Suggested fields")).toBeTruthy();
    expect(menu.getByRole("menuitem", { name: "Region" })).toBeTruthy();
    expect(menu.getByRole("menuitem", { name: "Create a new field" })).toBeTruthy();
  });
});
