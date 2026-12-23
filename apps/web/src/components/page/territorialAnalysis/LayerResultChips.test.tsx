import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { makeCategory } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { LayerResultChips, layerResultGroups } from "./LayerResultChips";

const farmsByResult = (unknown: number) => ({
  ok: [1, 2, 3],
  flagged: [1],
  unknown: Array.from({ length: unknown }, (_, index) => index),
});

describe("layerResultGroups", () => {
  it("names the groups with the category's labels and counts their farms", async () => {
    const i18n = await createTestI18n("es");

    expect(
      layerResultGroups(makeCategory(), farmsByResult(2), i18n.t, "es")
    ).toEqual([
      { id: "flagged", label: "Con deforestación", count: 1 },
      { id: "ok", label: "Libre de deforestación", count: 3 },
      { id: "unknown", label: "Sin dato", count: 2 },
    ]);
  });

  it("leaves out no data when it has no farms", async () => {
    const i18n = await createTestI18n("es");

    expect(
      layerResultGroups(makeCategory(), farmsByResult(0), i18n.t, "es").map(({ id }) => id)
    ).toEqual(["flagged", "ok"]);
  });
});

describe("LayerResultChips", () => {
  const renderChips = async (
    value: "flagged" | "ok" | "unknown",
    onChange = vi.fn()
  ) => {
    const i18n = await createTestI18n("es");
    const groups = layerResultGroups(makeCategory(), farmsByResult(0), i18n.t, "es");
    render(
      <I18nextProvider i18n={i18n}>
        <LayerResultChips
          groups={groups}
          value={value}
          onChange={onChange}
        />
      </I18nextProvider>
    );
    return onChange;
  };

  it("shows one chip per group and presses the chosen one", async () => {
    await renderChips("flagged");

    const chips = screen.getAllByRole("button");
    expect(chips.map((chip) => chip.getAttribute("aria-label"))).toEqual([
      "Con deforestación (1)",
      "Libre de deforestación (3)",
    ]);
    expect(chips.map((chip) => chip.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("reports the clicked chip's id", async () => {
    const onChange = await renderChips("flagged");

    fireEvent.click(screen.getByRole("button", { name: "Libre de deforestación (3)" }));
    fireEvent.click(screen.getByRole("button", { name: "Con deforestación (1)" }));

    expect(onChange.mock.calls).toEqual([["ok"], ["flagged"]]);
  });
});
