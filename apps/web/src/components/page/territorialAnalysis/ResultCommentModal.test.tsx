import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { makeCategory, makeFarm } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { ResultCommentModal } from "./ResultCommentModal";

const farm = makeFarm({ id: "CO-0002", producer: "Finca La Esperanza" });
const categoryResults = [
  { category: makeCategory(), resultClass: "flagged" as const, layers: [] },
  {
    category: makeCategory({ id: "protected", name: { es: "Áreas protegidas", en: "Protected areas" } }),
    resultClass: "unknown" as const,
    layers: [],
  },
];
const COMMENT = "Renovación del cafetal en 2022.";

const renderModal = async (
  initial = "",
  open = true,
  modalFarm = farm,
  locale: "es" | "en" = "es"
) => {
  const i18n = await createTestI18n(locale);
  const handlers = { onSave: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };
  const element = (isOpen: boolean) => (
    <I18nextProvider i18n={i18n}>
      <ResultCommentModal
        open={isOpen}
        farm={modalFarm}
        initial={initial}
        categoryResults={categoryResults}
        {...handlers}
      />
    </I18nextProvider>
  );
  const view = render(element(open));
  return { ...handlers, view, element };
};

const field = () => screen.getByRole("textbox", { name: "Justificación" }) as HTMLTextAreaElement;

describe("ResultCommentModal", () => {
  it("shows an id and a producer with markup characters as they are", async () => {
    await renderModal("", true, makeFarm({ id: "A&B", producer: "D'Ávila & Hijos" }));

    expect(screen.getByText("Justificación · Polígono A&B")).toBeTruthy();
    expect(screen.getByText(/D'Ávila & Hijos/)).toBeTruthy();
  });

  it("names the polygon and its producer and reads its result in each category", async () => {
    await renderModal();

    expect(screen.getByText("Justificación · Polígono CO-0002")).toBeTruthy();
    expect(screen.getByText(/Finca La Esperanza/)).toBeTruthy();
    expect(screen.getByText("Deforestación: Con deforestación")).toBeTruthy();
    expect(screen.getByText("Áreas protegidas: Sin dato")).toBeTruthy();
  });

  it("titles the modal without \"n°\" in English", async () => {
    await renderModal("", true, farm, "en");

    expect(screen.getByText("Justification · Polygon CO-0002")).toBeTruthy();
  });

  it("counts the characters and caps the field at 500", async () => {
    await renderModal(COMMENT);

    expect(field().value).toBe(COMMENT);
    expect(screen.getByText("31 / 500")).toBeTruthy();
    expect(field().getAttribute("maxlength")).toBe("500");
  });

  it("saves what was typed", async () => {
    const { onSave, onClose } = await renderModal();

    fireEvent.change(field(), { target: { value: COMMENT } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSave).toHaveBeenCalledWith(COMMENT);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers to delete only a comment that exists", async () => {
    const without = await renderModal("");
    expect(screen.queryByRole("button", { name: "Eliminar justificación" })).toBeNull();
    without.view.unmount();

    const { onDelete } = await renderModal(COMMENT);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar justificación" }));

    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("cancels without saving or deleting", async () => {
    const { onSave, onDelete, onClose } = await renderModal(COMMENT);

    fireEvent.change(field(), { target: { value: "Otra cosa" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("starts again from the stored comment when reopened after an unsaved edit", async () => {
    const { view, element } = await renderModal(COMMENT);
    fireEvent.change(field(), { target: { value: "Sin guardar" } });

    view.rerender(element(false));
    view.rerender(element(true));

    expect(field().value).toBe(COMMENT);
  });
});
