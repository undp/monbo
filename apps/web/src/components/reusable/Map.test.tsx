import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { GoogleMapsContext } from "@vis.gl/react-google-maps";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAP_HALO_COLOR } from "@/config/mapStyles";
import theme from "@/config/theme";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { AutoZoomMap, CustomMapControls, MapPolygon, type PolygonObject } from "./Map";

class FakeBounds {
  extend = vi.fn();
  union = vi.fn();
}

/** Stand-in for ResizeObserver: only fires for an element it was asked to observe. */
let observers: FakeResizeObserver[] = [];
class FakeResizeObserver {
  observed: Element | null = null;
  constructor(private callback: () => void) {
    observers.push(this);
  }
  observe(element: Element) {
    this.observed = element;
  }
  disconnect() {
    this.observed = null;
  }
  unobserve() {}
  /** The browser reporting a size change on what is observed. */
  fire() {
    if (this.observed) this.callback();
  }
}

const farm = (id: string): PolygonObject => ({
  id,
  type: "polygon",
  color: "yellow",
  parts: [
    {
      exterior: [
        { lat: 1, lng: 1 },
        { lat: 1, lng: 2 },
        { lat: 2, lng: 2 },
      ],
      holes: [],
    },
  ],
});

const sizeDiv = (div: HTMLElement, width: number, height: number) => {
  Object.defineProperty(div, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(div, "clientHeight", { value: height, configurable: true });
};

const setup = (width: number, height: number) => {
  const div = document.createElement("div");
  sizeDiv(div, width, height);
  const map = { fitBounds: vi.fn(), getDiv: () => div } as unknown as google.maps.Map;
  const ui = (objects: PolygonObject[]) => (
    <GoogleMapsContext.Provider value={{ map } as never}>
      <AutoZoomMap objects={objects} />
    </GoogleMapsContext.Provider>
  );
  return { div, map, ui, fitBounds: map.fitBounds as ReturnType<typeof vi.fn> };
};

beforeEach(() => {
  observers = [];
  vi.stubGlobal("google", { maps: { LatLngBounds: FakeBounds } });
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AutoZoomMap", () => {
  it("doesn't fit a map with no size, and fits once when it gets one", () => {
    const { div, ui, fitBounds } = setup(0, 0);
    render(ui([farm("F01")]));

    expect(fitBounds).not.toHaveBeenCalled();

    sizeDiv(div, 800, 600);
    observers.forEach((observer) => observer.fire());
    expect(fitBounds).toHaveBeenCalledTimes(1);

    // A later resize is the user's or the layout's, never a refit
    sizeDiv(div, 900, 600);
    observers.forEach((observer) => observer.fire());
    expect(fitBounds).toHaveBeenCalledTimes(1);
  });

  it("fits again only when the set of farms changes", () => {
    const { ui, fitBounds } = setup(800, 600);
    const { rerender } = render(ui([farm("F01")]));
    expect(fitBounds).toHaveBeenCalledTimes(1);

    rerender(ui([farm("F01")]));
    expect(fitBounds).toHaveBeenCalledTimes(1);

    rerender(ui([farm("F01"), farm("F02")]));
    expect(fitBounds).toHaveBeenCalledTimes(2);
  });
});

class FakePolygon {
  static instances: FakePolygon[] = [];
  options: Record<string, unknown> = {};
  map: unknown = undefined;
  setOptions = vi.fn((options: Record<string, unknown>) => {
    this.options = { ...this.options, ...options };
  });
  setPaths = vi.fn();
  setMap = vi.fn((map: unknown) => {
    this.map = map;
  });
  addListener = vi.fn(() => ({}));
  constructor() {
    FakePolygon.instances.push(this);
  }
}

class FakeCircle {
  setOptions = vi.fn();
  setCenter = vi.fn();
  setRadius = vi.fn();
  setMap = vi.fn();
  addListener = vi.fn(() => ({}));
}

describe("MapPolygon", () => {
  beforeEach(() => {
    FakePolygon.instances = [];
    vi.stubGlobal("google", {
      maps: {
        Polygon: FakePolygon,
        Circle: FakeCircle,
        event: { removeListener: vi.fn() },
      },
    });
  });

  it("puts a dark halo under the stroke, and takes both off with it", () => {
    const map = {} as google.maps.Map;
    const square = farm("F01").parts[0];
    const { unmount } = render(
      <GoogleMapsContext.Provider value={{ map } as never}>
        <MapPolygon part={square} color="#4dd0e1" />
      </GoogleMapsContext.Provider>
    );

    expect(FakePolygon.instances).toHaveLength(2);
    const onMap = FakePolygon.instances.filter((p) => p.map === map);
    const halo = onMap.find((p) => p.options.strokeColor === MAP_HALO_COLOR);
    const shape = onMap.find((p) => p.options.strokeColor === "#4dd0e1");
    expect(halo?.options).toMatchObject({ clickable: false, zIndex: 1 });
    expect(shape?.options.strokeWeight).toBe(3);

    unmount();
    expect(FakePolygon.instances.every((p) => p.map === null)).toBe(true);
  });
});

describe("CustomMapControls", () => {
  it("draws the focus ring inside each control, where the map doesn't cut it", () => {
    render(
      <ThemeProvider theme={theme}>
        <CustomMapControls objects={[]} />
      </ThemeProvider>
    );

    const controls = screen.getAllByRole("button");
    expect(controls).toHaveLength(3);
    for (const control of controls) {
      focusByKeyboard(control);
      const style = getComputedStyle(control);
      expect(style.outline).toContain("3px solid");
      expect(style.outlineOffset).toBe("-3px");
    }
  });
});
