import { useCallback, useRef, useState } from "react";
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

// The browser's timeout doesn't count the time its permission prompt is open, and some
// never answer when it is ignored: the button must come back anyway
const GIVE_UP_AFTER = 30_000;

/**
 * The user's position, asked for once per press. It only lives in this state: it
 * is never part of the farm.
 */
export const useMyLocation = () => {
  const [state, setState] = useState<MyLocationState>({ status: "idle" });
  // Only the last press counts: an earlier one may still be answered
  const lastPress = useRef(0);

  const locate = useCallback((onFound: (location: MyLocation) => void) => {
    setState({ status: "locating" });
    if (!navigator.geolocation) {
      setState({ status: "failed", reason: "unavailable" });
      return;
    }
    const press = ++lastPress.current;
    const giveUp = setTimeout(() => {
      if (press === lastPress.current)
        setState({ status: "failed", reason: "unavailable" });
    }, GIVE_UP_AFTER);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(giveUp);
        if (press !== lastPress.current) return;
        const location = {
          center: { lat: coords.latitude, lng: coords.longitude },
          accuracy: coords.accuracy,
        };
        setState({ status: "found", location });
        onFound(location);
      },
      (error) => {
        clearTimeout(giveUp);
        if (press !== lastPress.current) return;
        setState({
          status: "failed",
          reason:
            error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
        });
      },
      OPTIONS
    );
  }, []);

  return { state, locate };
};
