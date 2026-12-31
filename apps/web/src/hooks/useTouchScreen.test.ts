// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { stubViewportWidth } from "@/test/viewport";
import { useTouchScreen } from "./useTouchScreen";

describe("useTouchScreen", () => {
  it("is true when the screen has no hover and a coarse pointer", () => {
    stubViewportWidth(375, { touch: true });
    expect(renderHook(useTouchScreen).result.current).toBe(true);
  });

  it("is false on a screen with a mouse, whatever its width", () => {
    stubViewportWidth(375);
    expect(renderHook(useTouchScreen).result.current).toBe(false);
  });
});
