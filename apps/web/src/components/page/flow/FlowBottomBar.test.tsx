import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlowBottomBar } from "./FlowBottomBar";
import {
  APP_HEADER_HEIGHT,
  NEXT_STAGE_BAR_HEIGHT,
  RESULTS_SECTION_HEIGHT,
} from "./flowLayoutSizes";

const bar = (props: { tone?: "default" | "nextStage"; label?: string } = {}) =>
  render(
    <FlowBottomBar {...props} action={<button>Go</button>}>
      left
    </FlowBottomBar>
  );

describe("FlowBottomBar", () => {
  it("stays a plain white sticky bar without a tone or a label", () => {
    const { container } = bar();
    const root = container.firstElementChild as HTMLElement;

    expect(screen.queryByRole("region")).toBeNull();
    const style = getComputedStyle(root);
    expect(style.position).toBe("sticky");
    expect(style.bottom).toBe("0px");
    expect(style.minHeight).toBe("72px");
  });

  it("is a named region when it has a label", () => {
    bar({ label: "Acciones" });

    const region = screen.getByRole("region", { name: "Acciones" });
    expect(region.textContent).toContain("left");
    expect(region.textContent).toContain("Go");
  });

  it("is as tall as the next-stage bar in its tone", () => {
    const { container } = bar({ tone: "nextStage" });

    expect(getComputedStyle(container.firstElementChild as HTMLElement).minHeight).toBe(
      `${NEXT_STAGE_BAR_HEIGHT}px`
    );
  });

  it("sizes the results sections with the app header and the next-stage bar", () => {
    expect(RESULTS_SECTION_HEIGHT).toContain(`${APP_HEADER_HEIGHT}px`);
    expect(RESULTS_SECTION_HEIGHT).toContain(`${NEXT_STAGE_BAR_HEIGHT}px`);
  });
});
