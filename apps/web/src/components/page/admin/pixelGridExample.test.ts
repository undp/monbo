import { describe, expect, it } from "vitest";
import { FARM, GRID, findingPixel, shareOnOnes } from "./pixelGridExample";

const inside = (x: number, y: number) => {
  let result = false;
  FARM.forEach(([x1, y1], i) => {
    const [x2, y2] = FARM[(i + 1) % FARM.length];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) result = !result;
  });
  return result;
};

describe("the example pixel grid", () => {
  it("measures the farm's exact share on 1-pixels", () => {
    expect(Math.abs(shareOnOnes() - 0.493531515)).toBeLessThan(1e-9);
  });

  it("matches an independent sampling of the drawn farm and grid", () => {
    const steps = 600;
    let farm = 0;
    let onOnes = 0;
    for (let i = 0; i < steps; i += 1) {
      for (let j = 0; j < steps; j += 1) {
        const x = ((i + 0.5) * 6) / steps;
        const y = ((j + 0.5) * 6) / steps;
        if (inside(x, y)) {
          farm += 1;
          if (GRID[Math.floor(y)][Math.floor(x)] === 1) onOnes += 1;
        }
      }
    }
    expect(Math.abs(onOnes / farm - shareOnOnes())).toBeLessThan(0.005);
  });

  it("counts the 1-pixels for what to avoid and the 0-pixels for what is allowed", () => {
    expect(findingPixel("avoid")).toBe(1);
    expect(findingPixel("required")).toBe(0);
  });

  it("draws a convex farm", () => {
    const crosses = FARM.map(([x1, y1], i) => {
      const [x2, y2] = FARM[(i + 1) % FARM.length];
      const [x3, y3] = FARM[(i + 2) % FARM.length];
      return (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2);
    });
    expect(crosses.every((c) => c > 0) || crosses.every((c) => c < 0)).toBe(true);
  });
});
