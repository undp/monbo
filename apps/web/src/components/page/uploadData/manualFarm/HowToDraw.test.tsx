import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import { createTestI18n } from "@/test/i18n";
import { stubViewportWidth } from "@/test/viewport";
import { HowToDraw } from "./HowToDraw";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const renderHowTo = async (touch: boolean) => {
  stubViewportWidth(1024, { touch });
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <HowToDraw open onClose={vi.fn()} />
      </I18nextProvider>
    </ThemeProvider>
  );
  return screen.getAllByRole("listitem").map((item) => item.textContent);
};

describe("HowToDraw", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("words the middle steps for the mouse on a screen with hover", async () => {
    const steps = await renderHowTo(false);

    expect(steps).toHaveLength(5);
    expect(steps[1]).toContain("Haz clic en el mapa");
    expect(steps[2]).toContain("haz clic en el primer vértice");
    expect(steps[3]).toContain("haz clic derecho");
  });

  it("words steps 2 to 4 for touch, and leaves steps 1 and 5 as they are", async () => {
    const steps = await renderHowTo(true);

    expect(steps[0]).toContain("Presiona «Mi ubicación»");
    expect(steps[4]).toContain("Agregar parte");
    expect(steps[1]).toContain("Toca el mapa");
    expect(steps[2]).toContain("toca el primer vértice");
    expect(steps[3]).toContain("Borrar vértice");
  });
});
