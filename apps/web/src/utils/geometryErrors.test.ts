import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { makeFarm, makePolygonFarm } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import {
  errorPointRadius,
  geometryErrorDetail,
  geometryErrorPoint,
  geometryErrorText,
} from "./geometryErrors";
import type { GeometryInconsistency } from "./validationResults";

const invalid = (reason: string): GeometryInconsistency => ({
  type: "invalid_geometry",
  farmIds: ["F01"],
  data: { reason },
});

const EMPTY: GeometryInconsistency = {
  type: "empty_polygon",
  farmIds: ["F01"],
  data: null,
};

const HOLES: GeometryInconsistency = {
  type: "polygon_with_holes",
  farmIds: ["F01"],
  data: { holes: 2 },
};

const POINT_OVER_LIMIT: GeometryInconsistency = {
  type: "point_area_over_limit",
  farmIds: ["F01"],
  data: { areaHectares: 5.5, maxAreaHectares: 4 },
};

const square = (side: number) =>
  makePolygonFarm({
    polygon: {
      type: "polygon",
      area: 1,
      details: {
        center: { lat: 0, lng: 0 },
        parts: [
          {
            exterior: [
              { lat: 0, lng: 0 },
              { lat: 0, lng: side },
              { lat: side, lng: side },
              { lat: side, lng: 0 },
              { lat: 0, lng: 0 },
            ],
            holes: [],
          },
        ],
      },
    },
  });

describe("geometryErrorPoint", () => {
  it("reads the place GEOS ends its reason with, longitude first", () => {
    expect(geometryErrorPoint(invalid("Self-intersection[-76.35 -0.25]"))).toEqual({
      lat: -0.25,
      lng: -76.35,
    });
    expect(geometryErrorPoint(invalid("Ring Self-intersection[1e-3 2]"))).toEqual({
      lat: 2,
      lng: 0.001,
    });
  });

  it("has no place for a reason without one, or out of range", () => {
    expect(geometryErrorPoint(invalid("Too few points"))).toBeNull();
    expect(geometryErrorPoint(invalid("Self-intersection[500 -0.25]"))).toBeNull();
    expect(geometryErrorPoint(invalid("Self-intersection[10 95]"))).toBeNull();
  });

  it("has no place for an empty polygon", () => {
    expect(
      geometryErrorPoint({ ...EMPTY, data: { reason: "x[1 2]" } } as never)
    ).toBeNull();
    expect(geometryErrorPoint(EMPTY)).toBeNull();
  });

  it("has no place for an inconsistency without a reason", () => {
    expect(geometryErrorPoint(HOLES)).toBeNull();
    expect(geometryErrorPoint(POINT_OVER_LIMIT)).toBeNull();
  });
});

describe("errorPointRadius", () => {
  it("is a thirtieth of the farm's diagonal, in metres", () => {
    expect(Math.abs(errorPointRadius(square(0.01)) - 52)).toBeLessThanOrEqual(1);
  });

  it("is at least 3 m, also without parts", () => {
    expect(errorPointRadius(square(0.00001))).toBe(3);
    expect(errorPointRadius(makeFarm())).toBe(3);
    expect(
      errorPointRadius(
        makeFarm({ polygon: { type: "polygon", area: null, details: null } })
      )
    ).toBe(3);
  });
});

describe("geometryErrorText and geometryErrorDetail", () => {
  const tOf = async () => (await createTestI18n("es")).t as TFunction<"translation", undefined>;

  it("keeps the short texts of each reason", async () => {
    const t = await tOf();

    expect(geometryErrorText(invalid("Self-intersection[0 0]"), t, "es")).toBe(
      "El polígono se cruza consigo mismo"
    );
    expect(geometryErrorText(invalid("Too few points"), t, "es")).toBe(
      "El polígono tiene menos de 3 vértices"
    );
    expect(geometryErrorText(invalid("Hole lies outside shell[1 2]"), t, "es")).toBe(
      "Un hueco queda fuera del polígono"
    );
    expect(geometryErrorText(invalid("Something else[0 0]"), t, "es")).toBe(
      "La geometría no es válida"
    );
    expect(geometryErrorText(EMPTY, t, "es")).toBe("El polígono no tiene vértices");
  });

  it("says a point over 4 ha must be a polygon, with its area", async () => {
    const t = await tOf();

    expect(geometryErrorText(POINT_OVER_LIMIT, t, "es")).toBe(
      "Punto de 5,5 ha: más de 4 ha se declara como polígono"
    );
    expect(geometryErrorDetail(POINT_OVER_LIMIT, t, "es")).toBe(
      "Punto de 5,5 ha: más de 4 ha se declara como polígono"
    );
  });

  it("says a polygon has holes", async () => {
    const t = await tOf();

    expect(geometryErrorText(HOLES, t, "es")).toBe("El polígono tiene huecos");
    expect(geometryErrorDetail(HOLES, t, "es")).toBe("El polígono tiene huecos");
  });

  it("says where a located error is", async () => {
    const t = await tOf();

    expect(geometryErrorDetail(invalid("Self-intersection[-76.35 -0.25]"), t, "es")).toBe(
      "Los bordes se cruzan en lat. -0,25; long. -76,35."
    );
    expect(geometryErrorDetail(invalid("Hole lies outside shell[1 2]"), t, "es")).toBe(
      "Un hueco queda fuera del polígono. Revisa el punto lat. 2; long. 1."
    );
    expect(geometryErrorDetail(invalid("Too few points"), t, "es")).toBe(
      "El polígono tiene menos de 3 vértices"
    );
  });
});
