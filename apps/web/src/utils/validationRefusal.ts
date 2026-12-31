import type { TFunction } from "i18next";
import type { ValidationRefusal } from "@/interfaces/PolygonValidation";
import { apiParamsOptions } from "@/utils/apiParams";
import { AS_TEXT } from "@/utils/asText";

/** `POST /polygons_validation/validate` refused the farms; `refusal` says why, by code. */
export class ValidatePolygonsRequestError extends Error {
  constructor(readonly refusal: ValidationRefusal) {
    super(refusal.message);
  }
}

export const isValidationRefusal = (value: unknown): value is ValidationRefusal =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ValidationRefusal).code === "string" &&
  typeof (value as ValidationRefusal).message === "string" &&
  typeof (value as ValidationRefusal).params === "object" &&
  (value as ValidationRefusal).params !== null;

// Every code the API can answer: a new one fails `tsc` until it has a text.
export const VALIDATION_REFUSAL_CODES = {
  too_many_overlaps: true,
} satisfies Record<ValidationRefusal["code"], true>;

const isKnownCode = (code: string): code is ValidationRefusal["code"] =>
  Object.hasOwn(VALIDATION_REFUSAL_CODES, code);

/** The notice for a failed validation: the refusal's own text, or the generic one. */
export const validationRefusalMessage = (error: unknown, t: TFunction): string => {
  if (
    error instanceof ValidatePolygonsRequestError &&
    isKnownCode(error.refusal.code)
  ) {
    try {
      return t(`common:validationRefusals:${error.refusal.code}`, {
        ...apiParamsOptions(error.refusal.params),
        ...AS_TEXT,
      });
    } catch (translationError) {
      console.error(translationError);
    }
  }
  return t("common:snackbarAlerts:performingAnalysisError");
};
