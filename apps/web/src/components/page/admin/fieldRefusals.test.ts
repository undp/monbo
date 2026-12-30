import { describe, expect, it } from "vitest";
import { AdminApiError } from "@/api/adminLayers";
import { makeAdminUploadFields, makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { codedRefusalMessage, fieldRefusalMessage } from "./fieldRefusals";

const FIELDS = [...makeAdminUploadFields().fields, makeCustomField()];
const refusal = (code: string, params: Record<string, string | number> = {}) =>
  new AdminApiError(400, { code, message: "English", params });

const message = async (error: unknown, language: "es" | "en", fields = FIELDS) => {
  const i18n = await createTestI18n(language);
  return fieldRefusalMessage(error, i18n.t, fields, language);
};

describe("fieldRefusalMessage", () => {
  it.each([
    ["label_line_break", {}, "El nombre no puede tener saltos de línea."],
    [
      "label_fixed_header",
      { field: "production", name: "cantidad producción" },
      "«cantidad producción» es un encabezado fijo de la plantilla (campo «Producción»). Elige otro nombre.",
    ],
    [
      "label_geo_name",
      { field: "production", name: "CANTIDAD" },
      "«CANTIDAD» es el nombre con que la app lee «Producción» en los archivos geográficos. Elige otro nombre.",
    ],
    [
      "label_export_name",
      { name: "Status" },
      "«Status» es un nombre que las exportaciones escriben por su cuenta. Elige otro nombre.",
    ],
    ["label_used", { field: "certificac" }, "El campo «Certificación RFA» ya usa este nombre. Elige otro nombre."],
    ["label_is_key", { field: "certificac" }, "Este nombre es la clave del campo «Certificación RFA». Elige otro nombre."],
    ["custom_fields_cap", { max: 10 }, "Llegaste al límite de 10 campos propios en este informe, contando los desactivados."],
  ])("says %s in Spanish", async (code, params, expected) => {
    expect(await message(refusal(code, params), "es")).toBe(expected);
  });

  it("names the other field by its English label in English", async () => {
    expect(await message(refusal("label_used", { field: "certificac" }), "en")).toBe(
      "The field «RFA certification» already uses this name. Choose another name."
    );
  });

  it("interpolates a param named like an i18next option", async () => {
    expect(await message(refusal("label_line_break", { lng: 5 }), "es")).toBe(
      "El nombre no puede tener saltos de línea."
    );
  });

  it("shows the key of a field the page doesn't know", async () => {
    expect(await message(refusal("label_used", { field: "ghost" }), "es")).toBe(
      "El campo «ghost» ya usa este nombre. Elige otro nombre."
    );
  });

  it("doesn't escape the names it shows", async () => {
    expect(await message(refusal("label_export_name", { name: "A & B" }), "en")).toContain("«A & B»");
  });

  it("is null for an unknown code, a string detail and anything else", async () => {
    expect(await message(refusal("something_new"), "es")).toBeNull();
    expect(await message(new AdminApiError(400, "The type can't change"), "es")).toBeNull();
    expect(await message(new Error("x"), "es")).toBeNull();
  });
});

describe("codedRefusalMessage", () => {
  it("returns the API message of a coded detail only", () => {
    expect(codedRefusalMessage(refusal("something_new"))).toBe("English");
    expect(codedRefusalMessage(new AdminApiError(400, "text"))).toBeNull();
  });
});
