import { render } from "@testing-library/react";
import { GoogleMapsContext } from "@vis.gl/react-google-maps";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import { makeCategory, makeFrontierCategory, makeMap } from "@/test/factories";
import { makeDataContext } from "@/test/renderWithData";
import { LayerTilesOverlay } from "./LayerTilesOverlay";

/** Stand-in for google.maps.ImageMapType: keeps the options it was built with. */
class FakeImageMapType {
  options: google.maps.ImageMapTypeOptions;
  setOpacity = vi.fn();
  constructor(options: google.maps.ImageMapTypeOptions) {
    this.options = options;
  }
}

/** The map's overlays, as a working Maps API keeps them. */
const workingOverlays = () => {
  const overlays: FakeImageMapType[] = [];
  return {
    overlays,
    overlayMapTypes: {
      push: (overlay: FakeImageMapType) => overlays.push(overlay),
      getArray: () => overlays,
      removeAt: (index: number) => overlays.splice(index, 1),
    },
  };
};

/** The map's overlays once Google rejected the key: every method is `function(){}`. */
const disabledOverlays = () => ({
  push: vi.fn(() => undefined),
  getArray: vi.fn(() => undefined),
  removeAt: vi.fn(() => undefined),
});

/** A map holding those overlays. Reused across renders so only the layer changes. */
const mapWith = (overlayMapTypes: object) =>
  ({ overlayMapTypes }) as unknown as google.maps.Map;

/** The overlay for layer 7 of Colombia at `version`, on `map`. */
const overlayOn = (
  map: google.maps.Map,
  version: number,
  opacity?: number,
  categories = [makeCategory()]
) => {
  const context = makeDataContext({
    selectedCountry: "CO",
    availableCategories: categories,
    territorialAnalysisParams: {
      polygonsSubset: "all",
      excludedFarms: [],
      countryAlerts: [],
      selectedMaps: [makeMap({ id: 7, version, categoryId: categories[0].id })],
    },
  });
  return (
    <DataContext.Provider value={context}>
      <GoogleMapsContext.Provider value={{ map }}>
        <LayerTilesOverlay opacity={opacity} />
      </GoogleMapsContext.Provider>
    </DataContext.Provider>
  );
};

beforeEach(() => {
  vi.stubGlobal("google", {
    maps: { ImageMapType: FakeImageMapType, Size: class {} },
  });
});

describe("LayerTilesOverlay", () => {
  it("adds the layer's tiles on mount and removes them on unmount", () => {
    const { overlays, overlayMapTypes } = workingOverlays();
    const { unmount } = render(overlayOn(mapWith(overlayMapTypes), 3));

    expect(overlays).toHaveLength(1);
    const { getTileUrl } = overlays[0].options;
    expect(getTileUrl?.({ x: 1, y: 2 } as google.maps.Point, 12)).toBe(
      "http://api.test/layer_analysis/tiles/CO/7/dynamic/12/1/2.png?v=3"
    );
    // The tiles start at zoom 12
    expect(getTileUrl?.({ x: 1, y: 2 } as google.maps.Point, 11)).toBeNull();

    unmount();

    expect(overlays).toHaveLength(0);
  });

  it("asks for a required layer's tiles with its polarity, and for the others' without", () => {
    const { overlays, overlayMapTypes } = workingOverlays();
    const map = mapWith(overlayMapTypes);
    const tile = () =>
      overlays[0].options.getTileUrl?.({ x: 1, y: 2 } as google.maps.Point, 12);
    const { rerender } = render(overlayOn(map, 3));
    expect(tile()).toMatch(/\.png\?v=3$/);

    rerender(overlayOn(map, 3, undefined, [makeFrontierCategory()]));
    expect(overlays).toHaveLength(1);
    expect(tile()).toMatch(/\.png\?v=3&p=required$/);
  });

  it("draws the tiles at half opacity by default", () => {
    const { overlays, overlayMapTypes } = workingOverlays();
    render(overlayOn(mapWith(overlayMapTypes), 3));

    expect(overlays[0].options.opacity).toBe(0.5);
  });

  it("changes the opacity of the same overlay without rebuilding it", () => {
    const { overlays, overlayMapTypes } = workingOverlays();
    const map = mapWith(overlayMapTypes);
    const { rerender } = render(overlayOn(map, 3));
    const first = overlays[0];

    rerender(overlayOn(map, 3, 0.8));

    expect(overlays).toHaveLength(1);
    expect(overlays[0]).toBe(first);
    expect(first.setOpacity).toHaveBeenCalledWith(0.8);
  });

  it("replaces the overlay when the layer changes", () => {
    const { overlays, overlayMapTypes } = workingOverlays();
    const map = mapWith(overlayMapTypes);
    const { rerender } = render(overlayOn(map, 3));
    const first = overlays[0];

    rerender(overlayOn(map, 4));

    expect(overlays).toHaveLength(1);
    expect(overlays[0]).not.toBe(first);
    expect(
      overlays[0].options.getTileUrl?.({ x: 1, y: 2 } as google.maps.Point, 12)
    ).toBe("http://api.test/layer_analysis/tiles/CO/7/dynamic/12/1/2.png?v=4");
  });

  it("doesn't throw when unmounted after Google disabled the Maps API", () => {
    // A missing or invalid key: Google turns its methods into no-ops returning undefined
    const overlayMapTypes = disabledOverlays();
    const { unmount } = render(overlayOn(mapWith(overlayMapTypes), 3));

    expect(() => unmount()).not.toThrow();
    expect(overlayMapTypes.removeAt).not.toHaveBeenCalled();
  });

  it("doesn't throw when the layer changes after Google disabled the Maps API", () => {
    const overlayMapTypes = disabledOverlays();
    const map = mapWith(overlayMapTypes);
    const { rerender } = render(overlayOn(map, 3));

    expect(() => rerender(overlayOn(map, 4))).not.toThrow();
    // The effect ran again for the new layer, after its cleanup
    expect(overlayMapTypes.push).toHaveBeenCalledTimes(2);
    expect(overlayMapTypes.removeAt).not.toHaveBeenCalled();
  });
});
