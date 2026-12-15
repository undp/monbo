import { describe, expect, it } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import {
  analysisDateTimeByLanguage,
  formatProductionPeriod,
  longFormatDateByLanguage,
  formatReportDate,
} from "./dates";

// Local times (no "Z"), so the date doesn't depend on the machine's timezone.
const DATE = "2024-11-25T12:00:00";

describe("formatReportDate", () => {
  it("writes the day, the abbreviated month and the year in each language", () => {
    expect(formatReportDate(DATE, "en")).toBe("25 Nov 2024");
    expect(formatReportDate(DATE, "es")).toBe("25 nov 2024");
  });

  it("shows a date it can't read as written", () => {
    expect(formatReportDate("15/01/2025", "es")).toBe("15/01/2025");
  });
});

describe("longFormatDateByLanguage", () => {
  it("writes the month in each language", () => {
    expect(longFormatDateByLanguage(DATE, "es")).toBe("25 de noviembre de 2024");
    expect(longFormatDateByLanguage(DATE, "en")).toBe("November 25th, 2024");
  });

  it("accepts a Date and defaults to Spanish", () => {
    expect(longFormatDateByLanguage(new Date(2025, 0, 1))).toBe(
      "01 de enero de 2025"
    );
  });
});

describe.each(TIME_ZONES)("a production date in %s", (zone) => {
  inTimeZone(zone);

  it("is the uploaded day when it comes as text", () => {
    expect(formatReportDate("2025-01-15", "es")).toBe("15 ene 2025");
    expect(formatReportDate("2025-01-15", "en")).toBe("15 Jan 2025");
    expect(longFormatDateByLanguage("2025-01-15", "es")).toBe(
      "15 de enero de 2025"
    );
  });

  it("is the same day from an Excel date cell or the manual form", () => {
    // Both write the ISO string of local midnight.
    const written = new Date(2025, 0, 15).toISOString();
    expect(formatReportDate(written, "es")).toBe("15 ene 2025");
  });

  it("is the same day from a local timestamp", () => {
    expect(formatReportDate("2025-01-15T00:00:00", "es")).toBe(
      "15 ene 2025"
    );
  });
});

describe.each(TIME_ZONES)("formatProductionPeriod in %s", (zone) => {
  inTimeZone(zone);

  it("is the single day when the start and the end are the same", async () => {
    const es = await createTestI18n("es");
    const en = await createTestI18n("en");
    const period = { start: "2025-01-15", end: "2025-01-15" };
    expect(formatProductionPeriod(period, "es", es.t)).toBe("15 ene 2025");
    expect(formatProductionPeriod(period, "en", en.t)).toBe("15 Jan 2025");
  });

  it("is the start to the end for a range", async () => {
    const es = await createTestI18n("es");
    const en = await createTestI18n("en");
    const period = { start: "2024-01-01", end: "2024-06-30" };
    expect(formatProductionPeriod(period, "es", es.t)).toBe(
      "1 ene 2024 a 30 jun 2024"
    );
    expect(formatProductionPeriod(period, "en", en.t)).toBe(
      "1 Jan 2024 to 30 Jun 2024"
    );
  });
});

describe("analysisDateTimeByLanguage", () => {
  const INSTANT = "2026-12-01T19:32:00.000Z";

  describe("in Bogotá", () => {
    inTimeZone("America/Bogota");
    it("reads the local date and time with its UTC offset", () => {
      expect(analysisDateTimeByLanguage(INSTANT, "es")).toBe(
        "1 dic 2026, 14:32 (UTC-05:00)"
      );
      expect(analysisDateTimeByLanguage(INSTANT, "en")).toBe(
        "1 Dec 2026, 14:32 (UTC-05:00)"
      );
    });
  });

  describe("in UTC", () => {
    inTimeZone("UTC");
    it("reads a zero offset", () => {
      expect(analysisDateTimeByLanguage(INSTANT, "es")).toBe(
        "1 dic 2026, 19:32 (UTC+00:00)"
      );
    });
  });
});
