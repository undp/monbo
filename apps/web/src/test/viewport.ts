import { act } from "@testing-library/react";
import { vi } from "vitest";

/**
 * jsdom has no matchMedia: this stubs one that answers the min-width and max-width
 * queries MUI's breakpoints make. Returns `setWidth`, which resizes and notifies the
 * subscribed `useMediaQuery` hooks. With `touch`, it also answers the touch screen
 * query (no hover, coarse pointer). Undo it with `vi.unstubAllGlobals()`.
 */
export const stubViewportWidth = (initial: number, { touch = false } = {}) => {
  const listeners = new Set<() => void>();
  let width = initial;
  vi.stubGlobal("matchMedia", (query: string) => {
    const bound = (name: string) => Number(new RegExp(`${name}:\\s*([\\d.]+)px`).exec(query)?.[1]);
    const max = bound("max-width");
    const min = bound("min-width");
    const isTouchQuery = query.includes("hover: none") && query.includes("pointer: coarse");
    return {
      get matches() {
        if (isTouchQuery) return touch;
        return (Number.isNaN(max) || width <= max) && (Number.isNaN(min) || width >= min);
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    };
  });
  return (next: number) => {
    width = next;
    act(() => listeners.forEach((listener) => listener()));
  };
};
