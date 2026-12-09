import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("public/files", () => {
  it("serves no upload template: they are generated in the browser", () => {
    const served = readdirSync(path.join(process.cwd(), "public", "files"));
    expect(served.filter((name) => name.startsWith("m1-upload-file-template"))).toEqual([]);
  });

  it.each(["es", "en"])(
    "serves no generated upload example in examples/%s: they are generated in the browser",
    (locale) => {
      const served = readdirSync(path.join(process.cwd(), "public", "files", "examples", locale));
      expect(served.filter((name) => /\.(xlsx|geojson)$/.test(name))).toEqual([]);
    }
  );
});
