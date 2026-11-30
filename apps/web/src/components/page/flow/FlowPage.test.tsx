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
});
