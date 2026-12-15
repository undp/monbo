import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import { makeFarm, makePolygonFarm } from "@/test/factories";
import { makeDataContext } from "@/test/renderWithData";
import { MAP_FARM_COLOR } from "@/config/mapStyles";
import { getCountryBounds } from "@/utils/countryBounds";
import { SelectedPolygonsMap } from "./SelectedPolygonsMap";

type MapProps = Record<string, unknown> & {
  objects: { id: string; color: string; fill?: boolean }[];
};
const mapProps = vi.hoisted(() => ({ current: null as unknown }));
const overlayProps = vi.hoisted(() => ({ current: null as unknown }));

// Google Maps doesn't run in jsdom; what the map is given is what's under test.
vi.mock("@/components/reusable/Map", () => ({
  Map: (props: { children?: React.ReactNode }) => {
    mapProps.current = props;
    return <div data-testid="map">{props.children}</div>;
  },
}));
vi.mock("./LayerTilesOverlay", () => ({
  LayerTilesOverlay: (props: unknown) => {
    overlayProps.current = props;
    return null;
  },
}));

const renderMap = (
  country: string,
  props: Partial<React.ComponentProps<typeof SelectedPolygonsMap>> = {}
) => {
  const farms = [makePolygonFarm({ id: "F01" }), makeFarm({ id: "F02" })];
  render(
    <DataContext.Provider
      value={makeDataContext({ farmsData: farms, selectedCountry: country })}
    >
      <SelectedPolygonsMap
        farmsData={farms}
        allPolygonsSelected
        selectedPolygonIdAtMap={null}
        setSelectedPolygonIdAtMap={() => {}}
        layerOpacity={0.5}
        onBackgroundClick={() => {}}
        {...props}
      />
    </DataContext.Provider>
  );
  return mapProps.current as MapProps;
};

beforeEach(() => {
  mapProps.current = null;
  overlayProps.current = null;
});

describe("SelectedPolygonsMap", () => {
  it("opens on the selected country's box, not on a fixed center", () => {
    const props = renderMap("CO");

    expect(getCountryBounds("CO")).not.toBeNull();
    expect(props.defaultBounds).toEqual(getCountryBounds("CO"));
    expect(props.center).toBeUndefined();
  });

  it("falls back to the world for a country without a known box", () => {
    const props = renderMap("ZZ");

    expect(props.defaultBounds).toBeNull();
    expect(props.center).toEqual({ lat: 0, lng: 0 });
    expect(props.zoom).toBe(2);
  });

  it("draws the farms as outlines, the chosen one included", () => {
    const props = renderMap("CO", { selectedPolygonIdAtMap: "F01" });

    expect(props.objects.map(({ id }) => id)).toEqual(["F01", "F02"]);
    expect(props.objects.every(({ fill }) => !fill)).toBe(true);
  });

  it("draws every farm in the shared farm colour", () => {
    const props = renderMap("CO");

    expect(props.objects).toHaveLength(2);
    expect(props.objects.every(({ color }) => color === MAP_FARM_COLOR)).toBe(true);
  });

  it("gives the layer's overlay the opacity it was handed", () => {
    renderMap("CO", { layerOpacity: 0.3 });

    expect(overlayProps.current).toEqual({ opacity: 0.3 });
  });

  it("reports a click on the map's background", () => {
    const onBackgroundClick = vi.fn();
    const props = renderMap("CO", { onBackgroundClick });

    (props.onMapClick as () => void)();

    expect(onBackgroundClick).toHaveBeenCalledTimes(1);
  });
});
