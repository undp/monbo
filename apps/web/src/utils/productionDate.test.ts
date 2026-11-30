import { describe, expect, it } from "vitest";
import { inTimeZone, TIME_ZONES } from "@/test/timeZone";
import { readProductionDay } from "./productionDate";

describe.each(TIME_ZONES)("readProductionDay in %s", (zone) => {
  inTimeZone(zone);

  it.each([
    ["05/03/2024", "2024-03-05"],
    [" 5/3/2024 ", "2024-03-05"],
    ["2024-03-05", "2024-03-05"],
    ["2025-01-15T00:00:00", "2025-01-15"],
  ])("reads the text %j as the day %s", (text, day) => {
    expect(readProductionDay(text)).toBe(day);
  });

  it("reads a date cell as its local calendar day", () => {
    expect(readProductionDay(new Date(2025, 0, 15))).toBe("2025-01-15");
  });

  it("reads a machine-written instant as its local calendar day", () => {
    expect(readProductionDay(new Date(2025, 0, 15).toISOString())).toBe("2025-01-15");
  });

  it.each([
    "31/02/2024",
    "2024-13-01",
    "03/25/2024",
    "March 2024",
    "2024/03/05",
    "",
    45000,
    null,
    new Date("invalid"),
  ])("can't read %j", (value) => {
    expect(readProductionDay(value)).toBeNull();
  });
});
