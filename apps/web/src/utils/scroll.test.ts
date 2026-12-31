// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { revealElement } from "./scroll";

describe("revealElement", () => {
  const element = () => {
    const target = document.createElement("div");
    target.scrollIntoView = vi.fn();
    return target;
  };

  afterEach(() => vi.unstubAllGlobals());

  it("scrolls smoothly when the browser can't tell what motion the user wants", () => {
    vi.stubGlobal("matchMedia", undefined);
    const target = element();

    revealElement(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  it("jumps without animation when the user asks for reduced motion", () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    vi.stubGlobal("matchMedia", matchMedia);
    const target = element();

    revealElement(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
  });
});
