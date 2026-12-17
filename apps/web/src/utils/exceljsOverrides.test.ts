import { createRequire } from "node:module";
import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

type ZipEntry = AsyncIterable<Uint8Array> & {
  path: string;
  autodrain: () => void;
};
type Unzipper = {
  Parse: (options: {
    forceStream: boolean;
  }) => NodeJS.ReadWriteStream & AsyncIterable<ZipEntry>;
};

const requireFromExceljs = createRequire(
  createRequire(import.meta.url).resolve("exceljs"),
);

// package.json overrides `exceljs>unzipper` past the range exceljs declares. This
// makes the same calls as exceljs's streaming reader instead of running it: in
// exceljs 4.4.0 that reader fails at random with any unzipper version.
describe("the unzipper that exceljs loads", () => {
  it("is the patched version", () => {
    const { version } = requireFromExceljs("unzipper/package.json");
    const [major, minor, patch] = version.split(".").map(Number);
    expect(major * 1e6 + minor * 1e3 + patch).toBeGreaterThanOrEqual(12_005);
  });

  it("streams the entries of a workbook", async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("Farms").addRow(["farm-1", 2.5]);
    const file = Buffer.from(await workbook.xlsx.writeBuffer());

    const { Parse } = requireFromExceljs("unzipper") as Unzipper;
    const paths: string[] = [];
    let sheet = "";
    for await (const entry of Readable.from([file]).pipe(
      Parse({ forceStream: true }),
    )) {
      paths.push(entry.path);
      if (entry.path === "xl/worksheets/sheet1.xml") {
        for await (const chunk of entry) sheet += Buffer.from(chunk).toString();
      }
      entry.autodrain();
    }

    expect(paths).toEqual(
      expect.arrayContaining(["xl/workbook.xml", "xl/worksheets/sheet1.xml"]),
    );
    expect(sheet).toContain("<v>2.5</v>");
  });
});
