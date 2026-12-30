import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { FarmData } from "@/interfaces/Farm";
import type {
  InconsistentPolygonData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { makeFarm, makeRuntimeConfig} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router, setPathname, setSearchParams } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { stubViewportWidth } from "@/test/viewport";
import type { ManualSource, UploadSource } from "@/utils/uploadSources";
import { ValidationResultsTable } from "./ValidationResultsTable";

// The modals draw on Google Maps; these tests read their lists and controls.
vi.mock("@/components/reusable/Map", () => ({
  Map: () => <div data-testid="map" />,
}));

const overlap = (a: string, b: string, area = 1200): InconsistentPolygonData => ({
  type: "overlap",
  farmIds: [a, b],
  data: {
    area,
    center: { lat: 0, lng: 0 },
    parts: [],
    percentage: 0.4,
    criticality: "MEDIUM",
  },
});

const FARMS: FarmData[] = [
  makeFarm({
    id: "CO-001",
    producer: "Ana Gómez",
    origin: { method: "excel", fileName: "fincas.xlsx" },
  }),
  makeFarm({ id: "CO-003", producer: "Coop. Río" }),
  makeFarm({ id: "CO-006", producer: "Luis Pérez" }),
  makeFarm({
    id: "CO-007",
    producer: "Marta Díaz",
    origin: { method: "manual", fileName: null },
  }),
  makeFarm({
    id: "CO-005",
    producer: "Jorge Ruiz",
    polygon: { type: "polygon", area: null, details: null },
  }),
  makeFarm({
    id: "CO-008",
    producer: "Rosa León",
    polygon: { type: "point", areaEstimated: true, area: 35.93, details: { center: { lat: 0, lng: 0 }, radius: 3 } },
  }),
  makeFarm({
    id: "CO-009",
    producer: "Pedro Soto",
    polygon: { type: "polygon", area: -1, details: null },
  }),
];

const RESULTS: ValidateFarmsResponse = {
  farmResults: [
    { farmId: "CO-001", status: "VALID" },
    { farmId: "CO-003", status: "NOT_VALID" },
    { farmId: "CO-006", status: "NOT_VALID" },
    { farmId: "CO-007", status: "NOT_VALID" },
    { farmId: "CO-005", status: "NOT_VALID" },
    { farmId: "CO-008", status: "VALID" },
    { farmId: "CO-009", status: "NOT_VALID" },
  ],
  inconsistencies: [
    overlap("CO-003", "CO-006", 1200),
    overlap("CO-007", "CO-006", 800),
    { type: "empty_polygon", farmIds: ["CO-005"], data: null },
    {
      type: "invalid_geometry",
      farmIds: ["CO-009"],
      data: { reason: "Self-intersection[0 0]" },
    },
  ],
  countryAlerts: [],
};

/** The table over a real results state, so a manual validation shows up. */
const FLOW_LIST: UploadSource[] = [
  {
    kind: "manual",
    key: "drawn-1",
    row: {} as ManualSource["row"],
    readWith: null,
    problems: NO_ROW_PROBLEMS,
  },
];

/** The flow's upload list: kept, emptied after the farms were parsed from it, or none. */
type ListState = "kept" | "emptied" | "none";

const openSnackbar = vi.fn();

const Harness = ({
  list,
  initial,
  initialFarms,
}: {
  list: ListState;
  initial: ValidateFarmsResponse;
  initialFarms: FarmData[];
}) => {
  const [results, setResults] = useState<ValidateFarmsResponse | null>(initial);
  const [farms, setFarms] = useState<FarmData[] | null>(initialFarms);
  // The router's replace changes the URL the page reads, as in the app
  const [, setUrl] = useState("");
  router.replace.mockImplementation((url: string) => {
    setSearchParams(Object.fromEntries(new URL(url, "http://test").searchParams));
    setUrl(url);
  });
  return (
    <SnackbarContext.Provider value={{ openSnackbar }}>
      <DataContext.Provider
        value={makeDataContext({
          farmsData: farms,
          setFarmsData: setFarms,
          polygonsValidationResults: results,
          territorialAnalysisResults: null,
          setPolygonsValidationResults: setResults,
          uploadSources: list === "kept" ? FLOW_LIST : [],
          farmsSourcesRevision: list === "none" ? null : 3,
        })}
      >
        <ValidationResultsTable />
      </DataContext.Provider>
    </SnackbarContext.Provider>
  );
};

const renderTable = async ({
  list = "kept" as ListState,
  results = RESULTS,
  farms = FARMS,
} = {}) => {
  setPathname("/es/polygons-validation");
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <Harness list={list} initial={results} initialFarms={farms} />
    </I18nextProvider>
  );
};

/** The results row of a farm, if the table lists it. */
const findRow = (id: string) =>
  screen
    .getAllByRole("row", { hidden: true })
    .find(
      (row) =>
        !row.closest('[role="dialog"]') &&
        row.closest("tbody") &&
        within(row).queryByText(id)
    );

/** The results row of a farm; also while a modal hides the page behind it. */
const rowOf = (id: string) => findRow(id)!;

const tab = (name: string) => screen.getByRole("tab", { name, hidden: true });
const READY_TAB = "Listos (2)";
const ERROR_TAB = "Con error de geometría (2)";
const OVERLAP_TAB = "Superpuestos (3)";

const filterKeeping = (column: string, hide: string) => {
  fireEvent.click(screen.getByRole("button", { name: `Filtrar ${column}` }));
  fireEvent.click(screen.getByRole("checkbox", { name: hide }));
  fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
};

afterEach(() => vi.unstubAllGlobals());

describe("ValidationResultsTable", () => {
  it("opens on the overlap tab, with the count of each tab", async () => {
    await renderTable();

    expect(tab(READY_TAB).getAttribute("aria-selected")).toBe("false");
    expect(tab(OVERLAP_TAB).getAttribute("aria-selected")).toBe("true");
    expect(tab(ERROR_TAB).getAttribute("aria-selected")).toBe("false");
    expect(screen.getAllByRole("table")).toHaveLength(1);
    ["CO-003", "CO-006", "CO-007"].forEach((id) => expect(findRow(id)).toBeTruthy());
    ["CO-001", "CO-005", "CO-009"].forEach((id) => expect(findRow(id)).toBeUndefined());
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(
      tab(OVERLAP_TAB).id
    );
  });

  it("scrolls the tabs sideways when they don't fit", async () => {
    await renderTable();

    expect(tab(OVERLAP_TAB).closest(".MuiTabs-scrollableX")).not.toBeNull();
  });

  it("opens on the error tab when no farm overlaps", async () => {
    await renderTable({
      results: {
        ...RESULTS,
        inconsistencies: RESULTS.inconsistencies.filter(({ type }) => type !== "overlap"),
        farmResults: RESULTS.farmResults.map((result) =>
          ["CO-003", "CO-006", "CO-007"].includes(result.farmId)
            ? { ...result, status: "VALID" as const }
            : result
        ),
      },
    });

    expect(tab("Con error de geometría (2)").getAttribute("aria-selected")).toBe("true");
    expect(findRow("CO-005")).toBeTruthy();
  });

  it("names and counts the tabs like the cards, a farm with both problems in both", async () => {
    await renderTable({
      results: {
        ...RESULTS,
        inconsistencies: [
          ...RESULTS.inconsistencies,
          { type: "empty_polygon", farmIds: ["CO-003"], data: null },
        ],
      },
    });

    expect(tab("Listos (2)")).toBeTruthy();
    expect(tab("Superpuestos (3)")).toBeTruthy();
    expect(tab("Con error de geometría (3)")).toBeTruthy();
    expect(findRow("CO-003")).toBeTruthy();

    fireEvent.click(tab("Con error de geometría (3)"));
    expect(findRow("CO-003")).toBeTruthy();
    expect(findRow("CO-005")).toBeTruthy();
    expect(findRow("CO-006")).toBeUndefined();
  });

  it("opens on the ready tab when every farm is valid", async () => {
    await renderTable({
      results: {
        farmResults: RESULTS.farmResults.map(({ farmId }) => ({
          farmId,
          status: "VALID",
        })),
        countryAlerts: [],
        inconsistencies: [],
      },
    });

    expect(tab("Listos (7)").getAttribute("aria-selected")).toBe("true");

    fireEvent.click(tab("Superpuestos (0)"));
    expect(screen.getByText("No hay polígonos superpuestos.")).toBeTruthy();

    fireEvent.click(tab("Con error de geometría (0)"));
    expect(screen.getByText("No hay polígonos con error de geometría.")).toBeTruthy();
  });

  it("reads the tab from the URL, and ignores an old filter", async () => {
    setSearchParams({ status: "ready" });
    await renderTable();

    expect(tab(READY_TAB).getAttribute("aria-selected")).toBe("true");
    expect(findRow("CO-001")).toBeTruthy();
    expect(findRow("CO-008")).toBeTruthy();
    expect(findRow("CO-003")).toBeUndefined();
  });

  it.each(["valid", "inconsistent", "x"])(
    "falls back to the default tab for the status %s in the URL",
    async (status) => {
      setSearchParams({ status });
      await renderTable();

      expect(tab(OVERLAP_TAB).getAttribute("aria-selected")).toBe("true");
    }
  );

  it("keeps the search in the URL when a tab is chosen", async () => {
    setSearchParams({ search: "Marta" });
    await renderTable();

    fireEvent.click(tab(READY_TAB));

    expect(router.replace).toHaveBeenCalledWith(
      "/es/polygons-validation?search=Marta&status=ready",
      { scroll: false }
    );
  });

  it("shows each farm's status in its tab", async () => {
    await renderTable();

    expect(within(rowOf("CO-003")).getByText("Se superpone con CO-006")).toBeTruthy();
    expect(within(rowOf("CO-006")).getByText("Se superpone con 2 polígonos")).toBeTruthy();

    fireEvent.click(tab(ERROR_TAB));
    expect(within(rowOf("CO-005")).getByText("El polígono no tiene vértices")).toBeTruthy();

    fireEvent.click(tab(READY_TAB));
    expect(within(rowOf("CO-001")).getByText("Listo")).toBeTruthy();
    expect(within(rowOf("CO-001")).queryByRole("button")).toBeNull();
  });

  describe("country alerts", () => {
    const withAlerts = (countryAlerts: ValidateFarmsResponse["countryAlerts"]) => ({
      results: { ...RESULTS, countryAlerts },
    });

    it("shows a valid farm outside its country as ready, with the alert", async () => {
      await renderTable(
        withAlerts([
          {
            type: "outside_declared_country",
            farmId: "CO-001",
            declaredCountry: "CO",
            detectedCountry: "PE",
          },
        ])
      );

      fireEvent.click(tab(READY_TAB));
      const row = rowOf("CO-001");
      expect(within(row).getByText("Listo")).toBeTruthy();
      expect(within(row).getByText("Fuera del país declarado (detectado: PE)")).toBeTruthy();
      expect(within(row).queryByRole("button")).toBeNull();
      expect(within(rowOf("CO-008")).queryByText(/país declarado|frontera/)).toBeNull();
    });

    it("shows the countries a farm crosses into", async () => {
      await renderTable(
        withAlerts([
          {
            type: "crosses_border",
            farmId: "CO-001",
            declaredCountry: "CO",
            otherCountries: ["EC"],
          },
        ])
      );

      fireEvent.click(tab(READY_TAB));
      expect(within(rowOf("CO-001")).getByText("Cruza la frontera (CO, EC)")).toBeTruthy();
    });

    it("keeps the overlap and its action next to the alert", async () => {
      await renderTable(
        withAlerts([
          {
            type: "outside_declared_country",
            farmId: "CO-003",
            declaredCountry: "CO",
            detectedCountry: null,
          },
        ])
      );

      const row = rowOf("CO-003");
      expect(within(row).getByText("Se superpone con CO-006")).toBeTruthy();
      expect(within(row).getByRole("button", { name: /Validar manualmente/ })).toBeTruthy();
      expect(
        within(row).getByText("Fuera del país declarado (ningún país)")
      ).toBeTruthy();
    });

    it("shows no alert line for a farm without one", async () => {
      await renderTable();

      expect(screen.queryByText(/país declarado|frontera/)).toBeNull();
    });
  });

  it("lists a polygon with holes as a geometry error", async () => {
    await renderTable({
      results: {
        ...RESULTS,
        inconsistencies: RESULTS.inconsistencies.map((inconsistency) =>
          inconsistency.type === "invalid_geometry"
            ? { type: "polygon_with_holes", farmIds: ["CO-009"], data: { holes: 1 } }
            : inconsistency
        ),
      },
    });

    fireEvent.click(tab(ERROR_TAB));
    const row = rowOf("CO-009");
    expect(within(row).getByText("El polígono tiene huecos")).toBeTruthy();
    expect(
      within(row).getByRole("button", { name: "Ver el error de CO-009" }).textContent
    ).toBe("Ver error");
    expect(tab(ERROR_TAB)).toBeTruthy();
  });

  it("shows the area after the validation", async () => {
    await renderTable();

    fireEvent.click(tab(ERROR_TAB));
    // Without area
    expect(within(rowOf("CO-005")).getAllByText("—")).toHaveLength(1);
    // An area that failed is not a number
    expect(within(rowOf("CO-009")).getAllByText("—")).toHaveLength(1);

    fireEvent.click(tab(READY_TAB));
    expect(within(rowOf("CO-001")).getByText("1 ha")).toBeTruthy();
    // A small polygon in m², not "0 ha"
    expect(within(rowOf("CO-008")).getByText("36 m² (estimado)")).toBeTruthy();
  });

  it("explains an estimated area", async () => {
    await renderTable();
    fireEvent.click(tab(READY_TAB));

    expect(within(rowOf("CO-001")).getByText("1 ha").textContent).toBe("1 ha");
    expect(within(rowOf("CO-001")).queryByText(/estimado/)).toBeNull();

    const mark = within(rowOf("CO-008")).getByText("36 m² (estimado)");
    expect(mark.tabIndex).toBe(0);
    fireEvent.mouseOver(mark);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toBe(
      "El archivo no trae la superficie de este punto: se usa 36 m² por defecto."
    );
  });

  it("sorts Tipo", async () => {
    setSearchParams({ status: "ready" });
    await renderTable();

    expect(
      within(screen.getByRole("columnheader", { name: /Tipo/ })).getByRole("button", {
        name: "Tipo",
      })
    ).toBeTruthy();
  });

  it("does not show which file a farm came from, in any tab", async () => {
    await renderTable();

    [READY_TAB, OVERLAP_TAB, ERROR_TAB].forEach((name) => {
      fireEvent.click(tab(name));
      expect(
        screen.getAllByRole("columnheader").map((header) => header.textContent?.trim())
      ).toEqual(["ID", "Productor", "Cultivo", "Producción", "Área", "Tipo", "Estado"]);
      expect(screen.queryByText("fincas.xlsx")).toBeNull();
      expect(screen.queryByText("Dibujo")).toBeNull();
    });
  });

  it("validates a farm with two neighbours from its review, which moves it to the valid tab", async () => {
    // The overlap percentages are shown against the API's threshold
    setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 1 }));
    await renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Validar manualmente CO-006" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Superposiciones de CO-006")).toBeTruthy();
    expect(within(dialog).getByText("CO-003")).toBeTruthy();
    expect(within(dialog).getByText("CO-007")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Validar CO-006 manualmente" }));

    // Gone from this tab, with the review still open, the counts moved
    expect(findRow("CO-006")).toBeUndefined();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(tab("Listos (3)")).toBeTruthy();
    expect(tab("Superpuestos (2)")).toBeTruthy();
    expect(openSnackbar).toHaveBeenCalledTimes(1);
    expect(openSnackbar).toHaveBeenCalledWith({
      message: "CO-006 pasó a Listos",
      type: "info",
    });
    // The neighbours keep their own status
    expect(within(rowOf("CO-003")).getByText("Se superpone con CO-006")).toBeTruthy();

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("checkbox"));
    expect(openSnackbar).toHaveBeenLastCalledWith({
      message: "CO-006 volvió a Superpuestos",
      type: "info",
    });
  });

  it("removes a farm from its overlap review, and its neighbour keeps its other overlap", async () => {
    setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 1 }));
    await renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Validar manualmente CO-003" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Quitar CO-003" })
    );
    const confirmation = screen.getByRole("dialog", { name: "¿Quitar CO-003?" });
    fireEvent.click(within(confirmation).getByRole("button", { name: "Quitar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(findRow("CO-003")).toBeUndefined();
    expect(within(rowOf("CO-006")).getByText("Se superpone con CO-007")).toBeTruthy();
    expect(tab("Superpuestos (2)")).toBeTruthy();
    expect(openSnackbar).toHaveBeenCalledWith({
      message: "CO-003 se quitó de la lista",
      type: "info",
    });
  });

  it("removes a farm from its geometry error, and cancelling keeps it", async () => {
    await renderTable();

    fireEvent.click(tab(ERROR_TAB));
    fireEvent.click(screen.getByRole("button", { name: "Ver el error de CO-005" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Quitar CO-005" })
    );
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "¿Quitar CO-005?" })).getByRole("button", {
        name: "Cancelar",
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "¿Quitar CO-005?" })).toBeNull()
    );
    expect(findRow("CO-005")).toBeTruthy();
    expect(openSnackbar).not.toHaveBeenCalled();

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Quitar CO-005" })
    );
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "¿Quitar CO-005?" })).getByRole("button", {
        name: "Quitar",
      })
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(findRow("CO-005")).toBeUndefined();
    expect(tab("Con error de geometría (1)")).toBeTruthy();
  });

  it("shows the overlap modal's headers whole", async () => {
    setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 1 }));
    await renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Validar manualmente CO-006" }));

    const header = within(screen.getByRole("dialog")).getByRole("columnheader", {
      name: /Superficie superpuesta/,
    });
    expect(getComputedStyle(header).whiteSpace).toBe("normal");
  });

  it("names each status's action", async () => {
    await renderTable();

    const validate = within(rowOf("CO-003")).getByRole("button", {
      name: "Validar manualmente CO-003",
    });
    expect(validate.textContent).toBe("Validar manualmente");
    fireEvent.click(tab(ERROR_TAB));
    const seeError = within(rowOf("CO-005")).getByRole("button", {
      name: "Ver el error de CO-005",
    });
    expect(seeError.textContent).toBe("Ver error");

    fireEvent.click(tab(READY_TAB));
    expect(within(rowOf("CO-001")).queryByRole("button")).toBeNull();
  });

  it("undoes a manual validation from its row", async () => {
    await renderTable({
      results: {
        ...RESULTS,
        farmResults: RESULTS.farmResults.map((result) =>
          result.farmId === "CO-007"
            ? { ...result, status: "VALID_MANUALLY" as const }
            : result
        ),
      },
    });

    fireEvent.click(tab("Listos (3)"));
    fireEvent.click(
      within(rowOf("CO-007")).getByRole("button", {
        name: "Deshacer la validación manual de CO-007",
      })
    );

    expect(findRow("CO-007")).toBeUndefined();
    expect(tab("Listos (2)")).toBeTruthy();
    expect(openSnackbar).toHaveBeenLastCalledWith({
      message: "CO-007 volvió a Superpuestos",
      type: "info",
    });
  });

  it("opens a geometry error without a manual validation", async () => {
    await renderTable();

    fireEvent.click(tab(ERROR_TAB));
    fireEvent.click(screen.getByRole("button", { name: "Ver el error de CO-005" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
  });

  it("asks for a polygon when a point is over 4 ha, with no manual validation", async () => {
    await renderTable({
      farms: [
        makeFarm({
          id: "CO-010",
          polygon: {
            type: "point",
            area: 50000,
            areaEstimated: false,
            details: { center: { lat: 0, lng: 0 }, radius: 126.16 },
          },
        }),
      ],
      results: {
        farmResults: [{ farmId: "CO-010", status: "NOT_VALID" }],
        countryAlerts: [],
        inconsistencies: [
          {
            type: "point_area_over_limit",
            farmIds: ["CO-010"],
            data: { areaHectares: 5, maxAreaHectares: 4 },
          },
        ],
      },
    });

    expect(tab("Con error de geometría (1)").getAttribute("aria-selected")).toBe("true");
    expect(
      within(rowOf("CO-010")).getByText("Punto de 5 ha: más de 4 ha se declara como polígono")
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ver el error de CO-010" }));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(/Este punto declara 5 ha\. Una parcela de más de 4 ha/)
    ).toBeTruthy();
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
  });

  it("filters the status by kind, listing what the tab has", async () => {
    await renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Filtrar Estado" }));
    expect(
      screen
        .getAllByRole("checkbox")
        .slice(1)
        .map((box) => box.closest("label")!.textContent)
    ).toEqual(["Superposición (3)"]);
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    fireEvent.click(tab(ERROR_TAB));
    fireEvent.click(screen.getByRole("button", { name: "Filtrar Estado" }));
    expect(
      screen
        .getAllByRole("checkbox")
        .slice(1)
        .map((box) => box.closest("label")!.textContent)
    ).toEqual(["Error de geometría (2)"]);
  });

  it("keeps the column filters when the tab changes", async () => {
    await renderTable();

    filterKeeping("Productor", "Luis Pérez (1)");
    expect(findRow("CO-006")).toBeUndefined();

    fireEvent.click(tab(READY_TAB));
    fireEvent.click(tab(OVERLAP_TAB));

    expect(findRow("CO-006")).toBeUndefined();
    expect(findRow("CO-003")).toBeTruthy();
  });

  it("filters by the search", async () => {
    setSearchParams({ search: "Marta" });
    await renderTable();

    expect(screen.getByText("CO-007")).toBeTruthy();
    expect(screen.queryByText("CO-003")).toBeNull();
  });

  it("lists only the exact ID, not the IDs that share its prefix", async () => {
    setSearchParams({ search: "CO-003" });
    await renderTable();

    expect(screen.getByText("CO-003")).toBeTruthy();
    expect(screen.queryByText("CO-006")).toBeNull();
    expect(screen.queryByText("CO-007")).toBeNull();
  });

  it("counts the rows a search leaves", async () => {
    setSearchParams({ search: "Marta" });
    await renderTable();

    expect(screen.getByText("1 de 3 elementos")).toBeTruthy();
  });

  it("counts the rows a column filter leaves", async () => {
    await renderTable();

    filterKeeping("Productor", "Luis Pérez (1)");

    expect(screen.getByText("2 de 3 elementos")).toBeTruthy();
  });

  it("titles the results with what they hold", async () => {
    await renderTable();

    expect(screen.getByRole("heading", { name: "Resultado de la validación" })).toBeTruthy();
    expect(screen.getByText("7 elementos · 2 polígonos y 5 puntos")).toBeTruthy();
  });

  it("goes back to the upload list to add more polygons, without starting over", async () => {
    await renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Agregar más polígonos" }));

    expect(router.push).toHaveBeenCalledWith("/polygons-validation/upload-data");
  });

  it("doesn't offer to add polygons to farms that came from no list", async () => {
    // There is no list to go back to: an empty one would replace them all
    await renderTable({ list: "none" });

    expect(screen.queryByRole("button", { name: "Agregar más polígonos" })).toBeNull();
  });

  it("still offers to add polygons after the list they came from was emptied", async () => {
    await renderTable({ list: "emptied" });

    expect(screen.getByRole("button", { name: "Agregar más polígonos" })).toBeTruthy();
  });

  it("lets the page scroll the results", async () => {
    await renderTable();

    const region = screen.getByRole("region", { name: "Resultado de la validación" });
    expect(["", "none"]).toContain(getComputedStyle(region).maxHeight);
    const frame = within(region).getByTestId("results-frame");
    expect(getComputedStyle(frame).overflowY).toBe("visible");
    expect(getComputedStyle(frame.querySelector("thead")!).position).toBe("sticky");
  });

  describe("on a phone", () => {
    const cardOf = (id: string) =>
      within(screen.getByRole("list", { name: "Resultado de la validación" }))
        .getAllByRole("listitem")
        .find((item) => within(item).queryByText(id))!;

    it("lists each farm as a card with its status and its details line", async () => {
      stubViewportWidth(375);
      await renderTable();
      fireEvent.click(tab(READY_TAB));

      expect(screen.queryByRole("table")).toBeNull();
      const card = cardOf("CO-001");
      expect(within(card).getByText("Ana Gómez")).toBeTruthy();
      expect(within(card).getByText("Listo")).toBeTruthy();
      expect(within(card).getByText("Punto")).toBeTruthy();
      expect(card.textContent).toContain("Punto · Café");
    });

    it("opens the farm's detail from its ID", async () => {
      stubViewportWidth(375);
      await renderTable();
      fireEvent.click(tab(READY_TAB));

      fireEvent.click(within(cardOf("CO-001")).getByRole("button", { name: "CO-001" }));

      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("offers the overlap review on an overlapping farm's card", async () => {
      setRuntimeConfig(
        makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 1 })
      );
      stubViewportWidth(375);
      await renderTable();

      fireEvent.click(
        within(cardOf("CO-003")).getByRole("button", {
          name: "Validar manualmente CO-003",
        })
      );

      expect(screen.getByRole("dialog")).toBeTruthy();
    });
  });

  describe("without crop or production data", () => {
    const BLANK = {
      cropType: null,
      production: null,
      productionQuantityUnit: null,
      productionPeriod: null,
    };
    const headers = () =>
      screen.getAllByRole("columnheader").map((header) => header.textContent?.trim());

    it("has neither column when no farm has them", async () => {
      await renderTable({ farms: FARMS.map((farm) => ({ ...farm, ...BLANK })) });

      expect(headers().join(" ")).not.toMatch(/Cultivo|Producción/);
    });

    it("sizes Estado and Área to their content and leaves the rest to Productor", async () => {
      await renderTable({ farms: FARMS.map((farm) => ({ ...farm, ...BLANK })) });

      const width = (name: RegExp) =>
        getComputedStyle(screen.getByRole("columnheader", { name })).width;
      expect(width(/Estado/)).toBe("1%");
      expect(width(/Área/)).toBe("1%");
      expect(width(/Productor/)).not.toBe("1%");
    });

    it("keeps a status's action on the chip's line", async () => {
      await renderTable();

      const action = within(rowOf("CO-003")).getByRole("button", {
        name: /Validar manualmente/,
      });
      expect(getComputedStyle(action.parentElement!).flexWrap).toBe("nowrap");
    });

    it("has both columns, with a dash for a farm without values, when some farm has them", async () => {
      await renderTable({
        farms: FARMS.map((farm) =>
          farm.id === "CO-003" ? { ...farm, ...BLANK } : farm
        ),
      });

      expect(headers().join(" ")).toMatch(/Cultivo/);
      expect(headers().join(" ")).toMatch(/Producción/);
      const cells = within(rowOf("CO-003")).getAllByRole("cell");
      expect(cells.filter((cell) => cell.textContent === "—")).toHaveLength(2);
      expect(rowOf("CO-003").textContent).not.toMatch(/null|NaN/);
    });

    it("leaves the missing crop and production out of a phone card", async () => {
      stubViewportWidth(375);
      await renderTable({
        farms: FARMS.map((farm) =>
          farm.id === "CO-001" ? { ...farm, ...BLANK } : farm
        ),
      });
      fireEvent.click(tab(READY_TAB));

      const card = within(screen.getAllByRole("listitem")[0]);
      expect(card.getByText("Ana Gómez")).toBeTruthy();
      const text = card.getByText("Ana Gómez").closest("li")!.textContent;
      expect(text).toContain("Punto");
      expect(text).not.toMatch(/null|—/);
    });
  });
});
