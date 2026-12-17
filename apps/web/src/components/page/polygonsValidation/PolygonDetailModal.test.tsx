import { render } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import { MAP_FARM_COLOR } from "@/config/mapStyles";
import { makeFarm, makePolygonFarm } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import type { FarmData } from "@/interfaces/Farm";
import { PolygonDetailModal } from "./PolygonDetailModal";

type MapProps = {
  mapType?: string;
  objects: { id: string; color: string; fill?: boolean }[];
};
const mapProps = vi.hoisted(() => ({ current: null as unknown }));

// Google Maps doesn't run in jsdom; what the map is given is what's under test.
vi.mock("@/components/reusable/Map", () => ({
  Map: (props: unknown) => {
    mapProps.current = props;
    return <div data-testid="map" />;
  },
}));

const renderModal = async (farm: FarmData) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={makeDataContext({ farmsData: [farm] })}>
        <PolygonDetailModal
          isOpen
          handleClose={vi.fn()}
          row={{ cells: {}, data: farm }}
        />
      </DataContext.Provider>
    </I18nextProvider>
  );
  return mapProps.current as MapProps;
};

beforeEach(() => {
  mapProps.current = null;
});

describe("PolygonDetailModal", () => {
  it("shows a polygon on satellite imagery, in the farm colour and filled", async () => {
    const props = await renderModal(makePolygonFarm({ id: "F01" }));

    expect(props.mapType).toBe("satellite");
    expect(props.objects).toEqual([
      expect.objectContaining({ id: "F01", color: MAP_FARM_COLOR, fill: true }),
    ]);
  });

  it("draws a point the same way", async () => {
    const props = await renderModal(makeFarm({ id: "F02" }));

    expect(props.objects).toEqual([
      expect.objectContaining({ id: "F02", color: MAP_FARM_COLOR, fill: true }),
    ]);
  });
});
