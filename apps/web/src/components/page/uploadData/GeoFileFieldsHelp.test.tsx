import { render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";
import { makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields } from "@/test/uploadFields";
import { GeoFileFieldsHelp } from "./GeoFileFieldsHelp";

const renderHelp = async (uploadFields: UploadField[] | null) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider
        value={makeDataContext({ uploadFields, selectedCountry: "CO" })}
      >
        <GeoFileFieldsHelp open onClose={vi.fn()} />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

const rowOf = (name: RegExp) => {
  const row = screen.queryByRole("row", { name });
  return row ? within(row).getAllByRole("cell").map((cell) => cell.textContent) : null;
};

describe("GeoFileFieldsHelp", () => {
  it("lists the country's fields: required ones starred, custom ones with their names", async () => {
    await renderHelp([
      ...defaultUploadFields.map((field) =>
        field.id === "association" ? { ...field, enabled: false } : field
      ),
      makeCustomField({ id: "cert_rfa", required: true }),
    ] as UploadField[]);

    expect(rowOf(/Certificación RFA/)).toEqual([
      "Certificación RFA *",
      "cert_rfa",
      "CERT_RFA",
    ]);
    expect(rowOf(/Asociación/)).toBeNull();
    expect(screen.getByText(/también se reconocen por su nombre en español o en inglés/)).not.toBeNull();
  });

  it("lists the default fields, the documents as one row, and no custom note", async () => {
    await renderHelp(null);

    expect(rowOf(/ID de la parcela/)).toEqual(["ID de la parcela", "id", "ID"]);
    expect(rowOf(/Nombre productor/)?.[0]).toBe("Nombre productor * EUDR");
    expect(rowOf(/Fecha producción \*/)?.[0]).toBe("Fecha producción * EUDR");
    expect(rowOf(/Cantidad producción/)?.[0]).toBe("Cantidad producción * EUDR");
    expect(rowOf(/Unidad cantidad/)?.[0]).toBe("Unidad cantidad producción * EUDR");
    expect(rowOf(/Tipo de cultivo/)?.[0]).toBe("Tipo de cultivo * EUDR");
    expect(rowOf(/Fecha fin producción/)?.[0]).toBe(
      "Fecha fin producción (solo para un rango)"
    );
    expect(rowOf(/Región/)?.[0]).toBe("Región");
    expect(rowOf(/Documentos/)).toEqual([
      "Documentos (hasta 3)",
      "documentName1…3 / documentUrl1…3",
      "DOC1_NOM, DOC1_URL…DOC3_URL",
    ]);
    expect(screen.queryByText(/campos personalizados/)).toBeNull();
    expect(screen.getAllByText(/\*/).filter((node) => node.tagName === "TD")).toHaveLength(5);
  });

  it("marks a custom field marked for the EUDR", async () => {
    await renderHelp([
      ...defaultUploadFields,
      makeCustomField({ id: "cert_rfa", eudr: true }),
    ] as UploadField[]);

    expect(rowOf(/Certificación RFA/)?.[0]).toBe("Certificación RFA EUDR");
    expect(rowOf(/Región/)?.[0]).toBe("Región");
  });

  it("explains the mark", async () => {
    await renderHelp(null);

    expect(
      screen.getByText(
        "EUDR: dato necesario para la debida diligencia EUDR; no es obligatorio para cargar el archivo."
      )
    ).not.toBeNull();
  });
});
