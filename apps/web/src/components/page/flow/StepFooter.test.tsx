import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubViewportWidth } from "@/test/viewport";
import { StepFooter } from "./StepFooter";

const HEIGHT_VAR = "--monbo-step-footer-height";
const rootHeight = () => document.documentElement.style.getPropertyValue(HEIGHT_VAR);

describe("StepFooter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("names the off button's reason as its description", () => {
    render(
      <StepFooter
        label="Avance"
        counters={<span>3 polígonos</span>}
        reason="Elige al menos una capa."
        primary={{ label: "Analizar", onClick: vi.fn(), disabled: true }}
      />
    );

    const region = screen.getByRole("region", { name: "Avance" });
    expect(region.textContent).toContain("3 polígonos");
    expect(region.textContent).toContain("Elige al menos una capa.");
    const button = screen.getByRole("button", { name: "Analizar" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    const describedBy = button.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toBe(
      "Elige al menos una capa."
    );
  });

  it("has one contained button, an outlined secondary and a working back link", () => {
    const onBack = vi.fn();
    render(
      <StepFooter
        label="Avance"
        back={{ label: "Volver", onClick: onBack }}
        secondary={{ label: "Vista previa", onClick: vi.fn() }}
        primary={{ label: "Descargar", onClick: vi.fn() }}
      />
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);
    expect(buttons.filter((b) => b.classList.contains("MuiButton-contained"))).toEqual([
      screen.getByRole("button", { name: "Descargar" }),
    ]);
    expect(screen.getByRole("button", { name: "Vista previa" }).className).toContain(
      "MuiButton-outlined"
    );
    fireEvent.click(screen.getByRole("button", { name: "Volver" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(document.getElementById("step-footer-reason")).toBeNull();
  });

  it("is fixed to the viewport's bottom and publishes its height while mounted", () => {
    const { unmount } = render(
      <StepFooter label="Avance" primary={{ label: "Seguir", onClick: vi.fn() }} />
    );

    const style = getComputedStyle(screen.getByRole("region", { name: "Avance" }));
    expect(style.position).toBe("fixed");
    expect(style.bottom).toBe("0px");
    expect(rootHeight()).toBe("72px");

    unmount();
    expect(rootHeight()).toBe("");
  });

  it("on a phone drops the counters while the button is off, and keeps the reason as its description", () => {
    stubViewportWidth(375);
    render(
      <StepFooter
        label="Avance"
        counters={<span>3 polígonos</span>}
        reason="Elige al menos una capa."
        primary={{ label: "Analizar", onClick: vi.fn(), disabled: true }}
      />
    );

    const region = screen.getByRole("region", { name: "Avance" });
    expect(region.textContent).not.toContain("3 polígonos");
    expect(region.textContent).toContain("Elige al menos una capa.");
    const button = screen.getByRole("button", { name: "Analizar" });
    expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe(
      "Elige al menos una capa."
    );
  });

  it("on a phone shows the counters when the button is on", () => {
    stubViewportWidth(375);
    render(
      <StepFooter
        label="Avance"
        counters={<span>3 polígonos</span>}
        primary={{ label: "Analizar", onClick: vi.fn() }}
      />
    );

    expect(screen.getByText("3 polígonos")).toBeTruthy();
  });

  it("names an action by its short label on a phone and by its label from 600 px", () => {
    const setWidth = stubViewportWidth(375);
    render(
      <StepFooter
        label="Avance"
        secondary={{
          label: "Actualizar vista previa",
          shortLabel: "Actualizar",
          onClick: vi.fn(),
        }}
        primary={{ label: "Descargar reporte", onClick: vi.fn() }}
      />
    );

    expect(screen.getByRole("button", { name: "Actualizar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Actualizar vista previa" })).toBeNull();

    setWidth(1440);
    expect(screen.getByRole("button", { name: "Actualizar vista previa" })).toBeTruthy();
  });

  it("from 600 px shows the counters and the reason together", () => {
    stubViewportWidth(1440);
    render(
      <StepFooter
        label="Avance"
        counters={<span>3 polígonos</span>}
        reason="Elige al menos una capa."
        primary={{ label: "Analizar", onClick: vi.fn(), disabled: true }}
      />
    );

    const region = screen.getByRole("region", { name: "Avance" });
    expect(region.textContent).toContain("3 polígonos");
    expect(region.textContent).toContain("Elige al menos una capa.");
  });
});
