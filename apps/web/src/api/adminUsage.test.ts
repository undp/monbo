import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiError } from "./adminLayers";
import { downloadAdminUsageEvents, getAdminUsage } from "./adminUsage";

const stubFetch = (response: Response) => {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getAdminUsage", () => {
  it("asks for every country when none is given", async () => {
    const fetchMock = stubFetch(Response.json({ totals: {} }));

    await getAdminUsage("t", "2026-11-01", "2026-11-30");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/admin/usage?from=2026-11-01&to=2026-11-30");
    expect(init.headers).toMatchObject({ Authorization: "Bearer t" });
  });

  it("adds the country when given", async () => {
    const fetchMock = stubFetch(Response.json({ totals: {} }));

    await getAdminUsage("t", "2026-11-01", "2026-11-30", "PE");

    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://api.test/admin/usage?from=2026-11-01&to=2026-11-30&country=PE"
    );
  });
});

describe("downloadAdminUsageEvents", () => {
  it("requests the events of the range and country and returns the file", async () => {
    const fetchMock = stubFetch(new Response("a,b\n1,2\n"));

    const blob = await downloadAdminUsageEvents("t", "2026-11-01", "2026-11-30", "CR");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "http://api.test/admin/usage/events?from=2026-11-01&to=2026-11-30&country=CR"
    );
    expect(init.headers).toMatchObject({ Authorization: "Bearer t" });
    expect(blob).toBeInstanceOf(Blob);
    expect(await blob.text()).toBe("a,b\n1,2\n");
  });

  it("omits the country for every country", async () => {
    const fetchMock = stubFetch(new Response(""));

    await downloadAdminUsageEvents("t", "2026-11-01", "2026-11-30", null);

    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://api.test/admin/usage/events?from=2026-11-01&to=2026-11-30"
    );
  });

  it("rejects with the API's status", async () => {
    stubFetch(Response.json({ detail: "off" }, { status: 503 }));

    const rejection = downloadAdminUsageEvents("t", "2026-11-01", "2026-11-30", null);

    await expect(rejection).rejects.toBeInstanceOf(AdminApiError);
    await expect(rejection).rejects.toMatchObject({ status: 503 });
  });
});
