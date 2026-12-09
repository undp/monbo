import { describe, expect, it } from "vitest";
import { formatFieldValue, isHttpUrl } from "./fieldValues";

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
