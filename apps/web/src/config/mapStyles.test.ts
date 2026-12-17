import { getContrastRatio } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import {
  haloOptions,
  MAP_FARM_COLOR,
  MAP_FILL_OPACITY,
  MAP_HALO_COLOR,
  MAP_NEIGHBOUR_COLORS,
  mapColorAt,
  shapeOptions,
} from "./mapStyles";

const PALETTE = [MAP_FARM_COLOR, ...MAP_NEIGHBOUR_COLORS];

describe("map styles", () => {
  it("keeps every stroke colour readable against the dark halo", () => {
    PALETTE.forEach((color) =>
      expect(getContrastRatio(color, MAP_HALO_COLOR)).toBeGreaterThanOrEqual(4.5)
    );
  });

  it("leaves out the old yellow and magenta, and tells the farm from its neighbours", () => {
    const colors = PALETTE.map((color) => color.toLowerCase());

    expect(colors).not.toContain("#ffff33");
    expect(colors).not.toContain("#ff33cc");
    expect(MAP_NEIGHBOUR_COLORS).not.toContain(MAP_FARM_COLOR as never);
  });

  it("gives the farm its colour and cycles the neighbours'", () => {
    expect(mapColorAt(0)).toBe(MAP_FARM_COLOR);
    expect(mapColorAt(1)).toBe(MAP_NEIGHBOUR_COLORS[0]);
    expect(mapColorAt(MAP_NEIGHBOUR_COLORS.length + 1)).toBe(
      MAP_NEIGHBOUR_COLORS[0]
    );
  });

  it("draws the halo under the shape, out of reach of clicks", () => {
    const halo = haloOptions();
    const shape = shapeOptions("#fff");

    expect(halo.clickable).toBe(false);
    expect(halo.zIndex).toBeLessThan(shape.zIndex);
    expect(shape.fillOpacity).toBe(0);
    expect(shapeOptions("#fff", true).fillOpacity).toBe(MAP_FILL_OPACITY);
  });
});
