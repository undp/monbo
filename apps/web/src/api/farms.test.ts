import { afterEach, describe, expect, it, vi } from "vitest";
import { generateFarmsData, ParseFarmsRequestError } from "./farms";

const stubFetch = (response: Response) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

const generate = (report: string | null = null) =>
  generateFarmsData(
    [{ id: "F01" }],
    "es",
    { country: "CO", module: "polygons-validation" },
    report
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generateFarmsData", () => {
  it("returns the parsed farms", async () => {
    stubFetch(Response.json([{ id: "F01" }]));

    await expect(generate()).resolves.toEqual([{ id: "F01" }]);
  });

  it("sends the report next to the locale, and none when it is null", async () => {
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => Response.json([]));
    vi.stubGlobal("fetch", fetchMock);

    await generate("organico");
    await generate(null);

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls[0]).toMatch(/\?locale=es&report=organico$/);
    expect(urls[1]).toMatch(/\?locale=es$/);
  });

  it("rejects with the coded refusal of a 400", async () => {
    const refusal = {
      code: "open_ring",
      message: "Farm F01: the polygon ring is not closed.",
      params: { farmId: "F01" },
    };
    stubFetch(Response.json({ detail: refusal }, { status: 400 }));

    const error = await generate().catch((caught) => caught);

    expect(error).toBeInstanceOf(ParseFarmsRequestError);
    expect(error.refusal).toEqual(refusal);
  });

  it("keeps the generic error for a detail that is not a refusal", async () => {
    stubFetch(Response.json({ detail: "Not a farm list" }, { status: 400 }));

    const error = await generate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ParseFarmsRequestError);
    expect(error.message).toBe("Error on parse farms");
  });

  it("keeps the generic error for a 422 validation detail", async () => {
    stubFetch(
      Response.json({ detail: [{ loc: ["body"], msg: "x" }] }, { status: 422 }),
    );

    const error = await generate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ParseFarmsRequestError);
    expect(error.message).toBe("Error on parse farms");
  });

  it("keeps the generic error for a 500 with an HTML body", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 500 }));

    const error = await generate().catch((caught) => caught);

    expect(error).not.toBeInstanceOf(ParseFarmsRequestError);
    expect(error.message).toBe("Error on parse farms");
  });
});
