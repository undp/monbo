import type { UploadField } from "@/interfaces/UploadField";

export const headerKeywordsMappings: Record<string, string[]> = {
  // attribute: [es-header, en-header, ...legacy names still recognized]
  id: ["id", "id"],
  producerName: ["nombre productor", "producer name"],
  productionDate: ["fecha producción", "production date"],
  productionDateEnd: ["fecha fin producción", "production end date"],
  productionQuantity: ["cantidad producción", "production quantity"],
  productionQuantityUnit: [
    "unidad cantidad producción",
    "production measurement unit",
  ],
  region: ["región", "region"],
  // Only in older templates. Checked against the selected country (see
  // loadExcelFileFarmsData), never used as the farm's country.
  country: ["país", "country"],
  coordinatesFormat: ["formato coordenadas", "coordinates format"],
  geometryType: ["tipo geometría", "geometry type"],
  farmCoordinates: [
    "coordenadas parcela",
    "land coordinates",
    "coordenadas finca",
  ],
  area: ["superficie [hectáreas]", "area [hectares]"],
  cropType: ["tipo de cultivo", "crop type"],
  association: ["asociación", "cooperative"],
  documentName1: ["nombre documento 1", "document name 1"],
  documentUrl1: ["enlace documento 1", "document link 1"],
  documentName2: ["nombre documento 2", "document name 2"],
  documentUrl2: ["enlace documento 2", "document link 2"],
  documentName3: ["nombre documento 3", "document name 3"],
  documentUrl3: ["enlace documento 3", "document link 3"],
};

/** Prefix of the internal key of a custom field's column: `attr:<field key>`. */
export const CUSTOM_PREFIX = "attr:";

export const normalizeHeader = (name: string) =>
  name.toLowerCase().trim().replace(/\s+/g, " ");

/**
 * Maps a header to the internal key of its column, or undefined. A header is known
 * by today's fixed es/en names (always, so older templates keep working), by the
 * current labels of the region and association fields, and by a custom field's key
 * or labels; the first claim on a name wins. A header may hold both languages, one
 * per line.
 */
export const headerMatcher = (
  fields: readonly UploadField[] | null
): ((header: string) => string | undefined) => {
  const columnOf = new Map<string, string>();
  const claim = (name: string, column: string) => {
    const normalized = normalizeHeader(name);
    if (normalized && !columnOf.has(normalized)) columnOf.set(normalized, column);
  };
  Object.entries(headerKeywordsMappings).forEach(([column, names]) =>
    names.forEach((name) => claim(name, column))
  );
  fields?.forEach((field) => {
    if (
      field.kind === "builtin" &&
      (field.id === "region" || field.id === "association")
    ) {
      claim(field.label.es, field.id);
      claim(field.label.en, field.id);
    }
  });
  fields?.forEach((field) => {
    if (field.kind !== "custom") return;
    const column = CUSTOM_PREFIX + field.id;
    claim(field.id, column);
    claim(field.label.es, column);
    claim(field.label.en, column);
  });
  return (header) => {
    for (const part of String(header).split(/\r?\n/)) {
      const column = columnOf.get(normalizeHeader(part));
      if (column) return column;
    }
    return undefined;
  };
};

/** The internal key a template header maps to, or undefined if none. */
export const getHeaderKey = (header: string): string | undefined =>
  headerMatcher(null)(header);
