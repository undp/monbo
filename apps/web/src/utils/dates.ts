import { format, isValid, parseISO } from "date-fns";
import { TFunction } from "i18next";
import { es, enUS } from "date-fns/locale";

// "2025-01-15" is a calendar day. `new Date` reads it as UTC midnight, which is
// still the day before west of UTC: read it as local midnight instead.
export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const toCalendarDate = (date: string | Date): Date => {
  if (typeof date !== "string") return date;
  return DATE_ONLY.test(date) ? parseISO(date) : new Date(date);
};

const REPORT_DATE_PATTERN = "d MMM yyyy";

export const formatReportDate = (date: string, language: string): string => {
  const dateObject = toCalendarDate(date);
  // A date typed in another format is shown as written, rather than failing the report.
  if (!isValid(dateObject)) return date;
  return format(dateObject, REPORT_DATE_PATTERN, {
    locale: language === "es" ? es : enUS,
  });
};

export const formatProductionPeriod = (
  period: { start: string; end: string },
  language: string,
  t: TFunction
): string => {
  const start = formatReportDate(period.start, language);
  if (period.start === period.end) return start;
  return t("reportGeneration:attributes:productionPeriodRange", {
    start,
    end: formatReportDate(period.end, language),
  });
};

export const longFormatDateByLanguage = (
  date: string | Date,
  language: string = "es"
): string => {
  const dateObject = toCalendarDate(date);
  const locale = language === "es" ? es : enUS;

  return format(
    dateObject,
    language === "es" ? "dd 'de' MMMM 'de' yyyy" : "MMMM do, yyyy",
    { locale }
  );
};

export const analysisDateTimeByLanguage = (
  iso: string,
  language: string
): string =>
  format(
    new Date(iso),
    `${REPORT_DATE_PATTERN}', 'HH:mm '(UTC'xxx')'`,
    { locale: language === "es" ? es : enUS }
  );
