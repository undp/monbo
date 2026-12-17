import type { FarmOrigin } from "@/interfaces/Farm";

/**
 * One farm as the upload sends it to `/farms/parse`: the keys the Excel template's
 * headers map to (see `headerKeywordsMappings` in utils/excel.ts). Every source
 * (the Excel, a geo file, a geo file joined to an Excel, a farm added manually)
 * produces these rows, and the API validates them as `InputFarmData`.
 */
export type FarmRow = Record<string, unknown> & {
  id?: string | null;
  producerName?: string | null;
  // yyyy-MM-dd once read by the Excel or geo file loader (utils/productionDate.ts)
  productionDate?: string | null;
  // yyyy-MM-dd, only for a production range
  productionDateEnd?: string | null;
  productionQuantity?: number | string | null;
  productionQuantityUnit?: string | null;
  region?: string | null;
  association?: string | null;
  cropType?: string | null;
  coordinatesFormat?: "WKT" | "GeoJSON" | string | null;
  geometryType?: "Point" | "Polygon" | "MultiPolygon" | string | null;
  // WKT, or a GeoJSON coordinates array as text
  farmCoordinates?: string | null;
  // Hectares; the radius of a point farm comes from it
  area?: number | string | null;
  documents: { name: string; url: string }[];
  // Set by the upload from the row's source; /farms/parse returns it as is
  origin?: FarmOrigin | null;
  // Custom fields by key, as `GET /fields` names them; the upload fills it
  attributes?: Record<string, string | number | null> | null;
};
