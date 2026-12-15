import pLimit from "p-limit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MapLayerChangedError } from "@/api/layerAnalysis";
import { makeFarm, makeMap, makeMapResults, makePolygonFarm } from "@/test/factories";
import { fetchFarmImages, fetchLayerImages } from "./layerImages";

const farm = makeFarm({ id: "F01" });
const maps = [makeMap({ id: 1 }), makeMap({ id: 2 }), makeMap({ id: 3 })];
// No result on map 3: its image isn't needed.
const results = [
  makeMapResults(1, { F01: 0.1 }, 4),
  makeMapResults(2, { F01: 0 }),
  makeMapResults(3, { F01: null }),
];

const fetchMock = vi.fn<typeof fetch>();
const image = () => new Response(new Blob(["jpeg"]), { status: 200 });

const run = (signal?: AbortSignal) =>
  fetchFarmImages({
    country: "EC",
    farm,
    maps,
    results,
    includeSatelliteBackground: false,
    limit: pLimit(20),
    signal,
  });

const bodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

describe("fetchFarmImages", () => {
  it("fetches the farm's image for each map it has a result on", async () => {
    fetchMock.mockImplementation(async () => image());

    const images = await run();

    expect(images.map(({ mapId, farmId }) => [mapId, farmId])).toEqual([
      [1, "F01"],
      [2, "F01"],
    ]);
    expect(bodies()).toMatchObject([
      { country: "EC", mapId: 1, version: 4 },
      { country: "EC", mapId: 2, version: 1 },
    ]);
  });

  it("sends a point's analysed radius, and none for a polygon", async () => {
    fetchMock.mockImplementation(async () => image());
    const point = makeFarm({ id: "F01" });
    const polygon = makePolygonFarm({ id: "F01" });

    await fetchFarmImages({
      country: "EC",
      farm: point,
      maps,
      results,
      includeSatelliteBackground: false,
      limit: pLimit(20),
    });
    expect(bodies()).toHaveLength(2);
    for (const body of bodies()) expect(body.pointRadiusMeters).toBe(56.42);

    fetchMock.mockClear();
    await fetchFarmImages({
      country: "EC",
      farm: polygon,
      maps,
      results,
      includeSatelliteBackground: false,
      limit: pLimit(20),
    });
    expect(bodies()).toHaveLength(2);
    for (const body of bodies()) expect(body).not.toHaveProperty("pointRadiusMeters");
  });

  it("retries a request that failed transiently", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockImplementation(async () => image());

    const pending = run();
    await vi.runAllTimersAsync();
    const images = await pending;

    expect(images).toHaveLength(2);
    // Map 1 failed twice, then answered; map 2 answered at once.
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("gives up after two retries", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async () => new Response("down", { status: 502 }));

    const pending = run();
    const assertion = expect(pending).rejects.toThrow("HTTP 502");
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(6); // 3 attempts x 2 maps
  });

  it("doesn't retry a layer that changed", async () => {
    fetchMock.mockImplementation(async () => new Response("changed", { status: 409 }));

    await expect(run()).rejects.toBeInstanceOf(MapLayerChangedError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("doesn't retry other client errors", async () => {
    fetchMock.mockImplementation(async () => new Response("bad", { status: 422 }));

    await expect(run()).rejects.toThrow("HTTP 422");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("stops when the job is cancelled", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(run(controller.signal)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fetchFarmImages timeouts", () => {
  it("retries a request that hangs", async () => {
    vi.useFakeTimers();
    let calls = 0;
    fetchMock.mockImplementation((_input, init) => {
      calls++;
      // The first attempt never answers, until its timeout aborts it.
      if (calls === 1)
        return new Promise((_, reject) =>
          init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))
        );
      return Promise.resolve(image());
    });

    const pending = run();
    await vi.advanceTimersByTimeAsync(61_000);
    const images = await pending;

    expect(images).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("fetchLayerImages", () => {
  it("sends a point's analysed radius, and none for a polygon", async () => {
    fetchMock.mockImplementation(async () => image());
    const point = makeFarm({ id: "F01" });
    const polygon = makePolygonFarm({ id: "F02" });

    await fetchLayerImages(
      "EC",
      [maps[0]],
      [point, polygon],
      [makeMapResults(1, { F01: 0.1, F02: 0.2 })]
    );

    const [pointBody, polygonBody] = bodies();
    expect(pointBody.pointRadiusMeters).toBe(56.42);
    expect(polygonBody).not.toHaveProperty("pointRadiusMeters");
  });

  it("reports the images done out of the total, and works without a callback", async () => {
    fetchMock.mockImplementation(async () => image());
    const twoFarms = [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })];
    const twoLayers = [maps[0], maps[1]];
    const twoResults = [
      makeMapResults(1, { F01: 0.1, F02: 0.2 }),
      makeMapResults(2, { F01: 0, F02: 0 }),
    ];
    const onProgress = vi.fn();

    await fetchLayerImages("EC", twoLayers, twoFarms, twoResults, onProgress);

    expect(onProgress.mock.calls).toEqual([
      [0, 4],
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ]);
    await expect(
      fetchLayerImages("EC", twoLayers, twoFarms, twoResults)
    ).resolves.toHaveLength(4);
  });
});
