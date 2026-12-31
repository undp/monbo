// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { replaceSearchParam } from "./searchParams";

describe("replaceSearchParam", () => {
  afterEach(() => vi.restoreAllMocks());

  const spy = () => vi.spyOn(window.history, "replaceState").mockImplementation(() => {});

  it("sets a key and keeps the others", () => {
    const replaceState = spy();
    replaceSearchParam("/territorial-analysis", new URLSearchParams({ view: "map" }), "search", "Ana");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/territorial-analysis?view=map&search=Ana");
  });

  it.each([["" as string | null], [null]])("deletes the key for %j", (value) => {
    const replaceState = spy();
    replaceSearchParam(
      "/territorial-analysis",
      new URLSearchParams({ view: "map", search: "Ana" }),
      "search",
      value
    );
    expect(replaceState).toHaveBeenCalledWith(null, "", "/territorial-analysis?view=map");
  });

  it("writes the pathname alone when no param remains", () => {
    const replaceState = spy();
    replaceSearchParam("/territorial-analysis", new URLSearchParams({ search: "Ana" }), "search", null);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/territorial-analysis");
  });
});
