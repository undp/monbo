import { cleanup, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it } from "vitest";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import type { FarmRow } from "@/interfaces/FarmRow";
import type { UploadField } from "@/interfaces/UploadField";
import { EudrGapsBanner } from "./EudrGapsBanner";

const fields = defaultFields.map((field) =>
  field.id === "productionDate" || field.id === "production"
    ? { ...field, required: false }
    : field
) as UploadField[];

const farm = (patch: Partial<FarmRow> = {}): FarmRow => ({
  id: "F",
  producerName: "Ana",
  cropType: "Cacao",
  productionDate: "01/01/2024",
  productionQuantity: 5,
  productionQuantityUnit: "kg",
  geometryType: "Polygon",
  farmCoordinates: "POINT (0 0)",
  documents: [],
  ...patch,
});

const renderBanner = async (
  rows: FarmRow[],
  list: UploadField[] | null,
  locale: TestLocale = "es"
) => {
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <EudrGapsBanner rows={rows} fields={list} />
    </I18nextProvider>
  );
};

describe("EudrGapsBanner", () => {
  afterEach(cleanup);

  it("counts the farms and each field in Spanish, with the hint", async () => {
    await renderBanner(
      [
        farm({ productionDate: undefined }),
        farm({ productionQuantity: undefined }),
        farm({ productionDate: undefined, productionQuantity: undefined }),
      ],
      fields
    );

    const notice = screen.getByRole("status");
    expect(notice.textContent).toContain(
      "3 parcelas sin datos necesarios para la EUDR: Fecha producción (2), Producción (2)."
    );
    expect(notice.textContent).toContain(
      "Puedes continuar igual; complétalos si vas a declarar estas parcelas en la debida diligencia EUDR."
    );
  });

  it("speaks English for one farm", async () => {
    await renderBanner([farm({ productionQuantity: undefined })], fields, "en");

    expect(screen.getByRole("status").textContent).toContain(
      "1 farm without data needed for the EUDR: Production (1)."
    );
  });

  it("renders nothing without a gap", async () => {
    await renderBanner([farm()], fields);

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("renders nothing while the fields are null", async () => {
    await renderBanner([farm({ cropType: undefined })], null);

    expect(screen.queryByRole("status")).toBeNull();
  });
});
