import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FlowResultCard } from "./FlowResultCard";

describe("FlowResultCard", () => {
  it("makes the title a button that opens, and nothing else", () => {
    const onOpen = vi.fn();
    render(
      <FlowResultCard title="E1-001" subtitle="Ana" onOpen={onOpen}>
        <span>Listo</span>
      </FlowResultCard>
    );

    fireEvent.click(screen.getByText("Listo"));
    fireEvent.click(screen.getByText("Ana"));
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "E1-001" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("shows the title as plain text without onOpen", () => {
    render(<FlowResultCard title="E1-001" subtitle="Ana" />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("E1-001")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
  });

  it("puts the actions beside the title, never inside it, and they do not open", () => {
    const onOpen = vi.fn();
    render(
      <FlowResultCard
        title="E1-001"
        onOpen={onOpen}
        actions={<button type="button">Quitar</button>}
      />
    );

    const remove = screen.getByRole("button", { name: "Quitar" });
    expect(screen.getByRole("button", { name: "E1-001" }).contains(remove)).toBe(false);
    fireEvent.click(remove);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("merges the sx after the card's own style", () => {
    const { container } = render(
      <FlowResultCard title="E1-001" sx={{ backgroundColor: "rgb(253, 236, 235)" }} />
    );

    expect(
      getComputedStyle(container.firstElementChild as HTMLElement).backgroundColor
    ).toBe("rgb(253, 236, 235)");
  });
});
