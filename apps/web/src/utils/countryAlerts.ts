import { TFunction } from "i18next";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import { AS_TEXT } from "@/utils/asText";

type Translate = TFunction<"translation", undefined>;

/** The farm's country alert, or null when it has none. */
export const countryAlertOf = (
  alerts: CountryAlert[],
  farmId: string
): CountryAlert | null => alerts.find((alert) => alert.farmId === farmId) ?? null;

/**
 * "Fuera del país declarado (detectado: PE)" with the detected country, "… (ningún país)" when
 * none was detected, or "Cruza la frontera (CO, EC)", the declared country first.
 */
export const countryAlertText = (alert: CountryAlert, t: Translate): string => {
  if (alert.type === "crosses_border")
    return t("polygonValidation:countryAlert:crosses", {
      countries: [alert.declaredCountry, ...alert.otherCountries].join(", "),
      ...AS_TEXT,
    });
  return alert.detectedCountry === null
    ? t("polygonValidation:countryAlert:outsideNone")
    : t("polygonValidation:countryAlert:outside", {
        country: alert.detectedCountry,
        ...AS_TEXT,
      });
};

/** The caveat that goes with every alert: the borders are approximate. */
export const countryAlertNote = (t: Translate): string =>
  t("polygonValidation:countryAlert:approximate");
