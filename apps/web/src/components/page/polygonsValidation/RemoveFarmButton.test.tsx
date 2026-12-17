import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { createTestI18n } from "@/test/i18n";
import { makeFarm } from "@/test/factories";
import { makeDataContext } from "@/test/renderWithData";
import { RemoveFarmButton } from "./RemoveFarmButton";

const renderButton = async (overrides: Partial<DataContextValue> = {}) => {
  const context = makeDataContext({
    farmsData: [makeFarm({ id: "F1" })],
    ...overrides,
  });
  const onRemoved = vi.fn();
  const openSnackbar = vi.fn();
  render(
    <I18nextProvider i18n={await createTestI18n("es")}>
      <SnackbarContext.Provider value={{ openSnackbar }}>
        <DataContext.Provider value={context}>
          <RemoveFarmButton farmId="F1" onRemoved={onRemoved} />
        </DataContext.Provider>
      </SnackbarContext.Provider>
    </I18nextProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Quitar F1" }));
  return { context, onRemoved };
};

const COMMENT_SENTENCE = "También se descarta su justificación.";

describe("RemoveFarmButton", () => {
  it("says the comment is discarded too when the farm has one", async () => {
    await renderButton({ resultComments: { F1: "Verified on site" } });

    expect(screen.getByText(new RegExp(`${COMMENT_SENTENCE}$`))).toBeTruthy();
  });

  it("doesn't mention a comment the farm doesn't have", async () => {
    await renderButton({ resultComments: { F2: "Another farm's" } });

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByText(new RegExp(COMMENT_SENTENCE))).toBeNull();
  });

  it("removes nothing when the user cancels", async () => {
    const { context, onRemoved } = await renderButton();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(context.setFarmsData).not.toHaveBeenCalled();
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it("removes the farm and tells the review to close when confirmed", async () => {
    const { context, onRemoved } = await renderButton();

    fireEvent.click(screen.getAllByRole("button", { name: "Quitar" }).at(-1)!);

    expect(context.setFarmsData).toHaveBeenCalledTimes(1);
    expect(onRemoved).toHaveBeenCalledTimes(1);
  });
});
