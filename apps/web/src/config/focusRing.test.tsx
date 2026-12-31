import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  Accordion,
  AccordionSummary,
  Box,
  Button,
  Checkbox,
  Chip,
  CssBaseline,
  IconButton,
  Link,
  MenuItem,
  MenuList,
  Radio,
  Slider,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/test/contrast";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { SRC, sourceFiles } from "@/test/sourceFiles";
import { MONBO_COLORS } from "./colors";
import { FOCUS_RING_ON_DARK } from "./focusRing";
import theme from "./theme";

const RING = "3px solid rgb(13, 100, 160)";

const renderThemed = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const ringOf = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  return { outline: style.outline, offset: style.outlineOffset };
};

const OUTSIDE = { outline: RING, offset: "2px" };
const INSIDE = { outline: RING, offset: "-3px" };

describe("keyboard focus ring on a control", () => {
  it.each([
    ["Button", <Button key="b">Guardar</Button>],
    ["IconButton", <IconButton key="i" aria-label="Guardar" />],
    ["clickable Chip", <Chip key="c" label="Guardar" onClick={() => {}} />],
    ["Link as a button", <Link key="l" component="button">Guardar</Link>],
  ])("draws a 3 px ring outside a %s", (_name, control) => {
    renderThemed(control);
    const element = screen.getByRole("button");
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(OUTSIDE);
  });

  it("draws a white ring on a control inside a dark surface", () => {
    renderThemed(
      <Box sx={FOCUS_RING_ON_DARK}>
        <Button>Guardar</Button>
      </Box>
    );
    const element = screen.getByRole("button");
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual({
      outline: "3px solid rgb(255, 255, 255)",
      offset: "2px",
    });
  });

  it("keeps the ring on a control that sets its own outline", () => {
    renderThemed(<IconButton aria-label="Color" sx={{ outline: "none" }} />);
    const element = screen.getByRole("button");
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(OUTSIDE);
  });

  it.each([
    ["MenuItem", () => <MenuList><MenuItem>Uno</MenuItem></MenuList>, "menuitem"],
    ["Tab", () => <Tabs value={0}><Tab label="Uno" /></Tabs>, "tab"],
    [
      "AccordionSummary",
      () => (
        <Accordion>
          <AccordionSummary>Uno</AccordionSummary>
        </Accordion>
      ),
      "button",
    ],
    ["ToggleButton", () => <ToggleButton value="a">Uno</ToggleButton>, "button"],
  ])("draws it inside a %s", (_name, control, role) => {
    renderThemed(control());
    const element = screen.getByRole(role);
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(INSIDE);
  });

  it.each([
    ["Checkbox", <Checkbox key="c" />, "checkbox"],
    ["Radio", <Radio key="r" />, "radio"],
    ["Switch", <Switch key="s" />, "switch"],
  ])("draws it inside a %s, on the input's parent", (_name, control, role) => {
    renderThemed(control);
    const input = screen.getByRole(role);
    focusByKeyboard(input);
    expect(ringOf(input.parentElement as HTMLElement)).toEqual(INSIDE);
  });

  it("draws it outside a Slider's thumb", () => {
    renderThemed(<Slider aria-label="Opacidad" />);
    const input = screen.getByRole("slider");
    focusByKeyboard(input);
    expect(ringOf(input.parentElement as HTMLElement)).toEqual(OUTSIDE);
  });

  it("leaves a text field's border as its focus", () => {
    renderThemed(<TextField label="Nombre" />);
    const input = screen.getByLabelText("Nombre");
    focusByKeyboard(input);
    expect(ringOf(input).outline).not.toContain("3px solid");
  });
});

describe("keyboard focus without MUI's pulsing ripple", () => {
  const pulsing = (button: HTMLElement) => button.querySelector(".MuiTouchRipple-ripplePulsate");

  it.each([
    ["Button", <Button key="b">Guardar</Button>],
    ["IconButton", <IconButton key="i" aria-label="Guardar" />],
  ])("hides the blotch on a %s and keeps the ring", async (_name, control) => {
    renderThemed(control);
    const button = screen.getByRole("button");
    focusByKeyboard(button);
    const blotch = await waitFor(() => {
      const found = pulsing(button);
      expect(found).not.toBeNull();
      return found as Element;
    });
    expect(getComputedStyle(blotch).display).toBe("none");
    expect(ringOf(button)).toEqual(OUTSIDE);
  });

  it("keeps the ripple of a click", async () => {
    renderThemed(<Button>Guardar</Button>);
    const button = screen.getByRole("button");
    fireEvent.mouseDown(button);
    const ripple = await waitFor(() => {
      const found = button.querySelector(".MuiTouchRipple-child");
      expect(found).not.toBeNull();
      return found as Element;
    });
    // The theme hides the pulse on the child's parent, so that is where a click's would go
    expect(getComputedStyle(ripple.parentElement as Element).display).not.toBe("none");
  });
});

describe("keyboard focus ring in the global styles", () => {
  const baselineRules = () => {
    renderThemed(<CssBaseline />);
    return [...document.querySelectorAll("style")]
      .map((style) => style.textContent ?? "")
      .join("");
  };

  it("covers links, buttons, summaries and tabindex 0", () => {
    const css = baselineRules();
    for (const selector of [
      "a:where(:not(.gm-style, .gm-style *)):focus-visible",
      "button:where(:not(.gm-style, .gm-style *)):focus-visible",
      "summary:focus-visible",
      ':where([tabindex="0"]:where(:not(.gm-style, .gm-style *))):focus-visible',
    ]) {
      expect(css, selector).toContain(selector);
    }
    expect(css).toContain("3px solid var(--monbo-focus-ring");
  });

  it("leaves what Google Maps puts inside .gm-style to its own focus", () => {
    const selectors = baselineRules()
      .split("}")
      .filter((rule) => rule.includes("3px solid") && rule.includes(":focus-visible"))
      .flatMap((rule) => rule.split("{")[0].split(/,(?![^(]*\))/))
      // Which elements the rule reaches; whether one is focused is the browser's business.
      .map((selector) => selector.replace(":focus-visible", ""));
    render(
      <div>
        <button>Fuera</button>
        <div tabIndex={0}>Fuera también</div>
        <div className="gm-style" tabIndex={0}>
          <div tabIndex={0}>Mapa</div>
          <button>Dentro</button>
          <a href="https://maps.google.com">Términos</a>
        </div>
      </div>
    );
    const ringed = (element: HTMLElement) =>
      selectors.some((selector) => element.matches(selector));
    expect(ringed(screen.getByText("Fuera"))).toBe(true);
    expect(ringed(screen.getByText("Fuera también"))).toBe(true);
    for (const text of ["Mapa", "Dentro", "Términos"]) {
      expect(ringed(screen.getByText(text)), text).toBe(false);
    }
    expect(ringed(document.querySelector(".gm-style") as HTMLElement)).toBe(false);
  });

  it("gives no ring to a bare :focus", () => {
    const rules = baselineRules()
      .split("}")
      .filter((rule) => /:focus(?!-)/.test(rule) && rule.includes("--monbo-focus-ring"));
    expect(rules).toEqual([]);
  });
});

describe("focus ring contrast", () => {
  it("keeps blue at 3:1 on the light surfaces", () => {
    const { landing } = theme.palette;
    for (const background of ["#ffffff", landing.background, landing.blueTint, landing.mint]) {
      expect(contrastRatio(MONBO_COLORS.blue, background), background).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps white at 3:1 on the dark surfaces", () => {
    const { landing } = theme.palette;
    for (const background of [landing.navy, landing.navyForest, landing.forest]) {
      expect(contrastRatio("#ffffff", background), background).toBeGreaterThanOrEqual(3);
    }
  });
});

const LITERAL_OUTLINE = /\boutline:\s*["'`](?!none|0)/;
const TERNARY_OUTLINE = /\boutline:\s*[^,;{}]*?\s\?\s/;

describe("no component draws its own outline", () => {
  const withSource = () =>
    sourceFiles(SRC).map((file) => ({
      path: relative(SRC, file),
      source: readFileSync(file, "utf8"),
    }));

  it("has no literal outline outside the shared ring", () => {
    const own = withSource()
      .filter(({ path, source }) => path !== "config/focusRing.ts" && LITERAL_OUTLINE.test(source))
      .map(({ path }) => path);
    expect(own).toEqual([]);
  });

  it("has no outline chosen by a ternary, but the category form's marker of the chosen swatch", () => {
    const own = withSource()
      .filter(({ source }) => TERNARY_OUTLINE.test(source))
      .map(({ path }) => path);
    expect(own).toEqual(["components/page/admin/CategoryForm.tsx"]);
  });

  it("tells an outline written by hand from one that isn't", () => {
    for (const written of [
      'outline: "2px solid red"',
      "outline: `1px solid ${color}`",
      'outline: selected ? "2px solid" : "none"',
      'outline: focused ? "none" : "1px solid"',
      "outline: hidden ? 0 : 1",
      'outline: selected\n  ? "2px solid"\n  : "none"',
    ]) {
      expect(LITERAL_OUTLINE.test(written) || TERNARY_OUTLINE.test(written), written).toBe(true);
    }
    for (const fine of [
      "outlineOffset: 2",
      "...FOCUS_RING",
      '"&.Mui-focusVisible": FOCUS_RING',
      "const outline = useOutline();",
      "outline: styles?.outline",
    ]) {
      expect(LITERAL_OUTLINE.test(fine) || TERNARY_OUTLINE.test(fine), fine).toBe(false);
    }
  });

  it("removes an outline only on the start page's stretched step button", () => {
    const removed = withSource()
      .filter(({ source }) => /\boutline:\s*(?:["'`](?:none|0)["'`]|0\b)/.test(source))
      .map(({ path }) => path);
    expect(removed).toEqual(["components/page/landing/StepCard.tsx"]);
  });
});
