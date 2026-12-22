import { act } from "@testing-library/react";
import { vi } from "vitest";

/**
 * jsdom has no matchMedia: this stubs one that answers the min-width and max-width
 * queries MUI's breakpoints make. Returns `setWidth`, which resizes and notifies the
 * subscribed `useMediaQuery` hooks. Undo it with `vi.unstubAllGlobals()`.
 */
export const stubViewportWidth = (initial: number) => {
  const listeners = new Set<() => void>();
  let width = initial;
  vi.stubGlobal("matchMedia", (query: string) => {
    const bound = (name: string) => Number(new RegExp(`${name}:\\s*([\\d.]+)px`).exec(query)?.[1]);
    const max = bound("max-width");
    const min = bound("min-width");
    return {
      get matches() {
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
