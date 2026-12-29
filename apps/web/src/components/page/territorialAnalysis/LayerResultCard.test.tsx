import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { makeCategory, makeFrontierCategory, makeMap, makePolygonFarm } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { categoryRule, groupLayersByCategory } from "@/utils/layerResults";
import { LayerResultCard } from "./LayerResultCard";

const deforestation = makeCategory({ thresholdPercentage: 2 });
const frontier = makeFrontierCategory();
const gfw = makeMap({ id: 1, alias: "GFW" });
const upra = makeMap({ id: 5, alias: "UPRA", categoryId: frontier.id });
const categories = [deforestation, frontier];
const farm = makePolygonFarm({ id: "E1-001", producer: "Ana Gómez" });
const values: Record<number, number | null> = { 1: 0.05, 5: null };

const renderCard = async (onEditComment = vi.fn(), comment?: string) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <LayerResultCard
        farm={farm}
        groups={groupLayersByCategory([gfw, upra], categories)}
        readLayer={(id) => {
          const layer = id === 1 ? gfw : upra;
          const category = id === 1 ? deforestation : frontier;
          return { category, rule: categoryRule(category), layer };
        }}
        valueOf={(_, id) => values[id]}
        comment={comment}
        onEditComment={onEditComment}
      />
    </I18nextProvider>
  );
  return onEditComment;
};

describe("LayerResultCard", () => {
  it("shows the farm, each category and each layer's own result", async () => {
    await renderCard();

    expect(screen.getByText("E1-001")).toBeTruthy();
    expect(screen.getByText("Ana Gómez")).toBeTruthy();
    expect(screen.getByText("Deforestación")).toBeTruthy();
    expect(screen.getByText("Frontera agrícola")).toBeTruthy();
    expect(screen.getByText("GFW")).toBeTruthy();
    expect(screen.getByText("5% del área · Con deforestación")).toBeTruthy();
    expect(screen.getByText("UPRA")).toBeTruthy();
    expect(screen.getByText("Sin dato")).toBeTruthy();
  });

  it("names the justification on a card without one", async () => {
    const onEditComment = await renderCard();

    const button = screen.getByRole("button", {
      name: "Agregar justificación al polígono E1-001",
    });
    expect(button.textContent).toBe("Agregar justificación");

    fireEvent.click(button);

    expect(onEditComment).toHaveBeenCalledOnce();
  });

  it("shows the justification's text and an edit button on a card", async () => {
    const onEditComment = await renderCard(vi.fn(), "Cultivo previo a 2020");

    expect(screen.getByText("Justificación")).toBeTruthy();
    expect(screen.getByText("Cultivo previo a 2020")).toBeTruthy();
    const button = screen.getByRole("button", {
      name: "Editar justificación del polígono E1-001",
    });
    expect(button.textContent).toBe("Editar");

    fireEvent.click(button);

    expect(onEditComment).toHaveBeenCalledOnce();
  });

  it("opens the justification through its callback", async () => {
    const onEditComment = await renderCard();

    fireEvent.click(
      screen.getByRole("button", { name: "Agregar justificación al polígono E1-001" })
    );

    expect(onEditComment).toHaveBeenCalledOnce();
    expect(within(document.body).queryByRole("dialog")).toBeNull();
  });
});
