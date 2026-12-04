import type { Polarity } from "@/utils/layerResults";

export type Cell = 0 | 1;
type Point = readonly [number, number];

export const GRID: readonly (readonly Cell[])[] = [
  [0, 0, 0, 1, 1, 1],
  [0, 0, 1, 1, 1, 1],
  [0, 0, 1, 1, 1, 0],
  [0, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
];

/** A convex farm outline in pixel units: x to the right, y down. */
export const FARM: readonly Point[] = [
  [0.6, 1.4],
  [4.3, 0.9],
  [4.7, 3.5],
  [2.5, 4.7],
  [0.9, 4.1],
];

/** The pixel value whose part of a farm is the finding. */
export const findingPixel = (polarity: Polarity): Cell => (polarity === "avoid" ? 1 : 0);

const area = (polygon: readonly Point[]) =>
  Math.abs(
    polygon.reduce((sum, [x1, y1], i) => {
      const [x2, y2] = polygon[(i + 1) % polygon.length];
      return sum + (x1 * y2 - x2 * y1);
    }, 0)
  ) / 2;

/** Sutherland-Hodgman: the polygon's part where `inside` holds. */
const clip = (
  polygon: readonly Point[],
  inside: (p: Point) => number,
  cross: (a: Point, b: Point) => Point
): Point[] =>
  polygon.flatMap((current, i) => {
    const previous = polygon[(i + polygon.length - 1) % polygon.length];
    const currentIn = inside(current) >= 0;
    const previousIn = inside(previous) >= 0;
    if (currentIn) return previousIn ? [current] : [cross(previous, current), current];
    return previousIn ? [cross(previous, current)] : [];
  });

/** The convex polygon's part inside the pixel square at column `x`, row `y`. */
export const clipToPixel = (polygon: readonly Point[], x: number, y: number): Point[] => {
  const atX = (edge: number) => (a: Point, b: Point): Point => [
    edge,
    a[1] + ((b[1] - a[1]) * (edge - a[0])) / (b[0] - a[0]),
  ];
  const atY = (edge: number) => (a: Point, b: Point): Point => [
    a[0] + ((b[0] - a[0]) * (edge - a[1])) / (b[1] - a[1]),
    edge,
  ];
  let part: Point[] = [...polygon];
  part = clip(part, (p) => p[0] - x, atX(x));
  part = clip(part, (p) => x + 1 - p[0], atX(x + 1));
  part = clip(part, (p) => p[1] - y, atY(y));
  part = clip(part, (p) => y + 1 - p[1], atY(y + 1));
  return part;
};

/** The exact share (0-1) of the farm's area that lies on 1-pixels. */
export const shareOnOnes = (): number => {
  const onOnes = GRID.reduce(
    (sum, row, y) =>
      sum +
      row.reduce<number>(
        (rowSum, cell, x) =>
          cell === 1 ? rowSum + area(clipToPixel(FARM, x, y)) : rowSum,
        0
      ),
    0
  );
  return onOnes / area(FARM);
};
