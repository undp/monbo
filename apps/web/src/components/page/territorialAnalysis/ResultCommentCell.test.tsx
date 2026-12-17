import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { ResultCommentCell } from "./ResultCommentCell";

const renderCell = async (comment: string | undefined) => {
  const i18n = await createTestI18n("es");
  return render(
    <I18nextProvider i18n={i18n}>
      <ResultCommentCell farmId="A&B" comment={comment} onEdit={vi.fn()} />
    </I18nextProvider>
  );
};

describe("ResultCommentCell", () => {
  it("names the add button with the polygon id as written", async () => {
    await renderCell(undefined);

    expect(screen.getByRole("button", { name: "Agregar justificación al polígono A&B" })).toBeTruthy();
  });

  it("names the edit button with the polygon id as written", async () => {
    await renderCell("Nota");

    expect(screen.getByRole("button", { name: "Editar justificación del polígono A&B" })).toBeTruthy();
  });

  it.each([
    ["add", undefined],
    ["edit", "Nota"],
  ])("centres the %s button in its cell", async (_, comment) => {
    const { container } = await renderCell(comment);

    expect(getComputedStyle(container.firstElementChild as Element).justifyContent).toBe(
      "center"
    );
  });
});
