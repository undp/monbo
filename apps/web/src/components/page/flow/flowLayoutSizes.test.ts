import { describe, expect, it } from "vitest";
import {
  APP_HEADER_HEIGHT,
  RESULTS_SECTION_HEIGHT,
  STEP_FOOTER_HEIGHT,
} from "./flowLayoutSizes";

describe("flowLayoutSizes", () => {
  it("ends the results section above the step footer", () => {
    expect(RESULTS_SECTION_HEIGHT).toContain(`${APP_HEADER_HEIGHT}px`);
    expect(RESULTS_SECTION_HEIGHT).toContain(`${STEP_FOOTER_HEIGHT}px`);
    expect(RESULTS_SECTION_HEIGHT).not.toContain("88px");
  });
});
