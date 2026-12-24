import { describe, expect, it, vi } from "vitest";
import { ParseFarmsRequestError } from "@/api/farms";
import type { UploadReport } from "@/interfaces/UploadReport";
import { createTestI18n } from "@/test/i18n";
import { parseFailureNotice } from "./parseFailureNotice";

const report = (id: string, builtin: boolean, name: string): UploadReport => ({
  id,
  builtin,
  name: { es: name, en: name },
  description: { es: "", en: "" },
  fields: [],
});

const ORGANIC = report("organico", false, "Orgánico");
const EUDR = report("eudr", true, "EUDR");

const refusal = (code: string) =>
  new ParseFarmsRequestError({
    code,
    message: "English fallback",
    params: { report: "organico", country: "CO" },
  } as never);

const notice = async (
  error: unknown,
  chosenReport: UploadReport | null,
  refreshUploadReports: () => Promise<UploadReport[] | null>,
) => {
  const { t } = await createTestI18n("es");
  return parseFailureNotice({
    error,
    t,
    language: "es",
    chosenReport,
    refreshUploadReports,
  });
};

const SLUG_TEXT = "«organico» ya no está disponible en CO";

describe("parseFailureNotice", () => {
  it("names both reports when the chosen one was retired", async () => {
    const refresh = vi.fn().mockResolvedValue([ORGANIC, EUDR]);

    const message = await notice(refusal("unknown_report"), ORGANIC, refresh);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(message).toContain("«Orgánico»");
    expect(message).toContain("«EUDR»");
    expect(message).not.toContain("undefined");
  });

  it.each([
    ["the refetch fails or is superseded (null)", null],
    ["the new list has no built-in report", [ORGANIC]],
  ])("gives the refusal's text when %s", async (_name, reports) => {
    const refresh = vi.fn().mockResolvedValue(reports);

    const message = await notice(refusal("unknown_report"), ORGANIC, refresh);

    expect(message).toContain(SLUG_TEXT);
    expect(message).not.toContain("undefined");
    expect(message).not.toMatch(/recarga/i);
  });

  it("does not ask for the reports without a chosen report", async () => {
    const refresh = vi.fn().mockResolvedValue([ORGANIC, EUDR]);

    const message = await notice(refusal("unknown_report"), null, refresh);

    expect(refresh).not.toHaveBeenCalled();
    expect(message).toContain(SLUG_TEXT);
  });

  it("does not ask for the reports on another refusal", async () => {
    const refresh = vi.fn().mockResolvedValue([ORGANIC, EUDR]);

    const message = await notice(refusal("open_ring"), ORGANIC, refresh);

    expect(refresh).not.toHaveBeenCalled();
    expect(message).not.toContain("ya no está disponible");
  });

  it("does not ask for the reports on a plain error", async () => {
    const refresh = vi.fn().mockResolvedValue([ORGANIC, EUDR]);

    const message = await notice(new Error("boom"), ORGANIC, refresh);

    expect(refresh).not.toHaveBeenCalled();
    expect(message).toContain("No se pudieron procesar los datos");
  });
});
