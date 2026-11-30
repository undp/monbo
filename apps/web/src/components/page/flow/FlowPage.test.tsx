import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlowPage } from "./FlowPage";

// The content box: the page's first child's first child
const contentBox = (container: HTMLElement) =>
  container.firstElementChild!.firstElementChild!;

describe("FlowPage", () => {
  it("caps its content at the stepper's width", () => {
    const { container } = render(<FlowPage>content</FlowPage>);

    expect(getComputedStyle(contentBox(container)).maxWidth).toBe("1180px");
  });

  it("spans the screen's width with `wide`", () => {
    const { container } = render(<FlowPage wide>content</FlowPage>);

    expect(getComputedStyle(contentBox(container)).maxWidth).toBe("none");
  });

  it("pads its bottom by the step footer's height,", () => {
    render(<FlowPage>content</FlowPage>);

    const css = Array.from(document.querySelectorAll("style"))
      .map((style) => style.textContent ?? "")
      .join("");
    expect(css).toContain("padding-bottom:calc(var(--monbo-step-footer-height, 0px) + 12px)");
    expect(css).toContain("padding-bottom:calc(var(--monbo-step-footer-height, 0px) + 24px)");
  });
});
