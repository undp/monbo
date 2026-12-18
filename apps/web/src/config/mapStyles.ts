export const MAP_HALO_COLOR = "#0b2545";
export const MAP_HALO_WEIGHT = 6;
export const MAP_STROKE_WEIGHT = 3;
export const MAP_FILL_OPACITY = 0.2;
export const MAP_FARM_COLOR = "#ffffff";
export const MAP_NEIGHBOUR_COLORS = [
  "#4dd0e1",
  "#ffb74d",
  "#aed581",
  "#90caf9",
  "#ce93d8",
] as const;
export const MAP_ISSUE_COLOR = "#e2231a";
/** The user's position on the drawing map: not part of the farm. */
export const MAP_LOCATION_COLOR = "#1a73e8";

/** 0 is the farm under review; 1… its neighbours, cycling. */
export const mapColorAt = (index: number): string =>
  index === 0
    ? MAP_FARM_COLOR
    : MAP_NEIGHBOUR_COLORS[(index - 1) % MAP_NEIGHBOUR_COLORS.length];

export const haloOptions = () => ({
  strokeColor: MAP_HALO_COLOR,
  strokeOpacity: 0.85,
  strokeWeight: MAP_HALO_WEIGHT,
  fillOpacity: 0,
  clickable: false,
  zIndex: 1,
});

export const shapeOptions = (color: string, fill?: boolean) => ({
  strokeColor: color,
  strokeWeight: MAP_STROKE_WEIGHT,
  fillColor: color,
  fillOpacity: fill ? MAP_FILL_OPACITY : 0,
  zIndex: 2,
});
