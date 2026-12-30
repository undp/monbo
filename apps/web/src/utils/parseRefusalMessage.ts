import type { TFunction } from "i18next";
import { ParseFarmsRequestError } from "@/api/farms";
import type { ParseRefusal } from "@/interfaces/Farm";
import { apiParamsOptions } from "@/utils/apiParams";
import { AS_TEXT } from "@/utils/asText";

// Every code the API can answer: a new one fails `tsc` until it has a text.
export const PARSE_REFUSAL_CODES = {
  invalid_locale: true,
  duplicate_ids: true,
  too_many_farms_without_id: true,
  too_many_farms: true,
  area_over_limit: true,
  too_many_vertices: true,
  extent_over_limit: true,
  invalid_production_date: true,
  invalid_production_date_end: true,
  production_end_before_start: true,
  invalid_production_quantity: true,
  invalid_area: true,
  area_out_of_range: true,
  production_quantity_out_of_range: true,
  invalid_country: true,
  open_ring: true,
  coordinates_out_of_range: true,
  geometry_type_mismatch: true,
  invalid_coordinates: true,
  invalid_document_url: true,
  field_required: true,
  field_invalid_number: true,
  field_invalid_date: true,
  field_invalid_link: true,
  field_invalid_text: true,
  field_too_long: true,
  too_many_attributes: true,
  unknown_attribute: true,
  unknown_report: true,
  polygon_generation_error: true,
} satisfies Record<ParseRefusal["code"], true>;

const isKnownCode = (code: string): code is ParseRefusal["code"] =>
  Object.hasOwn(PARSE_REFUSAL_CODES, code);

// The API names the coordinates `lng` and `lat`; `lng` is also i18next's language
// option, which throws when it receives a number.
const PLACEHOLDER_NAME: Record<string, string> = {
  lng: "longitude",
  lat: "latitude",
};

const refusalText = (refusal: ParseRefusal, t: TFunction): string => {
  return t(`common:parseRefusals:${refusal.code}`, {
    ...apiParamsOptions(refusal.params, PLACEHOLDER_NAME),
    ...AS_TEXT,
  });
};

/** The notice for a failed parse: the refusal's own text, or the generic one. */
export const parseRefusalMessage = (error: unknown, t: TFunction): string => {
  if (
    error instanceof ParseFarmsRequestError &&
    isKnownCode(error.refusal.code)
  ) {
    try {
      return refusalText(error.refusal, t);
    } catch (translationError) {
      console.error(translationError);
    }
  }
  return t("common:snackbarAlerts:parsingFarmsDataError");
};
