import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { DeleteIconButton } from "./AdminIconButtons";

const REASON = "Hide GFW 2020-2023 to be able to delete it.";

const renderTrash = async (props: { disabled?: boolean; disabledReason?: string; name?: string }) => {
  const i18n = await createTestI18n("en");
  render(
    <I18nextProvider i18n={i18n}>
      <DeleteIconButton name="GFW 2020-2023" onClick={() => {}} {...props} />
    </I18nextProvider>
  );
};

const point = (button: HTMLElement) => fireEvent.mouseOver(button.parentElement as HTMLElement);

describe("DeleteIconButton off-reason", () => {
  it("says the reason in the tooltip and as the description of an off button", async () => {
    await renderTrash({ disabled: true, disabledReason: REASON });
    const button = screen.getByRole("button", {
      name: "Delete GFW 2020-2023",
      description: REASON,
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    point(button);
    expect((await screen.findByRole("tooltip")).textContent).toBe(REASON);
  });

  it("ignores the reason while the button is on", async () => {
    await renderTrash({ name: "Test areas", disabledReason: REASON });
    const button = screen.getByRole("button", { name: "Delete Test areas", description: "" });
    point(button);
    expect((await screen.findByRole("tooltip")).textContent).toBe("Delete Test areas");
  });

  it("keeps the label as the tooltip of an off button without a reason", async () => {
    await renderTrash({ disabled: true });
    const button = screen.getByRole("button", { name: "Delete GFW 2020-2023", description: "" });
    point(button);
    expect((await screen.findByRole("tooltip")).textContent).toBe("Delete GFW 2020-2023");
  });
});
