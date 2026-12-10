import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import { createTestI18n } from "@/test/i18n";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

const renderModal = async (pending = false, children?: React.ReactNode) => {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  const i18n = await createTestI18n("en");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <ConfirmDeleteModal
          open
          title="Delete the field X?"
          description="This can't be undone."
          pending={pending}
          onCancel={onCancel}
          onConfirm={onConfirm}
        >
          {children}
        </ConfirmDeleteModal>
      </I18nextProvider>
    </ThemeProvider>
  );
  return { onCancel, onConfirm };
};

describe("ConfirmDeleteModal", () => {
  it("cancels without confirming", async () => {
    const { onCancel, onConfirm } = await renderModal();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms once", async () => {
    const { onCancel, onConfirm } = await renderModal();
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("starts with the focus on Cancel", async () => {
    await renderModal();
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);
  });

  it("cancels on Escape", async () => {
    const { onCancel } = await renderModal();
    fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("while pending, disables both buttons and ignores Escape and the close button", async () => {
    const { onCancel, onConfirm } = await renderModal(true);
    const cancel = (await screen.findByRole("button", { name: "Cancel" })) as HTMLButtonElement;
    const confirm = screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement;
    expect(cancel.disabled).toBe(true);
    expect(confirm.disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("describes the dialog with the description and renders the children", async () => {
    await renderModal(false, <ul><li>Layer 1</li></ul>);
    const dialog = await screen.findByRole("dialog", { name: "Delete the field X?" });
    const describedBy = dialog.getAttribute("aria-describedby") as string;
    expect(document.getElementById(describedBy)?.textContent).toBe("This can't be undone.");
    expect(screen.getByText("Layer 1")).toBeTruthy();
  });

  it("keeps showing what it last showed while it fades out after closing", async () => {
    const i18n = await createTestI18n("en");
    const tree = (open: boolean, title: string, description: string, children?: React.ReactNode) => (
      <ThemeProvider theme={theme}>
        <I18nextProvider i18n={i18n}>
          <ConfirmDeleteModal
            open={open}
            title={title}
            description={description}
            pending={false}
            onCancel={vi.fn()}
            onConfirm={vi.fn()}
          >
            {children}
          </ConfirmDeleteModal>
        </I18nextProvider>
      </ThemeProvider>
    );
    const { rerender } = render(tree(true, "Delete the field X?", "Its key stays reserved.", <p>Layer 1</p>));
    await screen.findByRole("dialog", { name: "Delete the field X?" });
    rerender(tree(false, "", ""));
    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog.textContent).toContain("Delete the field X?");
    expect(dialog.textContent).toContain("Its key stays reserved.");
    expect(dialog.textContent).toContain("Layer 1");
  });
});
