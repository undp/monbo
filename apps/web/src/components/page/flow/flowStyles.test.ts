import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/test/contrast";
import { FLOW_COLORS, STEPPER_ENTRANCE } from "./flowStyles";

const MIN_RATIO = 4.5;

const expectContrast = (
  token: "muted" | "ok" | "warn",
  backgrounds: (keyof typeof FLOW_COLORS)[]
) => {
  for (const background of backgrounds) {
    const ratio = contrastRatio(FLOW_COLORS[token], FLOW_COLORS[background]);
    expect(
      ratio,
      `${token} ${FLOW_COLORS[token]} on ${background} ${FLOW_COLORS[background]}`
    ).toBeGreaterThanOrEqual(MIN_RATIO);
  }
};

describe("FLOW_COLORS text contrast", () => {
  it("muted meets 4.5:1 on every background it is drawn on", () => {
    expectContrast("muted", ["white", "pageBackground", "blue50", "blue25", "mint"]);
  });

  it("ok meets 4.5:1 on its background and on white", () => {
    expectContrast("ok", ["okBackground", "white"]);
  });

  it("warn meets 4.5:1 on its background and on white", () => {
    expectContrast("warn", ["warnBackground", "white"]);
  });
});

describe("STEPPER_ENTRANCE", () => {
  it("ends every stage and bar within 400 ms", () => {
    const last = Math.max(...STEPPER_ENTRANCE.stageDelays, ...STEPPER_ENTRANCE.barDelays);
    expect(last + STEPPER_ENTRANCE.seconds).toBeLessThan(0.4);
  });
});
