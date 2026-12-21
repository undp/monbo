import { describe, expect, it } from "vitest";
import {
  echoFieldValue,
  formatFieldValue,
  isInvalidCoreNumber,
  isTextNumber,
  isHttpUrl,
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

describe("isTextNumber", () => {
  it.each(["3.50", "1,234.5", "1.200", "1,200", "-2.5", " 1 234.5 ", "1200", "0.5"])(
    "is true for %j",
    (text) => {
      expect(isTextNumber(text)).toBe(true);
    }
  );

  it.each(["3,50", "1.234,5", "1,23", "abc", "", "1,2345", "1.", ".5", 3.5, null])(
    "is false for %j",
    (value) => {
      expect(isTextNumber(value)).toBe(false);
    }
  );
});

describe("isInvalidCoreNumber", () => {
  it.each(["3,50", "1.234,5", "abc"])("is true for the text %j", (text) => {
    expect(isInvalidCoreNumber(text)).toBe(true);
  });

  it.each(["3.50", "1,234.5", "", "  ", 3.5, null, undefined])(
    "is false for %j",
    (value) => {
      expect(isInvalidCoreNumber(value)).toBe(false);
    }
  );
});

describe("readCustomValue", () => {
  it("reads a number as text written with a decimal point", () => {
    expect(readCustomValue("1,234.5", "number")).toEqual({
      kind: "value",
      value: "1,234.5",
    });
    expect(readCustomValue(" 3.50 ", "number")).toEqual({ kind: "value", value: "3.50" });
    expect(readCustomValue("1.200", "number")).toEqual({ kind: "value", value: "1.200" });
    expect(readCustomValue("1,200", "number")).toEqual({ kind: "value", value: "1,200" });
    expect(readCustomValue("1.234,5", "number")).toEqual({ kind: "invalid" });
    expect(readCustomValue("2,5", "number")).toEqual({ kind: "invalid" });
    expect(readCustomValue(1200, "number")).toEqual({ kind: "value", value: 1200 });
    expect(readCustomValue(12.5, "number")).toEqual({ kind: "value", value: 12.5 });
    expect(readCustomValue(Infinity, "number")).toEqual({ kind: "invalid" });
  });

  it("reads a date as its day, and a link only when it is http(s)", () => {
    expect(readCustomValue("31/12/2024", "date")).toEqual({
      kind: "value",
      value: "2024-12-31",
    });
    expect(readCustomValue("31/02/2024", "date")).toEqual({ kind: "invalid" });
    expect(readCustomValue("https://example.org/a", "link")).toEqual({
      kind: "value",
      value: "https://example.org/a",
    });
    expect(readCustomValue("javascript:alert(1)", "link")).toEqual({
      kind: "invalid",
    });
  });

  it("treats blanks as empty and long values as too long", () => {
    expect(readCustomValue(null, "text")).toEqual({ kind: "empty" });
    expect(readCustomValue("  ", "text")).toEqual({ kind: "empty" });
    expect(readCustomValue("x".repeat(501), "text")).toEqual({
      kind: "tooLong",
      max: 500,
    });
    expect(readCustomValue("x".repeat(500), "text")).toMatchObject({ kind: "value" });
    expect(readCustomValue("x".repeat(2049), "link")).toEqual({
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
