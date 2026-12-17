import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DrawingMap, DrawingMapProps } from "./DrawingMap";

// jsdom has no Google Maps: a fake map and Circle record what the layer does.
const fakeMap = {
  addListener: vi.fn(() => ({ remove: vi.fn() })),
  getZoom: vi.fn(() => 5),
  setZoom: vi.fn(),
  panTo: vi.fn(),
  fitBounds: vi.fn(),
};

vi.mock("@vis.gl/react-google-maps", () => ({
  APIProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Map: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  AdvancedMarker: ({
    children,
    clickable,
  }: {
    children: React.ReactNode;
    clickable?: boolean;
  }) => (
    <div data-testid="marker" data-clickable={String(clickable)}>
      {children}
    </div>
  ),
  AdvancedMarkerAnchorPoint: { CENTER: "CENTER" },
  useMap: () => fakeMap,
}));

type CircleOptions = Record<string, unknown>;
const circles: { options: CircleOptions; setMap: ReturnType<typeof vi.fn> }[] = [];

const props = (overrides: Partial<DrawingMapProps> = {}): DrawingMapProps => ({
  mode: "polygon",
  drawing: null,
  radius: 400,
  selectedVertex: null,
  initialBounds: null,
  references: [],
  focus: null,
  location: null,
  onMapClick: vi.fn(),
  onVertexClick: vi.fn(),
  onVertexRightClick: vi.fn(),
  onPathEdit: vi.fn(() => true),
  onPointMove: vi.fn(),
  ...overrides,
});

const FOCUS_BOX = { north: 1, south: 0, east: 1, west: 0 };

describe("DrawingMap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    circles.length = 0;
    vi.stubGlobal("google", {
      maps: {
        Circle: class {
          setMap: ReturnType<typeof vi.fn>;
          constructor(public options: CircleOptions) {
            this.setMap = vi.fn();
            circles.push({ options, setMap: this.setMap });
          }
        },
      },
    });
  });

  describe("focus", () => {
    it("fits a box without changing the zoom or panning", () => {
      render(<DrawingMap {...props({ focus: { key: 1, bounds: FOCUS_BOX } })} />);
      expect(fakeMap.fitBounds).toHaveBeenCalledWith(FOCUS_BOX);
      expect(fakeMap.setZoom).not.toHaveBeenCalled();
      expect(fakeMap.panTo).not.toHaveBeenCalled();
    });

    it("zooms in on a center and pans to it", () => {
      const center = { lat: 1, lng: 2 };
      render(<DrawingMap {...props({ focus: { key: 1, center } })} />);
      expect(fakeMap.setZoom).toHaveBeenCalledWith(17);
      expect(fakeMap.panTo).toHaveBeenCalledWith(center);
      expect(fakeMap.fitBounds).not.toHaveBeenCalled();
    });

    it("only pans with keepZoom", () => {
      const center = { lat: 1, lng: 2 };
      render(
        <DrawingMap {...props({ focus: { key: 1, center, keepZoom: true } })} />
      );
      expect(fakeMap.setZoom).not.toHaveBeenCalled();
      expect(fakeMap.panTo).toHaveBeenCalledWith(center);
    });
  });

  describe("the user's location", () => {
    const location = { center: { lat: -33, lng: -70 }, accuracy: 11.2 };

    it("draws one circle of its accuracy that lets clicks through", () => {
      render(<DrawingMap {...props({ location })} />);
      expect(circles).toHaveLength(1);
      expect(circles[0].options).toMatchObject({
        center: location.center,
        radius: 11.2,
        clickable: false,
      });
    });

    it("marks it with a dot that is not clickable", () => {
      const { getByTestId } = render(<DrawingMap {...props({ location })} />);
      expect(getByTestId("marker").dataset.clickable).toBe("false");
    });

    it("removes the circle when the location goes", () => {
      const { rerender } = render(<DrawingMap {...props({ location })} />);
      rerender(<DrawingMap {...props({ location: null })} />);
      expect(circles[0].setMap).toHaveBeenCalledWith(null);
      expect(circles).toHaveLength(1);
    });

    it("draws nothing without a location", () => {
      render(<DrawingMap {...props()} />);
      expect(circles).toHaveLength(0);
    });
  });
});
