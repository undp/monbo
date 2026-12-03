import { constants, inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readPublicFile } from "@/test/files";

// The sample reports the start page opens (public/files/examples/README.md). A
// reader of the sample has no local API, so each farm sheet's GeoJSON link must
// reach production's. Its URL is SAMPLE_REPORTS_API_URL: in CI, the repository
// variable of the same name.

const PRODUCTION_API_URL = (process.env.SAMPLE_REPORTS_API_URL ?? "").replace(/\/$/, "");

const SAMPLE_REPORTS = {
  es: "files/examples/es/ejemplo-reporte.pdf",
  en: "files/examples/en/example-report.pdf",
};

const SAMPLE_FARM_IDS = ["E1-001", "E1-002", "E1-003", "E1-004", "E1-005"];

const latin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

// PDF literal strings escape `(`, `)` and `\` with a backslash.
const unescapePdfString = (value: string) => value.replace(/\\(.)/g, "$1");

/** The PDF's raw objects and every compressed stream it holds, inflated. */
const pdfSources = (bytes: Uint8Array) => {
  const raw = latin1(bytes);
  const inflated: string[] = [];
  for (const [, stream] of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try {
      // `\r?\n` before `endstream` can eat the stream's last byte: sync flush
      // inflates it anyway instead of failing on the truncated end.
      const data = inflateSync(Buffer.from(stream, "latin1"), {
        finishFlush: constants.Z_SYNC_FLUSH,
      });
      inflated.push(latin1(data));
    } catch {
      // Not a FlateDecode stream (JPEG images): it holds no links.
    }
  }
  const flateStreams = raw.match(/\/FlateDecode/g)?.length ?? 0;
  return { sources: [raw, ...inflated], inflated: inflated.length, flateStreams };
};

const linkTargets = (sources: string[]) =>
  sources.flatMap((source) =>
    [...source.matchAll(/\/URI\s*\(((?:\\.|[^\\)])*)\)/g)].map(([, uri]) =>
      unescapePdfString(uri)
    )
  );

// A PDF string: a literal "(…)" or hex "<…>", either one UTF-16BE when it starts
// with the FEFF byte-order mark (react-pdf writes non-ASCII text that way).
const decodePdfString = (token: string) => {
  const bytes = token.startsWith("(")
    ? Buffer.from(unescapePdfString(token.slice(1, -1)), "latin1")
    : Buffer.from(token.slice(1, -1).replace(/\s/g, ""), "hex");
  if (bytes[0] === 0xfe && bytes[1] === 0xff)
    return Buffer.from(bytes.subarray(2)).swap16().toString("utf16le");
  return bytes.toString("latin1");
};

/** The trailer's /Info dictionary, each value decoded (indirect references followed). */
const pdfProperties = (raw: string): Record<string, string> => {
  const objectBody = (id: string) =>
    raw.match(new RegExp(`(?:^|\\s)${id} 0 obj\\s*([\\s\\S]*?)\\s*endobj`))?.[1] ?? "";
  const infoId = raw.match(/\/Info\s+(\d+)\s+0\s+R/)?.[1];
  const properties: Record<string, string> = {};
  if (!infoId) return properties;
  const value = /\/(\w+)\s*(\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|(\d+)\s+0\s+R)/g;
  for (const [, key, token, reference] of objectBody(infoId).matchAll(value)) {
    properties[key] = decodePdfString(reference ? objectBody(reference) : token);
  }
  return properties;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REGENERATE_HINT =
  "Regenerate the sample with the current report: apps/web/public/files/examples/README.md";

it.runIf(process.env.CI)("has SAMPLE_REPORTS_API_URL in CI", () => {
  expect(
    PRODUCTION_API_URL,
    "Set the repository variable SAMPLE_REPORTS_API_URL to production's API URL"
  ).not.toBe("");
});

describe.each(Object.entries(SAMPLE_REPORTS))("sample report (%s)", (_, path) => {
  const { sources, inflated, flateStreams } = pdfSources(readPublicFile(path));
  const uris = linkTargets(sources);
  const geojsonLinks = uris.filter((uri) => uri.includes("/download-geojson"));

  it("names its analysis run and Monbo version in its properties", () => {
    const properties = pdfProperties(sources[0]);
    expect(properties.Keywords ?? "", REGENERATE_HINT).toMatch(UUID);
    expect(properties.Subject ?? "", REGENERATE_HINT).toContain(properties.Keywords);
    expect(properties.Producer ?? "", REGENERATE_HINT).toMatch(/^Monbo \d+\.\d+\.\d+/);
  });

  it("reads every compressed stream, so no link hides in one", () => {
    expect(flateStreams).toBeGreaterThan(0);
    expect(inflated).toBe(flateStreams);
  });

  it("links every GeoJSON to one https API", () => {
    expect(geojsonLinks).toHaveLength(SAMPLE_FARM_IDS.length);
    const origins = new Set(geojsonLinks.map((link) => new URL(link).origin));
    expect(origins.size).toBe(1);
    expect([...origins][0]).toMatch(/^https:\/\//);
  });

  it.skipIf(!PRODUCTION_API_URL)("links every GeoJSON to SAMPLE_REPORTS_API_URL", () => {
    for (const link of geojsonLinks) {
      expect(link.startsWith(`${PRODUCTION_API_URL}/download-geojson?content=`)).toBe(true);
    }
  });

  it("has no link to a local API", () => {
    for (const uri of uris) {
      expect(uri).not.toMatch(/localhost|127\.0\.0\.1/);
    }
  });

  it("carries one sample farm per link", () => {
    const ids = geojsonLinks.map((link) => {
      const content = new URL(link).searchParams.get("content");
      const geojson = JSON.parse(content ?? "null");
      expect(geojson.type).toBe("FeatureCollection");
      expect(geojson.features).toHaveLength(1);
      return geojson.features[0].properties.id;
    });
    expect(ids.sort()).toEqual(SAMPLE_FARM_IDS);
  });
});
