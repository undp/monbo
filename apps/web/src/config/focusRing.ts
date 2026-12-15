import { MONBO_COLORS } from "./colors";

const FOCUS_RING_COLOR = "--monbo-focus-ring";
const OUTLINE = `3px solid var(${FOCUS_RING_COLOR}, ${MONBO_COLORS.blue})`;

/** The keyboard focus ring. The theme gives it to every control. */
export const FOCUS_RING = { outline: OUTLINE, outlineOffset: 2 } as const;
/** The same ring inside the control's edge, where its container would cut it. */
export const FOCUS_RING_INSET = { outline: OUTLINE, outlineOffset: -3 } as const;
/** On a dark surface: the rings inside it are white. */
export const FOCUS_RING_ON_DARK = { [FOCUS_RING_COLOR]: MONBO_COLORS.white } as const;
