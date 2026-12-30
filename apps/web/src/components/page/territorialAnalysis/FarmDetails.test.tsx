import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext } from "@/context/DataContext";
import type { FarmData } from "@/interfaces/Farm";
import type { CustomUploadField, UploadField } from "@/interfaces/UploadField";
import type { DataContextValue } from "@/context/DataContext";
import {
  makeCategory,
  makeFarm,
  makeMap,
  makeMapResults,
  makePolygonFarm,
  makeRuntimeConfig,
} from "@/test/factories";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { createTestI18n } from "@/test/i18n";
import { setSearchParams } from "@/test/navigation";
import { makeReport } from "@/test/uploadFields";
import { makeDataContext } from "@/test/renderWithData";
import { FarmDetails } from "./FarmDetails";

const renderDetails = async (
  farm: FarmData,
  onClose = () => {},
  value: number | null = null,
  uploadFields: UploadField[] | null = null,
  overrides: Partial<DataContextValue> = {},
  layout?: "panel" | "page"
) => {
  const i18n = await createTestI18n("es");
  const context = makeDataContext({
    farmsData: [farm],
    territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [makeMap({ id: 1 })], excludedFarms: [], countryAlerts: [] },
    territorialAnalysisResults: [makeMapResults(1, { [farm.id]: value })],
    availableCategories: [makeCategory()],
    uploadReports: uploadFields ? [makeReport(uploadFields)] : null,
    ...overrides,
  });
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={context}>
        <FarmDetails farm={farm} onClose={onClose} layout={layout} />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

const DEFAULT_FIELDS = defaultFields as UploadField[];

const custom = (overrides: Partial<CustomUploadField> = {}): CustomUploadField => ({
  kind: "custom",
  id: "rfa",
  type: "text",
  label: { es: "Certificación RFA", en: "RFA certification" },
  example: null,
  enabled: true,
  required: false,
  inReport: true,
  ...overrides,
});

const withCustom = (field: CustomUploadField): UploadField[] => [...DEFAULT_FIELDS, field];

/** A farm with no region, association, documents or attributes. */
const bareFarm = (overrides: Partial<FarmData> = {}) =>
  makeFarm({ region: null, association: null, documents: [], attributes: {}, ...overrides });

const TODAY_LABELS = [
  "Productor:",
  "Polígono:",
  "Área:",
  "Tipo de cultivo:",
  "Resultado (GFW):",
];

/** The labels of the detail's rows, in order. */
const labels = () => screen.getAllByText(/:$/).map((element) => element.textContent);

/** The value next to the "Área:" label. */
const surface = () => screen.getByText(/^Área/).nextElementSibling?.textContent;

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 2, overlapThresholdPercentage: 1 }));
  setSearchParams({ selectedMap: "1" });
});

describe("FarmDetails", () => {
  it("shows the farm's area in its section", async () => {
    await renderDetails(makeFarm({ polygon: { ...makeFarm().polygon, area: 12345 } }));

    expect(screen.getByRole("region", { name: "Detalle del polígono" })).toBeTruthy();
    expect(surface()).toBe("1,23 ha");
  });

  it("shows a dash, not -1 m², for an area that could not be computed", async () => {
    await renderDetails(makeFarm({ polygon: { ...makeFarm().polygon, area: -1 } }));

    expect(surface()).toBe("—");
  });

  it("shows the producer, the ID and the crop", async () => {
    await renderDetails(makeFarm({ id: "F07", producer: "Luis Soto", cropType: "Cacao" }));

    expect(screen.getByText("Luis Soto")).toBeTruthy();
    expect(screen.getByText("F07")).toBeTruthy();
    expect(screen.getByText("Cacao")).toBeTruthy();
  });

  it("reads a farm smaller than the layer's pixel as not assessable", async () => {
    await renderDetails(
      makeFarm({ polygon: { ...makeFarm().polygon, area: 40 } }),
      () => {},
      0
    );

    expect(screen.getByText("No evaluable a 30 m")).toBeTruthy();
    expect(screen.queryByText("Libre de deforestación")).toBeNull();
  });

  it("reads a flagged point with its label alone and a polygon with its share", async () => {
    await renderDetails(makeFarm(), () => {}, 0.05);
    expect(screen.getByText("Con deforestación")).toBeTruthy();
    expect(screen.queryByText(/del área/)).toBeNull();
    cleanup();

    await renderDetails(makePolygonFarm(), () => {}, 0.05);
    expect(screen.getByText("5% del área · Con deforestación")).toBeTruthy();
  });

  it("reads the category's label for a farm of at least one pixel", async () => {
    await renderDetails(makeFarm(), () => {}, 0);

    expect(screen.getByText("Libre de deforestación")).toBeTruthy();
  });

  it("shows today's rows with the default fields and a farm without configurable values", async () => {
    await renderDetails(bareFarm(), () => {}, 0, DEFAULT_FIELDS);

    expect(labels()).toEqual(TODAY_LABELS);
  });

  it("shows today's rows while the country's fields have not arrived", async () => {
    await renderDetails(bareFarm({ region: "Alajuela" }), () => {}, 0, null);

    expect(labels()).toEqual(TODAY_LABELS);
  });

  it("shows the fields of the report the farms were parsed with, not the one chosen after", async () => {
    const organico = custom({ id: "cert_org", label: { es: "Certificación orgánica", en: "Organic certification" } });
    await renderDetails(bareFarm({ attributes: { cert_org: "ORG-1" } }), () => {}, 0, null, {
      uploadReports: [
        makeReport(DEFAULT_FIELDS),
        makeReport(withCustom(organico), { id: "organico", builtin: false }),
      ],
      farmsReportId: "organico",
      selectedReportId: "eudr",
    });

    expect(screen.getByText("Certificación orgánica:").nextElementSibling?.textContent).toBe("ORG-1");
  });

  it("shows today's rows when the report the farms were parsed with is gone", async () => {
    await renderDetails(bareFarm({ attributes: { rfa: "RA-123" } }), () => {}, 0, null, {
      uploadReports: [makeReport(withCustom(custom()))],
      farmsReportId: "sello",
    });

    expect(labels()).toEqual(TODAY_LABELS);
  });

  it("shows a custom field with a value between the crop and the result", async () => {
    await renderDetails(
      bareFarm({ attributes: { rfa: "RA-123" } }),
      () => {},
      0,
      withCustom(custom())
    );

    expect(labels()).toEqual([...TODAY_LABELS.slice(0, 4), "Certificación RFA:", TODAY_LABELS[4]]);
    expect(screen.getByText("Certificación RFA:").nextElementSibling?.textContent).toBe("RA-123");
  });

  it("hides a custom field without a value", async () => {
    await renderDetails(bareFarm(), () => {}, 0, withCustom(custom()));

    expect(screen.queryByText("Certificación RFA:")).toBeNull();
  });

  it("hides a disabled custom field that has a value", async () => {
    await renderDetails(
      bareFarm({ attributes: { rfa: "RA-123" } }),
      () => {},
      0,
      withCustom(custom({ enabled: false }))
    );

    expect(screen.queryByText("Certificación RFA:")).toBeNull();
    expect(screen.queryByText("RA-123")).toBeNull();
  });

  it("links an http(s) value in a new tab", async () => {
    await renderDetails(
      bareFarm({ attributes: { rfa: "https://example.org/cert.pdf" } }),
      () => {},
      0,
      withCustom(custom({ type: "link" }))
    );

    const link = screen.getByRole("link", { name: "https://example.org/cert.pdf" });
    expect(link.getAttribute("href")).toBe("https://example.org/cert.pdf");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("shows a value that is not an http(s) link as text", async () => {
    await renderDetails(
      bareFarm({ attributes: { rfa: "javascript:alert(1)" } }),
      () => {},
      0,
      withCustom(custom({ type: "link" }))
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("javascript:alert(1)")).toBeTruthy();
  });

  it("closes from its button", async () => {
    const onClose = vi.fn();
    await renderDetails(makeFarm(), onClose);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar detalle" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no crop row for a farm without a crop type", async () => {
    await renderDetails(bareFarm({ cropType: null }), () => {}, 0, DEFAULT_FIELDS);

    expect(labels()).toEqual(TODAY_LABELS.filter((label) => label !== "Tipo de cultivo:"));
  });

  it("shows the documents, a core field, with the stored flags of a country", async () => {
    const fields = DEFAULT_FIELDS.map((field) =>
      field.id === "documents" ? { ...field, inReport: false } : field
    );
    await renderDetails(
      bareFarm({ documents: [{ name: "Escritura", url: "https://example.org/e.pdf" }] }),
      () => {},
      0,
      fields
    );

    expect(screen.getByRole("link", { name: /Escritura/ })).toBeTruthy();
  });
});

describe("FarmDetails on a page layout", () => {
  const renderPage = (farm: FarmData, onClose = () => {}) =>
    renderDetails(farm, onClose, 0, DEFAULT_FIELDS, {}, "page");

  it("reads the back button, the farm, the layer's result and the rows in order", async () => {
    await renderPage(
      bareFarm({ id: "F07", producer: "Luis Soto", cropType: "Cacao" })
    );

    const text = screen.getByRole("region", { name: "Detalle del polígono" }).textContent!;
    const positions = [
      "Volver a la lista",
      "F07",
      "Luis Soto",
      "GFW",
      "Libre de deforestación",
      "Área",
      "Tipo de cultivo",
      "Cacao",
    ].map((part) => text.indexOf(part));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("puts each label above its value, without a colon", async () => {
    await renderPage(bareFarm());

    expect(screen.queryAllByText(/:$/)).toEqual([]);
    expect(screen.getByText("Área")).toBeTruthy();
  });

  it("goes back to the list from its button", async () => {
    const onClose = vi.fn();
    await renderPage(bareFarm(), onClose);

    fireEvent.click(screen.getByRole("button", { name: "Volver a la lista" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no close icon of the panel", async () => {
    await renderPage(bareFarm());

    expect(screen.queryByRole("button", { name: "Cerrar detalle" })).toBeNull();
  });
});
