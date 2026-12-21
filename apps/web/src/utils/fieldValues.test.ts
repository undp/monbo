import { describe, expect, it } from "vitest";
import {
  echoFieldValue,
  formatFieldValue,
  isAmbiguousNumber,
  isHttpUrl,
  isInvalidCoreNumber,
  isOutOfRangeCoreNumber,
  isTextNumber,
  parseTextNumber,
  readCustomValue,
} from "./fieldValues";

describe("isHttpUrl", () => {
  it.each([
    "https://example.org/a",
    "http://example.org",
    "HTTPS://example.org/x?y=1#z",
  ])("accepts %s", (url) => {
    expect(isHttpUrl(url)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "ftp://example.org",
    "example.org",
    "https://",
    "",
    "https:example.org",
    "http:/example.org",
    "https:\\\\example.org",
    "https:///x",
  ])(
    "rejects %j",
    (text) => {
      expect(isHttpUrl(text)).toBe(false);
    }
  );
});

describe("formatFieldValue", () => {
  it("writes a number with the language's separators", () => {
    expect(formatFieldValue(1234.5, "number", "es")).toEqual({ text: "1.234,5", href: null });
    expect(formatFieldValue(1234.5, "number", "en")).toEqual({ text: "1,234.5", href: null });
  });

  it("keeps every decimal of a declared number", () => {
    expect(formatFieldValue(0.125, "number", "en").text).toBe("0.125");
  });

  it("shows a number that arrives as text as written", () => {
    expect(formatFieldValue("12 kg", "number", "es").text).toBe("12 kg");
  });

  it("writes a date as the report does", () => {
    expect(formatFieldValue("2026-03-05", "date", "en")).toEqual({
      text: "5 Mar 2026",
      href: null,
    });
    expect(formatFieldValue("2026-03-05", "date", "es").text).toBe("5 mar 2026");
  });

  it("shows a text that is not a date as written", () => {
    expect(formatFieldValue("next spring", "date", "en").text).toBe("next spring");
  });

  it("links an http(s) URL", () => {
    expect(formatFieldValue("https://example.org/a", "link", "es")).toEqual({
      text: "https://example.org/a",
      href: "https://example.org/a",
    });
  });

  it.each(["javascript:alert(1)", "ftp://example.org", "example.org", "https:x"])(
    "does not link %s",
    (text) => {
      expect(formatFieldValue(text, "link", "es")).toEqual({ text, href: null });
    }
  );

  it("returns text unchanged and never links it", () => {
    expect(formatFieldValue("https://example.org", "text", "es")).toEqual({
      text: "https://example.org",
      href: null,
    });
  });
});

describe("isAmbiguousNumber", () => {
  it.each(["1.200", "12,500", "-3.400", " 1.200 ", "123.456", "1 .200"])(
    "is true for %j",
    (text) => {
      expect(isAmbiguousNumber(text)).toBe(true);
    }
  );

  it.each([
    "1200.5",
    "1.5",
    "0.500",
    "1200.500",
    "1.200,5",
    "1,200.5",
    "1200",
    "1.2000",
    "",
    1200,
    null,
    undefined,
  ])("is false for %j", (value) => {
    expect(isAmbiguousNumber(value)).toBe(false);
  });
});

describe("parseTextNumber", () => {
  it.each<[string, string, number | null]>([
    ["1.234,5", "es", 1234.5],
    ["3,50", "es", 3.5],
    ["1,234.5", "en", 1234.5],
    [" 1 200.5 ", "en", 1200.5],
    ["3.50", "es", null],
    ["3,50", "en", null],
    ["abc", "es", null],
  ])("reads %j in %s as %j", (text, language, expected) => {
    expect(parseTextNumber(text, language)).toBe(expected);
  });
});

describe("isInvalidCoreNumber", () => {
  it.each<[unknown, string, boolean]>([
    ["3.50", "es", true],
    ["3,50", "en", true],
    ["abc", "en", true],
    ["3,50", "es", false],
    ["3.50", "en", false],
    ["1.200", "es", false],
    ["1,200", "en", false],
    ["0.500", "es", true],
    ["0,500", "en", true],
    ["", "es", false],
    ["  ", "es", false],
    [3.5, "es", false],
    [null, "es", false],
  ])("is invalid for %j in %s: %s", (value, language, expected) => {
    expect(isInvalidCoreNumber(value, language)).toBe(expected);
  });
});

describe("isTextNumber", () => {
  it.each<[string, string, boolean]>([
    ["0.500", "es", false],
    ["0,500", "en", false],
    ["0,5", "es", true],
    ["0.5", "en", true],
    ["1.234,5", "es", true],
    ["1,234.5", "en", true],
  ])("reads %j in %s: %s", (text, language, expected) => {
    expect(isTextNumber(text, language)).toBe(expected);
  });
});

describe("isOutOfRangeCoreNumber", () => {
  it.each<[unknown, string, boolean]>([
    [-3, "es", true],
    ["-3", "es", true],
    [Number.POSITIVE_INFINITY, "es", true],
    ["9".repeat(400), "es", true],
    [0, "es", false],
    ["0", "es", false],
    [3.5, "es", false],
    ["3,5", "es", false],
    ["abc", "es", false],
    [null, "es", false],
  ])("is out of range for %j in %s: %s", (value, language, expected) => {
    expect(isOutOfRangeCoreNumber(value, language)).toBe(expected);
  });
});

describe("readCustomValue", () => {
  it("flags a number text with one separator and three digits as ambiguous", () => {
    expect(readCustomValue("1.200", "number", "es")).toEqual({ kind: "ambiguous" });
    expect(readCustomValue("1,200", "number", "en")).toEqual({ kind: "ambiguous" });
    expect(readCustomValue("1.234,5", "number", "es")).toEqual({
      kind: "value",
      value: "1.234,5",
    });
    expect(readCustomValue(1200, "number", "es")).toEqual({ kind: "value", value: 1200 });
  });

  it("reads a number as the page language writes it", () => {
    expect(readCustomValue("1.234,5", "number", "es")).toEqual({
      kind: "value",
      value: "1.234,5",
    });
    expect(readCustomValue("1,234.5", "number", "en")).toEqual({
      kind: "value",
      value: "1,234.5",
    });
    expect(readCustomValue("1,234.5", "number", "es")).toEqual({ kind: "invalid" });
    expect(readCustomValue("1.234,5", "number", "en")).toEqual({ kind: "invalid" });
    expect(readCustomValue(12.5, "number", "es")).toEqual({ kind: "value", value: 12.5 });
    expect(readCustomValue(Infinity, "number", "es")).toEqual({ kind: "invalid" });
  });

  it("rejects a custom number in the other language's format", () => {
    expect(readCustomValue("3.50", "number", "es")).toEqual({ kind: "invalid" });
    expect(readCustomValue("3,50", "number", "es")).toEqual({
      kind: "value",
      value: "3,50",
    });
    expect(readCustomValue("3,50", "number", "en")).toEqual({ kind: "invalid" });
  });

  it("reads a date as its day, and a link only when it is http(s)", () => {
    expect(readCustomValue("31/12/2024", "date", "es")).toEqual({
      kind: "value",
      value: "2024-12-31",
    });
    expect(readCustomValue("31/02/2024", "date", "es")).toEqual({ kind: "invalid" });
    expect(readCustomValue("https://example.org/a", "link", "es")).toEqual({
      kind: "value",
      value: "https://example.org/a",
    });
    expect(readCustomValue("javascript:alert(1)", "link", "es")).toEqual({
      kind: "invalid",
    });
  });

  it("treats blanks as empty and long values as too long", () => {
    expect(readCustomValue(null, "text", "es")).toEqual({ kind: "empty" });
    expect(readCustomValue("  ", "text", "es")).toEqual({ kind: "empty" });
    expect(readCustomValue("x".repeat(501), "text", "es")).toEqual({
      kind: "tooLong",
      max: 500,
    });
    expect(readCustomValue("x".repeat(500), "text", "es")).toMatchObject({ kind: "value" });
    expect(readCustomValue("x".repeat(2049), "link", "es")).toEqual({
      kind: "tooLong",
      max: 2048,
    });
  });
});

describe("echoFieldValue", () => {
  it("cuts a long value to 40 characters", () => {
    expect(echoFieldValue("abc")).toBe("abc");
    expect(echoFieldValue("x".repeat(50))).toBe(`${"x".repeat(40)}…`);
  });
});
