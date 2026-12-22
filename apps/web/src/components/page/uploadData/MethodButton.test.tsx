import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { MethodButton } from "./MethodButton";

const renderMethods = async () => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <MethodButton icon={null} title="Uno" description="Primero" loaded={0} valid={0} selected onClick={vi.fn()} />
      <MethodButton icon={null} title="Dos" description="Segundo" loaded={0} valid={0} selected={false} onClick={vi.fn()} />
    </I18nextProvider>
  );
  return {
    picked: screen.getByRole("radio", { name: /Uno/ }),
    idle: screen.getByRole("radio", { name: /Dos/ }),
  };
};

describe("MethodButton", () => {
  it("draws a method not picked white with a neutral border, like an active control", async () => {
    const { idle } = await renderMethods();

    const style = getComputedStyle(idle);
    expect(style.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(style.borderColor).toBe("rgb(182, 198, 214)");
  });

  it("checks only the picked method", async () => {
    const { picked, idle } = await renderMethods();

    expect(picked.getAttribute("aria-checked")).toBe("true");
    expect(picked.querySelector('[data-testid="CheckCircleRoundedIcon"]')).not.toBeNull();
    expect(idle.getAttribute("aria-checked")).toBe("false");
    expect(idle.querySelector('[data-testid="CheckCircleRoundedIcon"]')).toBeNull();
    expect(picked.hasAttribute("aria-pressed")).toBe(false);
    expect(idle.hasAttribute("aria-pressed")).toBe(false);
  });

  it("puts only the picked method in the tab order", async () => {
    const { picked, idle } = await renderMethods();

    expect(picked.getAttribute("tabindex")).toBe("0");
    expect(idle.getAttribute("tabindex")).toBe("-1");
  });

  it("shows the valid farms of a rejected method in the warning colour", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <MethodButton icon={null} title="Uno" description="Primero" loaded={5} valid={0} selected onClick={vi.fn()} />
      </I18nextProvider>
    );

    expect(getComputedStyle(screen.getByText("0 de 5 cargadas")).color).toBe(
      "rgb(138, 77, 0)"
    );
  });

  it("shows the loaded farms in the ok colour when they are all valid", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <MethodButton icon={null} title="Uno" description="Primero" loaded={5} valid={5} selected onClick={vi.fn()} />
      </I18nextProvider>
    );

    expect(getComputedStyle(screen.getByText("5 cargadas")).color).toBe(
      "rgb(30, 122, 69)"
    );
  });

  it("keeps a compact method's description in its accessible name", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <MethodButton compact icon={null} title="Uno" description="Primero" loaded={0} valid={0} selected onClick={vi.fn()} />
      </I18nextProvider>
    );

    expect(screen.getByRole("radio", { name: "Uno Primero" })).toBeTruthy();
    expect(getComputedStyle(screen.getByText("Primero")).clip).toBe("rect(0px 0px 0px 0px)");
  });

  it("puts a compact method's count under its title, not over its corner", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <MethodButton compact icon={null} title="Uno" description="Primero" loaded={5} valid={5} selected onClick={vi.fn()} />
      </I18nextProvider>
    );

    const title = screen.getByText("Uno");
    const pill = screen.getByText("5 cargadas");
    expect(title.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(getComputedStyle(pill).position).toBe("static");
  });

  it("keeps the count over the corner when not compact", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <MethodButton icon={null} title="Uno" description="Primero" loaded={5} valid={5} selected onClick={vi.fn()} />
      </I18nextProvider>
    );

    expect(getComputedStyle(screen.getByText("5 cargadas")).position).toBe("absolute");
  });
});
