import { FarmData } from "@/interfaces/Farm";
import type { UploadField } from "@/interfaces/UploadField";
import { reportFieldPlan } from "./report/farmFields";

/**
 * The farm's area in hectares, not rounded; null when the API couldn't compute it
 * and for a point whose area was assumed, which the user never declared.
 */
export const areaHectares = (farm: FarmData): number | null => {
  if (farm.polygon.type === "point" && farm.polygon.areaEstimated) return null;
  return farm.polygon.area && farm.polygon.area > 0
    ? farm.polygon.area / 10000
    : null;
};

/*
This EUDR document is intended for users (Economic Operators) of the European Commission’s EUDR
Information System (IS) and for parties interested in producing compatible geolocation files for use in
the central EUDR information system.
*/
export const getRowCommonDataAsObject = (
  farm: FarmData,
  fields: UploadField[] | null = null
): Record<string, string | number> => {
  const area = areaHectares(farm);
  const plan = reportFieldPlan(fields, "es");
  const period = farm.productionPeriod;
  return {
    id: farm.id,
    /* EUDR GeoJson File Description Additional Properties */
    ProducerName: farm.producer,
    ProducerCountry: farm.country || "", // ISO 3166-1 alpha-2 country code
    // TRACES reads it as the production place's name; the ID matches the report
    ProductionPlace: farm.id,
    // The EUDR reads Area as a number of hectares and a string as 0
    ...(area !== null ? { Area: area } : {}),
    /* Our custom properties */
    ...(period && plan.productionDate.inReport
      ? { productionDate: period.start }
      : {}),
    ...(period && plan.productionDateEnd.inReport && period.end !== period.start
      ? { productionDateEnd: period.end }
      : {}),
    ...(plan.production.inReport && farm.production !== null
      ? {
          production: farm.production,
          productionQuantityUnit: farm.productionQuantityUnit || "",
        }
      : {}),
    ...(plan.region.inReport ? { region: farm.region || "" } : {}),
    ...(plan.cropType.inReport && farm.cropType ? { cropType: farm.cropType } : {}),
    ...(plan.association.inReport
      ? { association: farm.association || "" }
      : {}),
    ...Object.fromEntries(
      plan.custom.map((field) => [field.id, farm.attributes[field.id] ?? ""])
    ),
    // document1: "",
    // document2: "",
    // document3: "",
  };
};
