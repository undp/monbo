export interface ExampleFarm {
  id: string;
  producerName: string;
  /** `yyyy-mm-dd` */
  productionDate: string;
  productionQuantity: number;
  region: string;
  association: string | null;
  area: number | null;
  geometryType: "Point" | "Polygon";
  /** Only the farm the documents of the example are attached to. */
  document: boolean;
  /** Method 1 only: as the cells of the static example, text. */
  coordinatesFormat?: "GeoJSON" | "WKT";
  farmCoordinates?: string;
}

export const EXAMPLE_PRODUCTION_UNIT = "kg";

export const EXAMPLE_REGION = "Heredia";

export const EXAMPLE_ASSOCIATION = "Cooperativa Cafetalera Tierra de Sabores";

const PEOPLE = [
  ["Ana Lucía Mora", "2025-02-14", 1850],
  ["José Pablo Quesada", "2025-03-03", 2400],
  ["María Fernanda Solís", "2025-03-21", 960.5],
  ["Luis Diego Arias", "2025-04-08", 3100],
  ["Rosa Elena Jiménez", "2025-04-25", 720],
] as const;

// Farms 3 and 5 carry no association, and only the point carries its area.
const farm = (
  prefix: string,
  index: number
): Omit<
  ExampleFarm,
  "geometryType" | "coordinatesFormat" | "farmCoordinates"
> => {
  const [producerName, productionDate, productionQuantity] = PEOPLE[index];
  return {
    id: `${prefix}-${String(index + 1).padStart(3, "0")}`,
    producerName,
    productionDate,
    productionQuantity,
    region: EXAMPLE_REGION,
    association: index === 2 || index === 4 ? null : EXAMPLE_ASSOCIATION,
    area: index === 4 ? 2.5 : null,
    document: index === 0,
  };
};

const COORDINATES = [
  [
    "GeoJSON",
    "[[[-84.126, 10.042], [-84.1262, 10.0409], [-84.1251, 10.0401], [-84.1239, 10.041], [-84.1243, 10.0423], [-84.126, 10.042]]]",
  ],
  [
    "GeoJSON",
    "[[[-84.122, 10.042], [-84.1223, 10.0413], [-84.1217, 10.0404], [-84.1205, 10.0403], [-84.1201, 10.0413], [-84.1207, 10.0422], [-84.122, 10.042]]]",
  ],
  [
    "WKT",
    "POLYGON ((-84.118 10.042, -84.1179 10.041, -84.1168 10.0407, -84.1157 10.0411, -84.1156 10.0421, -84.118 10.042))",
  ],
  [
    "WKT",
    "POLYGON ((-84.114 10.042, -84.1141 10.0414, -84.1134 10.0406, -84.1122 10.0408, -84.112 10.0422, -84.1131 10.0425, -84.114 10.042))",
  ],
  ["GeoJSON", "[-84.109, 10.041]"],
] as const;

const geometryOf = (index: number) => (index === 4 ? "Point" : "Polygon");

type Offset = readonly [number, number];

/**
 * Coffee-growing areas for the countries that have one: Costa Rica's example
 * shapes moved by an offset (longitude, latitude), so each place stays valid.
 */
const EXAMPLE_PLACES: Record<
  string,
  {
    region: string;
    geojsonRegion: string;
    offset: Offset;
    geojsonOffset: Offset;
  }
> = {
  CO: {
    region: "Caldas",
    geojsonRegion: "Risaralda",
    offset: [8.516, -5.057],
    geojsonOffset: [8.75, -5.215],
  },
  EC: {
    region: "Loja",
    geojsonRegion: "Zamora Chinchipe",
    offset: [4.486, -14.092],
    geojsonOffset: [5.43, -14.165],
  },
};

const placeOf = (country: string | null) =>
  country === null ? undefined : EXAMPLE_PLACES[country];

// Four decimals (about 11 m) keep the cells free of floating point tails.
const shifted = (value: number, by: number): number =>
  Number((value + by).toFixed(4));

const shiftPair = ([lng, lat]: readonly [number, number], offset: Offset) =>
  [shifted(lng, offset[0]), shifted(lat, offset[1])] as [number, number];

const COORDINATE_PAIR = /(-?\d+(?:\.\d+)?)([ ,]+)(-?\d+(?:\.\d+)?)/g;

const shiftText = (text: string, offset: Offset): string =>
  text.replace(COORDINATE_PAIR, (_, lng, separator, lat) => {
    const [x, y] = shiftPair([Number(lng), Number(lat)], offset);
    return `${x}${separator}${y}`;
  });

const option1Of = (
  region: string,
  offset: Offset | null
): readonly ExampleFarm[] =>
  COORDINATES.map(([coordinatesFormat, farmCoordinates], index) => ({
    ...farm("E1", index),
    region,
    geometryType: geometryOf(index),
    coordinatesFormat,
    farmCoordinates:
      offset === null ? farmCoordinates : shiftText(farmCoordinates, offset),
  }));

/** Method 1's example farms: four polygons and a point, with their coordinates. */
export const OPTION_1_FARMS: readonly ExampleFarm[] = option1Of(
  EXAMPLE_REGION,
  null
);

/** Method 1's example farms placed in the country, or Costa Rica's. */
export const option1Farms = (country: string | null): readonly ExampleFarm[] => {
  const place = placeOf(country);
  return place ? option1Of(place.region, place.offset) : OPTION_1_FARMS;
};

/** Method 3's example farms: the same data, and the KML carries the geometries. */
export const OPTION_3_FARMS: readonly ExampleFarm[] = PEOPLE.map((_, index) => ({
  ...farm("E3", index),
  geometryType: geometryOf(index),
}));

export type ExampleGeometry =
  | { type: "Point"; coordinates: [number, number] }
  | { type: "Polygon"; coordinates: [number, number][][] };

export const GEOJSON_REGION = "Alajuela";

// Copied from the static GeoJSON example: the farms the generated one must keep.
const GEOJSON_COORDINATES = [
  [[[-84.39, 10.095], [-84.3902, 10.0939], [-84.3891, 10.0931], [-84.3879, 10.094], [-84.3883, 10.0953], [-84.39, 10.095]]],
  [[[-84.386, 10.095], [-84.3863, 10.0943], [-84.3857, 10.0934], [-84.3845, 10.0933], [-84.3841, 10.0943], [-84.3847, 10.0952], [-84.386, 10.095]]],
  [[[-84.382, 10.095], [-84.3819, 10.094], [-84.3808, 10.0937], [-84.3797, 10.0941], [-84.3796, 10.0951], [-84.382, 10.095]]],
  [[[-84.378, 10.095], [-84.3781, 10.0944], [-84.3774, 10.0936], [-84.3762, 10.0938], [-84.376, 10.0952], [-84.3771, 10.0955], [-84.378, 10.095]]],
  [-84.373, 10.094],
] as const;

type GeojsonFarm = ExampleFarm & { geometry: ExampleGeometry };

const geojsonOf = (region: string, offset: Offset | null): GeojsonFarm[] =>
  GEOJSON_COORDINATES.map((coordinates, index) => {
    const moved = (pair: readonly [number, number]) =>
      offset === null ? ([...pair] as [number, number]) : shiftPair(pair, offset);
    const geometry: ExampleGeometry =
      index === 4
        ? { type: "Point", coordinates: moved(coordinates as [number, number]) }
        : {
            type: "Polygon",
            coordinates: (coordinates as unknown as readonly (readonly [number, number][])[]).map(
              (ring) => ring.map(moved)
            ),
          };
    return {
      ...farm("E2", index),
      region,
      geometryType: geometryOf(index),
      geometry,
    };
  });

/** Method 2's example farms: the geometries travel in the file, with the data. */
export const GEOJSON_FARMS: readonly GeojsonFarm[] = geojsonOf(
  GEOJSON_REGION,
  null
);

/** Method 2's example farms placed in the country, or Costa Rica's. */
export const geojsonFarms = (country: string | null): readonly GeojsonFarm[] => {
  const place = placeOf(country);
  return place ? geojsonOf(place.geojsonRegion, place.geojsonOffset) : GEOJSON_FARMS;
};
