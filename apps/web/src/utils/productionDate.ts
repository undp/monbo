import { format, isValid } from "date-fns";

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_FIRST = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/;

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

const calendarDay = (year: number, month: number, day: number): string | null => {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? format(date, "yyyy-MM-dd")
    : null;
};

/**
 * A production date as a `yyyy-MM-dd` day, or null when it can't be read. A date
 * cell gives its local calendar day; a date-time without a zone gives its date part;
 * one with a zone gives the UTC day of the nearest UTC midnight (instant + 12 h), so
 * an old export's local-midnight instant reads the same in any browser time zone.
 * Text must be `yyyy-mm-dd` or `dd/mm/yyyy`, day first in every language.
 */
export const readProductionDay = (value: unknown): string | null => {
  if (value instanceof Date) {
    return isValid(value) ? format(value, "yyyy-MM-dd") : null;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();

  const isoDay = ISO_DAY.exec(text);
  if (isoDay) return calendarDay(Number(isoDay[1]), Number(isoDay[2]), Number(isoDay[3]));

  const dayFirst = DAY_FIRST.exec(text);
  if (dayFirst) {
    const [, day, month, year] = dayFirst;
    return calendarDay(Number(year), Number(month), Number(day));
  }

  const dateTime = DATE_TIME.exec(text);
  if (dateTime) {
    if (!HAS_ZONE.test(text)) {
      return calendarDay(Number(dateTime[1]), Number(dateTime[2]), Number(dateTime[3]));
    }
    const instant = new Date(text);
    if (!isValid(instant)) return null;
    return new Date(instant.getTime() + HALF_DAY_MS).toISOString().slice(0, 10);
  }
  return null;
};
