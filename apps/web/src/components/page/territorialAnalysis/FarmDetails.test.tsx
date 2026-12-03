import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext } from "@/context/DataContext";
import type { FarmData } from "@/interfaces/Farm";
import {
  makeCategory,
  makeFarm,
  makeMap,
  makeMapResults,
  makeRuntimeConfig,
} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { setSearchParams } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { FarmDetails } from "./FarmDetails";

const renderDetails = async (
  farm: FarmData,
  onClose = () => {},
  value: number | null = null
) => {
  const i18n = await createTestI18n("es");
  const context = makeDataContext({
    farmsData: [farm],
    territorialAnalysisParams: { polygonsSubset: "all", selectedMaps: [makeMap({ id: 1 })], excludedFarms: [], countryAlerts: [] },
    territorialAnalysisResults: [makeMapResults(1, { [farm.id]: value })],
    availableCategories: [makeCategory()],
  });
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={context}>
        <FarmDetails farm={farm} onClose={onClose} />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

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

  it("reads the category's label for a farm of at least one pixel", async () => {
    await renderDetails(makeFarm(), () => {}, 0);

    expect(screen.getByText("Libre de deforestación")).toBeTruthy();
  });

  it("closes from its button", async () => {
    const onClose = vi.fn();
    await renderDetails(makeFarm(), onClose);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar detalle" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
