import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMyLocation } from "./useMyLocation";

type Success = (position: { coords: GeolocationCoordinates }) => void;
type Failure = (error: { code: number; PERMISSION_DENIED: number }) => void;

const getCurrentPosition = vi.fn();
const answer = (coords: Partial<GeolocationCoordinates>) =>
  act(() => (getCurrentPosition.mock.lastCall![0] as Success)({
    coords: coords as GeolocationCoordinates,
  }));
const fail = (code: number) =>
  act(() => (getCurrentPosition.mock.lastCall![1] as Failure)({
    code,
    PERMISSION_DENIED: 1,
  }));

describe("useMyLocation", () => {
  beforeEach(() => {
    getCurrentPosition.mockReset();
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("asks for nothing on mount", () => {
    const { result } = renderHook(() => useMyLocation());
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: "idle" });
  });

  it("asks once, with a fresh high accuracy fix, and reports the answer", () => {
    const onFound = vi.fn();
    const { result } = renderHook(() => useMyLocation());

    act(() => result.current.locate(onFound));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.lastCall![2]).toEqual({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
    expect(result.current.state).toEqual({ status: "locating" });

    answer({ latitude: -33.1, longitude: -70.2, accuracy: 11.2 });
    const location = { center: { lat: -33.1, lng: -70.2 }, accuracy: 11.2 };
    expect(result.current.state).toEqual({ status: "found", location });
    expect(onFound).toHaveBeenCalledWith(location);
  });

  it("reads code 1 as denied", () => {
    const onFound = vi.fn();
    const { result } = renderHook(() => useMyLocation());
    act(() => result.current.locate(onFound));
    fail(1);
    expect(result.current.state).toEqual({ status: "failed", reason: "denied" });
    expect(onFound).not.toHaveBeenCalled();
  });

  it.each([2, 3])("reads code %i as unavailable", (code) => {
    const onFound = vi.fn();
    const { result } = renderHook(() => useMyLocation());
    act(() => result.current.locate(onFound));
    fail(code);
    expect(result.current.state).toEqual({
      status: "failed",
      reason: "unavailable",
    });
    expect(onFound).not.toHaveBeenCalled();
  });

  it("is unavailable in a browser without geolocation", () => {
    vi.stubGlobal("navigator", {});
    const onFound = vi.fn();
    const { result } = renderHook(() => useMyLocation());
    act(() => result.current.locate(onFound));
    expect(result.current.state).toEqual({
      status: "failed",
      reason: "unavailable",
    });
    expect(onFound).not.toHaveBeenCalled();
  });

  it("goes back to locating on a new press, forgetting the last answer", () => {
    const { result } = renderHook(() => useMyLocation());
    act(() => result.current.locate(vi.fn()));
    answer({ latitude: 1, longitude: 2, accuracy: 5 });
    act(() => result.current.locate(vi.fn()));
    expect(result.current.state).toEqual({ status: "locating" });
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });
});
