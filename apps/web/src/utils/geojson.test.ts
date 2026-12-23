import { describe, expect, it } from "vitest";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import { setRuntimeConfig } from "@/config/runtime";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import type { TFunction } from "i18next";
import { createTestI18n } from "@/test/i18n";
import {
  makeCategory,
  makeCustomField,
  makeFarm,
  makeFrontierCategory,
  makeMap,
  makeMapResults,
  makeMultiPolygonFarm,
  makePolygonFarm,
  makeValidationResults,
  makeRuntimeConfig,
} from "@/test/factories";
import type { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import geoReservedNames from "@/test/fixtures/geoReservedNames.json";
import { defaultUploadFields } from "@/test/uploadFields";
import commonEn from "@/locales/en/common.json";
import commonEs from "@/locales/es/common.json";
import type { GeoJsonFeature } from "@/hooks/useGeoJsonDownload";
import {
  generateGeoJsonFarmsDataWithLayerAnalysis,
  generateGeoJsonFarmsDataWithPolygonsValidation,
  generateGeoJsonFeature,
} from "./geojson";

describe("generateGeoJsonFeature", () => {
  it("writes a point farm as a GeoJSON Point, longitude first", () => {
    const feature = generateGeoJsonFeature(makeFarm());
    expect(feature.geometry).toEqual({ type: "Point", coordinates: [-84.3, 10.1] });
  });

  it("writes a polygon farm as one ring of [lng, lat] pairs", () => {
    const feature = generateGeoJsonFeature(makePolygonFarm());
    expect(feature.geometry.type).toBe("Polygon");
    expect(feature.geometry.coordinates).toEqual([
      [
        [-84.3752, 10.1453],
        [-84.3741, 10.1461],
        [-84.3715, 10.1432],
        [-84.3752, 10.1453],
      ],
    ]);
  });

  it("writes a farm with a hole as one Polygon, the hole as an inner ring", () => {
    const farm = makeMultiPolygonFarm();
    if (farm.polygon.type !== "polygon" || !farm.polygon.details) throw new Error();
    farm.polygon.details.parts = farm.polygon.details.parts.slice(0, 1);
    const { geometry } = generateGeoJsonFeature(farm);
    expect(geometry.type).toBe("Polygon");
    expect(geometry.coordinates).toHaveLength(2);
  });

  it("writes a farm of several parts as a MultiPolygon", () => {
    const { geometry } = generateGeoJsonFeature(makeMultiPolygonFarm());
    expect(geometry.type).toBe("MultiPolygon");
    expect(geometry.coordinates).toHaveLength(2);
    expect((geometry.coordinates as number[][][][])[0]).toHaveLength(2);
    expect((geometry.coordinates as number[][][][])[0][0][1]).toEqual([0.01, 0]);
  });

  it("carries the EUDR properties", () => {
    const { properties } = generateGeoJsonFeature(
      makeFarm({ id: "F07", producer: "Luis Mora", country: "CR" })
    );
    expect(properties).toMatchObject({
      id: "F07",
      ProducerName: "Luis Mora",
      ProducerCountry: "CR",
      cropType: "Café",
    });
  });
});

const makePointFarm = (area: number, areaEstimated: boolean) =>
  makeFarm({
    polygon: {
      type: "point",
      area,
      areaEstimated,
      details: { center: { lat: 10.1, lng: -84.3 }, radius: 56.42 },
    },
  });

describe("the TRACES properties of a GeoJSON feature", () => {
  it("are the producer, country, production place and area, with TRACES' names", () => {
    const farm = makePolygonFarm({
      id: "F07",
      producer: "Luis Mora",
      country: "CR",
    });
    const { properties } = generateGeoJsonFeature(farm);
    expect(properties).toMatchObject({
      ProducerName: "Luis Mora",
      ProducerCountry: "CR",
      ProductionPlace: "F07",
    });
    expect(properties.Area).toBeCloseTo(6.707488, 6);
  });

  it("write the production as a JSON number, not as text", () => {
    const { properties } = generateGeoJsonFeature(
      makePolygonFarm({ production: 12.345 })
    );
    expect(properties.production).toBe(12.345);
  });

  it("do not repeat the geometry as a coordinates property", () => {
    expect(generateGeoJsonFeature(makePolygonFarm()).properties).not.toHaveProperty(
      "coordinates"
    );
  });
});

const lngLat = (points: [number, number][]) =>
  points.map(([lng, lat]) => ({ lng, lat }));

const makeFineFarm = (
  parts: { exterior: [number, number][]; holes?: [number, number][][] }[]
): FarmData => {
  const farm = makePolygonFarm();
  if (farm.polygon.type !== "polygon" || !farm.polygon.details) throw new Error();
  farm.polygon.details.parts = parts.map(({ exterior, holes = [] }) => ({
    exterior: lngLat(exterior),
    holes: holes.map(lngLat),
  }));
  return farm;
};

const FINE_EXTERIOR: [number, number][] = [
  [-84.12345678901, 10.12345678901],
  [-84.22345678901, 10.12345678901],
  [-84.22345678901, 10.22345678901],
  [-84.12345678901, 10.12345678901],
];
const FINE_HOLE: [number, number][] = [
  [-84.14444444444, 10.14444444444],
  [-84.15555555555, 10.14444444444],
  [-84.15555555555, 10.15555555555],
  [-84.14444444444, 10.14444444444],
];

const decimals = (n: number) => String(n).split(".")[1]?.length ?? 0;
const numbersOf = (value: unknown): number[] =>
  Array.isArray(value) ? value.flatMap(numbersOf) : [value as number];

const exportedBy = {
  "the polygon validation builder": (farm: FarmData) =>
    generateGeoJsonFarmsDataWithPolygonsValidation(
      [farm],
      makeValidationResults({})
    ).features[0],
  "the layer analysis builder": (farm: FarmData) =>
    generateGeoJsonFarmsDataWithLayerAnalysis(
      [farm],
      [],
      [],
      [],
      ((key: string) => key) as unknown as TFunction
    ).features[0],
};

describe.each(Object.entries(exportedBy))("the geometry written by %s", (_, build) => {
  const pointFarm = makeFarm({
    polygon: {
      type: "point",
      area: 10000,
      areaEstimated: false,
      details: {
        center: { lat: 10.12345678901, lng: -84.12345678901 },
        radius: 56.42,
      },
    },
  });

  it("rounds a point, a polygon with a hole and a MultiPolygon to 6 decimals", () => {
    const farms = [
      pointFarm,
      makeFineFarm([{ exterior: FINE_EXTERIOR, holes: [FINE_HOLE] }]),
      makeFineFarm([{ exterior: FINE_EXTERIOR }, { exterior: FINE_HOLE }]),
    ];
    farms.forEach((farm) => {
      const original = numbersOf(generateGeoJsonFeature(farm).geometry.coordinates);
      const written = numbersOf(build(farm).geometry.coordinates);
      expect(written).toHaveLength(original.length);
      written.forEach((n, i) => {
        expect(decimals(n)).toBeLessThanOrEqual(6);
        expect(n).toBe(Math.round(original[i] * 1e6) / 1e6);
      });
    });
  });

  it("drops a vertex that collapses into the previous one, keeping at least 4", () => {
    const farm = makeFineFarm([
      {
        exterior: [
          [0, 0],
          [0.01, 0],
          [0.01000000004, 0.00000000004],
          [0.01, 0.01],
          [0, 0],
        ],
      },
    ]);
    const [ring] = build(farm).geometry.coordinates as number[][][];
    expect(ring).toEqual([
      [0, 0],
      [0.01, 0],
      [0.01, 0.01],
      [0, 0],
    ]);
  });

  it("keeps the ring closed when the vertex before the closing one collapses", () => {
    const farm = makeFineFarm([
      {
        exterior: [
          [0, 0],
          [0.01, 0],
          [0.01, 0.01],
          [0.00000000004, 0.00000000004],
          [0, 0],
        ],
      },
    ]);
    const [ring] = build(farm).geometry.coordinates as number[][][];
    expect(ring).toEqual([
      [0, 0],
      [0.01, 0],
      [0.01, 0.01],
      [0, 0],
    ]);
  });
});

describe("generateGeoJsonFeature precision", () => {
  it("keeps the vertices' full precision for the layer images", () => {
    const farm = makeFineFarm([{ exterior: FINE_EXTERIOR }]);
    const { geometry } = generateGeoJsonFeature(farm) as GeoJsonFeature;
    expect(geometry.coordinates).toEqual([FINE_EXTERIOR]);
  });
});

describe("the Area of a GeoJSON feature", () => {
  it("is the farm's hectares as a number, for a point", () => {
    const farm = makeFarm();
    farm.polygon.area = 25000;
    expect(generateGeoJsonFeature(farm).properties.Area).toBe(2.5);
  });

  it("is the farm's hectares as a number, for a polygon", () => {
    const { Area } = generateGeoJsonFeature(makePolygonFarm()).properties;
    expect(typeof Area).toBe("number");
    expect(Area).toBeCloseTo(6.707488, 6);
  });

  it("is left out for a point whose area was assumed", () => {
    const farm = makePointFarm(40000, true);
    expect(generateGeoJsonFeature(farm).properties).not.toHaveProperty("Area");
  });

  it("is the declared hectares for a point whose area was not assumed", () => {
    const farm = makePointFarm(25000, false);
    expect(generateGeoJsonFeature(farm).properties.Area).toBe(2.5);
  });

  it.each([-1, null])("is left out when the area is %s", (area) => {
    const farm = makeFarm();
    farm.polygon.area = area as number;
    expect(generateGeoJsonFeature(farm).properties).not.toHaveProperty("Area");
  });
});

describe.each(TIME_ZONES)("the production period of a GeoJSON feature in %s", (zone) => {
  inTimeZone(zone);

  it("is productionDate alone for a single day", () => {
    const farm = makeFarm({
      productionPeriod: { start: "2025-01-15", end: "2025-01-15" },
    });
    const { properties } = generateGeoJsonFeature(farm);
    expect(properties.productionDate).toBe("2025-01-15");
    expect(properties).not.toHaveProperty("productionDateEnd");
  });

  it("is productionDate and productionDateEnd for a range", () => {
    const farm = makeFarm({
      productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
    });
    const { properties } = generateGeoJsonFeature(farm);
    expect(properties.productionDate).toBe("2024-01-01");
    expect(properties.productionDateEnd).toBe("2024-06-30");
  });
});

describe("the production properties of a GeoJSON feature", () => {
  const withoutProduction = makeFarm({
    productionPeriod: null,
    production: null,
    productionQuantityUnit: null,
    cropType: null,
  });
  const outOfReport = (ids: string[]): UploadField[] =>
    defaultUploadFields.map((field) =>
      ids.includes(field.id) ? { ...field, inReport: false } : field
    );

  it("are left out for a farm without production data", () => {
    const { properties } = generateGeoJsonFeature(withoutProduction);
    for (const name of [
      "productionDate",
      "productionDateEnd",
      "production",
      "productionQuantityUnit",
      "cropType",
    ])
      expect(properties).not.toHaveProperty(name);
  });

  it("are left out when their field is outside the report", () => {
    const { properties } = generateGeoJsonFeature(
      makeFarm({ productionPeriod: { start: "2024-01-01", end: "2024-06-30" } }),
      outOfReport(["productionDate", "production", "cropType"])
    );
    expect(properties).not.toHaveProperty("productionDate");
    expect(properties).not.toHaveProperty("production");
    expect(properties).not.toHaveProperty("productionQuantityUnit");
    expect(properties).not.toHaveProperty("cropType");
  });

  it("leave out the end of a range whose end field is outside the report", () => {
    const { properties } = generateGeoJsonFeature(
      makeFarm({ productionPeriod: { start: "2024-01-01", end: "2024-06-30" } }),
      outOfReport(["productionDateEnd"])
    );
    expect(properties.productionDate).toBe("2024-01-01");
    expect(properties).not.toHaveProperty("productionDateEnd");
  });

  it("keep a production of 0, which is a value", () => {
    const { properties } = generateGeoJsonFeature(makeFarm({ production: 0 }));
    expect(properties.production).toBe(0);
  });
});

describe("generateGeoJsonFarmsDataWithPolygonsValidation", () => {
  it("adds each farm's validation status", () => {
    const data = generateGeoJsonFarmsDataWithPolygonsValidation(
      [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      makeValidationResults({ F01: FarmValidationStatus.NOT_VALID })
    );
    expect(data.type).toBe("FeatureCollection");
    expect(data.features.map((f) => f.properties.status)).toEqual(["NOT_VALID", ""]);
  });
});

describe("the names the exports write on their own", () => {
  // The field admin (API) refuses labels and keys equal to these names.
  it("match the properties the API reserves", () => {
    const farm = makeFarm({
      id: "F01",
      productionPeriod: { start: "2024-01-01", end: "2024-06-30" },
      association: "Cooperativa del Sur",
    });
    const [feature] = generateGeoJsonFarmsDataWithPolygonsValidation(
      [farm],
      makeValidationResults({ F01: FarmValidationStatus.VALID }),
      defaultUploadFields
    ).features;
    expect(Object.keys(feature.properties).sort()).toEqual(
      geoReservedNames.geoJsonExportProperties
    );
  });

  it("match the results comment headers the API reserves", () => {
    expect({
      es: commonEs.layerResults.commentHeader,
      en: commonEn.layerResults.commentHeader,
    }).toEqual(geoReservedNames.resultCommentHeaders);
  });
});

describe("generateGeoJsonFarmsDataWithLayerAnalysis", () => {
  const tFor = async (locale: "es" | "en") =>
    (await createTestI18n(locale)).getFixedT(locale) as TFunction;
  const categories = [makeCategory({ thresholdPercentage: 2 }), makeFrontierCategory()];

  it("adds each layer's finding and result, named after its category, in Spanish", async () => {
    setRuntimeConfig(makeRuntimeConfig({
      deforestationThresholdPercentage: 1,
      overlapThresholdPercentage: 0,
    }));
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" }), makeFarm({ id: "F02" }), makeFarm({ id: "F03" })],
      [makeMapResults(1, { F01: 0.014, F02: 0.004, F03: null })],
      [makeMap({ id: 1, alias: "GFW" })],
      [makeCategory({ thresholdPercentage: 1 })],
      await tFor("es"),
      "es"
    );
    const property = (key: string) =>
      data.features.map((f) => f.properties[key]);
    expect(property("Deforestación · GFW — % hallazgo")).toEqual([
      "1,4%",
      "< 1%",
      "Sin dato",
    ]);
    expect(property("Deforestación · GFW — Resultado")).toEqual([
      "Con deforestación",
      "Libre de deforestación",
      "Sin dato",
    ]);
  });

  it("keeps both layers when two share an acronym and have no period", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" })],
      [makeMapResults(1, { F01: 0.5 }), makeMapResults(2, { F01: 0.004 })],
      [makeMap({ id: 1, alias: "MAATE" }), makeMap({ id: 2, alias: "MAATE" })],
      [makeCategory({ thresholdPercentage: 1 })],
      await tFor("es"),
      "es"
    );
    const [{ properties }] = data.features;
    expect(properties["Deforestación · MAATE #1 — % hallazgo"]).toBe("50%");
    expect(properties["Deforestación · MAATE #2 — % hallazgo"]).toBe("< 1%");
  });

  it("writes a farm smaller than the layer's pixel as not assessable, in English", async () => {
    const small = makeFarm({
      id: "SMALL",
      polygon: { ...makeFarm().polygon, area: 40 },
    });
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [small],
      [makeMapResults(1, { SMALL: 0 })],
      [makeMap({ id: 1, alias: "GFW", pixelSize: 30 })],
      [makeCategory({ thresholdPercentage: 1 })],
      await tFor("en"),
      "en"
    );
    expect(data.features[0].properties).toMatchObject({
      "Deforestation · GFW — % finding": "Not assessable at 30 m",
      "Deforestation · GFW — Result": "Not assessable at 30 m",
    });
  });

  it("reads a required category by what lies outside its layer, in English", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" })],
      [makeMapResults(5, { F01: 0.82 })],
      [makeMap({ id: 5, alias: "UPRA", categoryId: "agricultural_frontier" })],
      categories,
      await tFor("en"),
      "en"
    );
    expect(data.features[0].properties).toMatchObject({
      "Agricultural frontier · UPRA — % inside the layer": "82%",
      "Agricultural frontier · UPRA — Result": "Outside the agricultural frontier",
    });
  });

  it("writes the part inside a required layer, whatever the result", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      [makeMapResults(5, { F01: 1, F02: 0.82 })],
      [makeMap({ id: 5, alias: "UPRA", categoryId: "agricultural_frontier" })],
      categories,
      await tFor("es"),
      "es"
    );
    const property = (key: string) => data.features.map((f) => f.properties[key]);
    expect(property("Frontera agrícola · UPRA — % dentro de la capa")).toEqual([
      "100%",
      "82%",
    ]);
    expect(property("Frontera agrícola · UPRA — Resultado")).toEqual([
      "Dentro de la frontera agrícola",
      "Fuera de la frontera agrícola",
    ]);
  });

  it("adds the comment, under its localized name, only to the farm that has one", async () => {
    const build = async (locale: "es" | "en", comments?: Record<string, string>) =>
      generateGeoJsonFarmsDataWithLayerAnalysis(
        [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
        [makeMapResults(1, { F01: 0.5, F02: 0.5 })],
        [makeMap({ id: 1, alias: "GFW" })],
        [makeCategory({ thresholdPercentage: 1 })],
        await tFor(locale),
        locale,
        null,
        comments
      );
    const commented = await build("en", { F01: "Acta reservada" });
    expect(commented.features[0].properties).toMatchObject({
      Justification: "Acta reservada",
    });
    expect(commented.features[1].properties).not.toHaveProperty("Justification");
    const spanish = await build("es", { F02: "Acta reservada" });
    expect(spanish.features[1].properties).toMatchObject({
      Justificación: "Acta reservada",
    });
    expect(spanish.features[0].properties).not.toHaveProperty("Justificación");
    const plain = await build("en");
    plain.features.forEach(({ properties }) =>
      expect(properties).not.toHaveProperty("Justification")
    );
  });

  it("adds no comment to a farm whose ID is an inherited property name", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "constructor" })],
      [makeMapResults(1, { constructor: 0.5 })],
      [makeMap({ id: 1, alias: "GFW" })],
      [makeCategory({ thresholdPercentage: 1 })],
      await tFor("en"),
      "en",
      null,
      {}
    );
    expect(data.features[0].properties).not.toHaveProperty("Justification");
  });

  it("says No data for a layer whose category is unknown", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" })],
      [makeMapResults(5, { F01: 0.5 })],
      [makeMap({ id: 5, alias: "X", categoryId: "gone" })],
      categories,
      await tFor("en"),
      "en"
    );
    expect(data.features[0].properties).toMatchObject({
      "No category · X — % finding": "No data",
      "No category · X — Result": "No data",
    });
  });

  it("skips layers that are no longer available", async () => {
    const data = generateGeoJsonFarmsDataWithLayerAnalysis(
      [makeFarm({ id: "F01" })],
      [makeMapResults(2, { F01: 0.5 })],
      [makeMap({ id: 1 })],
      categories,
      await tFor("en"),
      "en"
    );
    expect(
      Object.keys(data.features[0].properties).some((key) =>
        key.includes(" — ")
      )
    ).toBe(false);
  });
});

describe("the GeoJSON exports by the country's fields", () => {
  const withField = (...extra: UploadField[]) => [
    ...defaultUploadFields,
    ...extra,
  ];
  const certified = makeFarm({
    id: "F01",
    region: "Alajuela",
    association: "Cooperativa del Sur",
    attributes: { cert_rfa: "RA-123", lote: "L-9", status: "from the farm" },
  });
  const plain = makeFarm({ id: "F02" });
  const FARMS = [certified, plain];

  // Every generator, over the same farms, as the properties of each feature
  const exportsWith = async (fields?: UploadField[] | null) => {
    const { t } = await createTestI18n("es");
    const properties = (data: { features: { properties: unknown }[] }) =>
      data.features.map((feature) => feature.properties);
    return {
      feature: FARMS.map((farm) => generateGeoJsonFeature(farm, fields).properties),
      validation: properties(
        generateGeoJsonFarmsDataWithPolygonsValidation(
          FARMS,
          makeValidationResults({ F01: FarmValidationStatus.VALID }),
          fields
        )
      ),
      layers: properties(
        generateGeoJsonFarmsDataWithLayerAnalysis(
          FARMS,
          [makeMapResults(1, { F01: 0.5, F02: 0.5 })],
          [makeMap({ id: 1, alias: "GFW" })],
          [makeCategory({ thresholdPercentage: 1 })],
          t,
          "es",
          fields
        )
      ),
    };
  };

  it("writes an enabled custom field in the report, empty for a farm without it", async () => {
    const all = await exportsWith(withField(makeCustomField({ id: "cert_rfa" })));
    for (const [first, second] of Object.values(all)) {
      expect(first).toMatchObject({ cert_rfa: "RA-123", ProducerName: "Ana Pérez" });
      expect(second).toMatchObject({ cert_rfa: "" });
    }
  });

  it("leaves out a custom field that is not in the report and keeps the TRACES properties", async () => {
    const all = await exportsWith(
      withField(makeCustomField({ id: "lote", inReport: false }))
    );
    for (const [first] of Object.values(all)) {
      expect(first).not.toHaveProperty("lote");
      expect(first).toHaveProperty("ProducerName");
      expect(first).toHaveProperty("ProducerCountry");
      expect(first).toHaveProperty("ProductionPlace", "F01");
      expect(first).toHaveProperty("Area");
    }
  });

  it("leaves out a custom field that is disabled", async () => {
    const [first] = (
      await exportsWith(withField(makeCustomField({ id: "lote", enabled: false })))
    ).feature;
    expect(first).not.toHaveProperty("lote");
  });

  it("leaves out the association outside the report and the disabled region", async () => {
    const fields = defaultUploadFields.map((field) =>
      field.id === "association"
        ? ({ ...field, inReport: false } as UploadField)
        : field.id === "region"
          ? ({ ...field, enabled: false } as UploadField)
          : field
    );
    for (const [first, second] of Object.values(await exportsWith(fields))) {
      for (const properties of [first, second]) {
        expect(properties).not.toHaveProperty("association");
        expect(properties).not.toHaveProperty("region");
      }
    }
  });

  it("writes the region and the association when they are in the report", async () => {
    const [first] = (await exportsWith(defaultUploadFields)).feature;
    expect(first).toMatchObject({
      region: "Alajuela",
      association: "Cooperativa del Sur",
    });
  });

  it("writes what it writes without fields for the default configuration", async () => {
    const withDefaults = await exportsWith(defaultUploadFields);
    const withNull = await exportsWith(null);
    const without = await exportsWith(undefined);
    expect(withDefaults).toEqual(without);
    expect(withNull).toEqual(without);
    expect(without.feature[0]).not.toHaveProperty("cert_rfa");
  });

  it("lets the export's own properties win over a custom field of the same name", async () => {
    const fields = withField(makeCustomField({ id: "status" }));
    const all = await exportsWith(fields);
    expect(all.validation[0]).toHaveProperty("status", "VALID");
    expect(all.validation[1]).toHaveProperty("status", "");
    expect(all.feature[0]).toHaveProperty("status", "from the farm");
  });
});
