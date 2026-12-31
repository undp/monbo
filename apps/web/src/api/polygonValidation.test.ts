import { afterEach, describe, expect, it, vi } from "vitest";
import { validatePolygons } from "./polygonValidation";
import { ValidatePolygonsRequestError } from "@/utils/validationRefusal";

const stubFetch = (response: Response) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

const validate = () => validatePolygons([], "CO");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("validatePolygons", () => {
  it("returns the validation", async () => {
    stubFetch(Response.json({ farmResults: [], inconsistencies: [] }));

    await expect(validate()).resolves.toEqual({ farmResults: [], inconsistencies: [] });
  });

  it("rejects with the coded refusal of a 400", async () => {
    const refusal = {
      code: "too_many_overlaps",
      message: "More than 10 pairs of farms to compare",
      params: { max: 10 },
    };
    stubFetch(Response.json({ detail: refusal }, { status: 400 }));

    const error = await validate().catch((caught) => caught);

    expect(error).toBeInstanceOf(ValidatePolygonsRequestError);
    expect(error.refusal).toEqual(refusal);
  });

  it("keeps the generic error for a detail that is not a refusal", async () => {
    stubFetch(Response.json({ detail: "Not a farm list" }, { status: 400 }));

    const error = await validate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ValidatePolygonsRequestError);
    expect(error.message).toBe("Error validating polygons");
  });

  it("keeps the generic error for a 422 validation detail", async () => {
    stubFetch(Response.json({ detail: [{ loc: ["body"], msg: "x" }] }, { status: 422 }));

    const error = await validate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ValidatePolygonsRequestError);
    expect(error.message).toBe("Error validating polygons");
  });

  it("keeps the generic error for a 500 with an HTML body", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 500 }));

    const error = await validate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ValidatePolygonsRequestError);
    expect(error.message).toBe("Error validating polygons");
  });
});
