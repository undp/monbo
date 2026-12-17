import { useCallback, useState } from "react";
import { Coordinates } from "@/interfaces/Map";

export type MyLocation = { center: Coordinates; accuracy: number };

export type MyLocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "found"; location: MyLocation }
  | { status: "failed"; reason: "denied" | "unavailable" };

const OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  // A press means "where am I now"
  maximumAge: 0,
};

/**
 * The user's position, asked for once per press. It only lives in this state: it
 * is never part of the farm.
 */
export const useMyLocation = () => {
  const [state, setState] = useState<MyLocationState>({ status: "idle" });

  const locate = useCallback((onFound: (location: MyLocation) => void) => {
    setState({ status: "locating" });
    if (!navigator.geolocation) {
      setState({ status: "failed", reason: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const location = {
          center: { lat: coords.latitude, lng: coords.longitude },
          accuracy: coords.accuracy,
        };
        setState({ status: "found", location });
        onFound(location);
      },
      (error) =>
        setState({
          status: "failed",
          reason:
            error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
        }),
      OPTIONS
    );
  }, []);

  return { state, locate };
};
