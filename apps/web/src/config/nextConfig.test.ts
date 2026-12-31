import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

describe("next.config", () => {
  it("keeps optimistic routing off: the unprefixed default locale makes one-segment Spanish paths ambiguous with /[locale]", () => {
    expect(nextConfig.experimental?.optimisticRouting).toBe(false);
  });

  describe("security headers", () => {
    async function headersOf(): Promise<Record<string, string>> {
      const entries = await nextConfig.headers!();
      const entry = entries.find((e) => e.source === "/:path*");
      expect(entry).toBeDefined();
      return Object.fromEntries(entry!.headers.map((h) => [h.key, h.value]));
    }

    it("denies framing with X-Frame-Options", async () => {
      expect((await headersOf())["X-Frame-Options"]).toBe("DENY");
    });

    it("enforces only frame-ancestors, and keeps it out of the report-only policy", async () => {
      const headers = await headersOf();
      expect(headers["Content-Security-Policy"]).toBe("frame-ancestors 'self'");
      expect(headers["Content-Security-Policy-Report-Only"]).not.toContain(
        "frame-ancestors",
      );
    });

    it("sends nosniff, HSTS and the referrer policy", async () => {
      const headers = await headersOf();
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000");
      expect(headers["Referrer-Policy"]).toBe(
        "strict-origin-when-cross-origin",
      );
    });

    it("reports a policy that closes plugins and defaults to self", async () => {
      const directives = (await headersOf())[
        "Content-Security-Policy-Report-Only"
      ].split("; ");
      expect(directives).toContain("object-src 'none'");
      expect(directives).toContain("default-src 'self'");
    });

    it("does not announce X-Powered-By", () => {
      expect(nextConfig.poweredByHeader).toBe(false);
    });
  });
});
