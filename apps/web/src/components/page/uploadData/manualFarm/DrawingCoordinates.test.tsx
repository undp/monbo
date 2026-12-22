import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import { createTestI18n } from "@/test/i18n";
import { stubViewportWidth } from "@/test/viewport";
import type { Drawing } from "@/utils/drawing";
import { DrawingCoordinates } from "./DrawingCoordinates";

vi.mock("./DrawingMap", () => ({}));

const drawing: Drawing = {
  type: "polygon",
  parts: [
    {
      exterior: [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 1 },
        { lat: 1, lng: 1 },
      ],
      holes: [],
    },
  ],
  open: null,
} as Drawing;

const renderCoordinates = async (touch: boolean) => {
  stubViewportWidth(1024, { touch });
  const i18n = await createTestI18n("es");
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <DrawingCoordinates
          drawing={drawing}
          selectedVertex={null}
          onSelectVertex={vi.fn()}
        />
      </I18nextProvider>
    </ThemeProvider>
  );
};

describe("DrawingCoordinates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tells to click a row on a screen with hover", async () => {
    await renderCoordinates(false);

    expect(screen.getByText("Haz clic en una fila para seleccionar ese vértice.")).toBeTruthy();
  });

  it("tells to touch a row on a touch screen", async () => {
    await renderCoordinates(true);

    expect(screen.getByText("Toca una fila para seleccionar ese vértice.")).toBeTruthy();
    expect(screen.queryByText(/Haz clic en una fila/)).toBeNull();
  });
});
